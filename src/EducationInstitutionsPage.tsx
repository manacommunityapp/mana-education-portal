import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createHubApi, type EduRecord } from '@manacommunityapp/api-sdk';
import type { EducationInstitutionSummary } from '@manacommunityapp/types';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';
import { eduApi, textOf } from './lib/edu';
import { loadProblems } from './lib/eduForms';
import { DOCUMENT_TYPES, uploadEducationFile } from './lib/upload';
import { LoadProblem } from './components/fields';

const hubApi = createHubApi(api);

export default function EducationInstitutionsPage({
  selectedId,
  onSelect,
  canManage = true,
  communityId,
}: {
  selectedId: number | null;
  onSelect(id: number): void;
  canManage?: boolean;
  communityId?: number | null;
}) {
  const [items, setItems] = useState<EducationInstitutionSummary[]>([]);
  const [branches, setBranches] = useState<EduRecord[]>([]);
  const [verifications, setVerifications] = useState<EduRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [institutionType, setInstitutionType] = useState('SCHOOL');
  const [city, setCity] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');

  const [branchCode, setBranchCode] = useState('');
  const [branchName, setBranchName] = useState('');
  const [evidence, setEvidence] = useState<File[]>([]);
  const [problem, setProblem] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await hubApi.getEducationInstitutions();
      setItems(list);
      const effective = selectedId ?? (list.length > 0 ? list[0].id : null);
      if (list.length > 0 && selectedId === null) {
        onSelect(list[0].id);
      }
      if (effective) {
        const [br, vf] = await Promise.allSettled([
          eduApi.listResource(effective, 'branches'),
          canManage ? eduApi.listResource(effective, 'verification') : Promise.resolve([]),
        ]);
        setBranches(br.status === 'fulfilled' ? br.value : []);
        setVerifications(vf.status === 'fulfilled' ? vf.value : []);
        setProblem(loadProblems([br, vf], ['campuses', 'verification submissions']));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load institutions.');
    } finally {
      setLoading(false);
    }
  }, [selectedId, onSelect, canManage]);

  useEffect(() => { void load(); }, [load]);

  async function createInstitution(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !code.trim() || !contactName.trim() || !contactEmail.trim()) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const created = await api.post<EducationInstitutionSummary>('/education/institutions', {
        name: name.trim(),
        code: code.trim(),
        institutionType,
        contactName: contactName.trim(),
        contactEmail: contactEmail.trim(),
        primaryBranchCity: city.trim() || undefined,
      });
      setName('');
      setCode('');
      setCity('');
      setContactName('');
      setContactEmail('');
      setNotice('Institution registered.');
      onSelect(created.id);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create institution.');
    } finally {
      setSaving(false);
    }
  }

  async function addBranch() {
    if (!selectedId || !branchCode.trim() || !branchName.trim()) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await eduApi.addBranch(selectedId, { code: branchCode.trim(), name: branchName.trim() });
      setBranchCode('');
      setBranchName('');
      setNotice('Campus branch added.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not add campus branch.');
    } finally {
      setSaving(false);
    }
  }

  async function submitVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId || evidence.length === 0) return;
    const form = event.currentTarget;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const mediaIds: string[] = [];
      for (const file of evidence) mediaIds.push(await uploadEducationFile(file, String(selectedId), communityId));
      await eduApi.submitVerification(selectedId, { mediaIds });
      setEvidence([]);
      form.reset();
      setNotice('Verification request submitted to Platform Super Admin.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit verification.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Schools & Colleges"
        description="Manage registered schools, colleges, campus branches, and verification."
        actions={<Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>}
      />
      {error ? <NotificationBanner variant="error">{error}</NotificationBanner> : null}
      {notice ? <NotificationBanner variant="success">{notice}</NotificationBanner> : null}
      <LoadProblem text={problem} />

      {canManage ? (
        <Card>
          <CardContent className="space-y-3 p-5">
            <h2 className="font-semibold">Register school or college</h2>
            <p className="text-sm text-slate-600">Your community must be set up as a school, college, university, coaching centre or preschool.</p>
            <form className="grid gap-3 sm:grid-cols-2" onSubmit={createInstitution}>
              <Input required placeholder="Institution name" value={name} onChange={(e) => setName(e.target.value)} />
              <Input required placeholder="Institution code (e.g. MANA-HS-01)" value={code} onChange={(e) => setCode(e.target.value)} />
              <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={institutionType} onChange={(e) => setInstitutionType(e.target.value)}>
                <option value="SCHOOL">School</option>
                <option value="COLLEGE">College</option>
                <option value="UNIVERSITY">University</option>
              </select>
              <Input placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} />
              <Input required placeholder="Contact name" value={contactName} onChange={(e) => setContactName(e.target.value)} />
              <Input required type="email" placeholder="Contact email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
              <div className="sm:col-span-2">
                <Button type="submit" size="sm" disabled={saving}>{saving ? 'Saving…' : 'Create institution'}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {loading ? <div className="grid min-h-36 place-items-center"><Spinner label="Loading institutions" /></div> : items.length === 0 ? (
        <EmptyState title="No institutions yet" description={canManage ? 'Register a school or college above to begin.' : 'Ask a school administrator to assign you to an institution.'} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((inst) => (
            <Card key={inst.id}>
              <CardContent className="space-y-2 p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold">{inst.name}</h3>
                  <span className="flex gap-1.5">
                    <Badge>{textOf(inst as unknown as EduRecord, 'institutionType', 'institution_type')}</Badge>
                    <Badge variant={(inst as unknown as EduRecord).status === 'VERIFIED' ? 'success' : 'warning'}>{textOf(inst as unknown as EduRecord, 'status').replaceAll('_', ' ')}</Badge>
                  </span>
                </div>
                <p className="text-sm text-slate-600">{[inst.code, inst.city].filter(Boolean).join(' · ') || 'Campus'}</p>
                <Button size="sm" variant={selectedId === inst.id ? 'primary' : 'outline'} onClick={() => onSelect(inst.id)}>
                  {selectedId === inst.id ? 'Selected institution' : 'Select institution'}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {selectedId ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Campus Branches (#{selectedId})</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              {canManage ? (
                <div className="flex flex-wrap gap-2">
                  <Input placeholder="Branch code" value={branchCode} onChange={(e) => setBranchCode(e.target.value)} className="max-w-36" />
                  <Input placeholder="Branch name" value={branchName} onChange={(e) => setBranchName(e.target.value)} />
                  <Button size="sm" disabled={saving || !branchCode.trim() || !branchName.trim()} onClick={() => void addBranch()}>Add Branch</Button>
                </div>
              ) : null}
              {branches.map((b, idx) => (
                <div key={String(b.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                  <span>{textOf(b, 'name')}</span>
                  <Badge>{textOf(b, 'code', 'status')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          {canManage ? (
            <Card>
              <CardHeader><CardTitle>Institution Verification</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-slate-600">Upload the school's registration or affiliation papers (PDF, JPG or PNG). Finance, payroll, hostel, transport and placements open once a platform administrator approves them.</p>
                <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => void submitVerification(e)}>
                  <input
                    type="file"
                    required
                    multiple
                    accept={DOCUMENT_TYPES}
                    aria-label="Verification papers"
                    className="min-w-0 flex-1 text-sm"
                    onChange={(e) => setEvidence(Array.from(e.target.files ?? []))}
                  />
                  <Button type="submit" size="sm" disabled={saving || evidence.length === 0}>{saving ? 'Saving…' : 'Submit for verification'}</Button>
                </form>
                {verifications.length === 0 ? <p className="text-slate-500">No verification submissions yet.</p> : verifications.map((v, idx) => (
                  <div key={String(v.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <span>Submitted {textOf(v, 'submitted_at', 'created_at').slice(0, 10)}</span>
                    <Badge>{textOf(v, 'status')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
