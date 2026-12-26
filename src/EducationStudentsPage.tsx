import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createHubApi, type EduRecord } from '@manacommunityapp/api-sdk';
import type { EducationStudentSummary } from '@manacommunityapp/types';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';
import { eduApi, errorText, textOf } from './lib/edu';

const hubApi = createHubApi(api);
type StudentTab = 'roster' | 'guardians' | 'documents' | 'medical' | 'transfers' | 'promotions';

export default function EducationStudentsPage({ institutionId }: { institutionId: number | null }) {
  const [tab, setTab] = useState<StudentTab>('roster');
  const [students, setStudents] = useState<EducationStudentSummary[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Enroll form
  const [givenName, setGivenName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [admissionNumber, setAdmissionNumber] = useState('');

  // Student 360 state
  const [guardians, setGuardians] = useState<EduRecord[]>([]);
  const [documents, setDocuments] = useState<EduRecord[]>([]);
  const [medical, setMedical] = useState<EduRecord>({});
  const [promotions, setPromotions] = useState<EduRecord[]>([]);
  const [guardianName, setGuardianName] = useState('');
  const [guardianRelation, setGuardianRelation] = useState('PARENT');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [docType, setDocType] = useState('BIRTH_CERTIFICATE');
  const [docTitle, setDocTitle] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [allergies, setAllergies] = useState('');
  const [transferReason, setTransferReason] = useState('');
  const [targetSectionId, setTargetSectionId] = useState('');
  const [bulkJson, setBulkJson] = useState('');

  const load = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    setError('');
    try {
      const list = await hubApi.getEducationStudents(institutionId);
      setStudents(list);
      if (list.length > 0 && !selectedStudentId) setSelectedStudentId(list[0].id);
      eduApi.listPromotions(institutionId).then(setPromotions).catch(() => setPromotions([]));
    } catch (cause) {
      setError(errorText(cause, 'Unable to load students.'));
    } finally {
      setLoading(false);
    }
  }, [institutionId, selectedStudentId]);

  const loadStudentDetails = useCallback(async () => {
    if (!institutionId || !selectedStudentId) return;
    const [g, d, m] = await Promise.allSettled([
      eduApi.listGuardians(institutionId, selectedStudentId),
      eduApi.listStudentDocuments(institutionId, selectedStudentId),
      eduApi.getStudentMedical(institutionId, selectedStudentId),
    ]);
    if (g.status === 'fulfilled') setGuardians(g.value);
    if (d.status === 'fulfilled') setDocuments(d.value);
    if (m.status === 'fulfilled') {
      setMedical(m.value);
      setBloodGroup(String(m.value.blood_group ?? m.value.bloodGroup ?? ''));
      setAllergies(String(m.value.allergies ?? ''));
    }
  }, [institutionId, selectedStudentId]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void loadStudentDetails(); }, [loadStudentDetails]);

  async function run(msg: string, fn: () => Promise<unknown>) {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await fn();
      setNotice(msg);
      await Promise.all([load(), loadStudentDetails()]);
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setSaving(false);
    }
  }

  async function enroll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!institutionId || !givenName.trim() || !familyName.trim()) return;
    await run('Student enrolled.', async () => {
      await hubApi.createEducationStudent(institutionId, {
        givenName: givenName.trim(),
        familyName: familyName.trim(),
        admissionNumber: admissionNumber.trim() || undefined,
      });
      setGivenName('');
      setFamilyName('');
      setAdmissionNumber('');
    });
  }

  if (!institutionId) {
    return <EmptyState title="Select an institution first" description="Choose a school or college under Institutions to view and enroll students." />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Student Directory & Admissions"
        description={`Students enrolled at institution #${institutionId}.`}
        actions={<Button size="sm" variant="outline" onClick={() => void Promise.all([load(), loadStudentDetails()])} disabled={loading}>Refresh</Button>}
      />
      {error ? <NotificationBanner variant="error">{error}</NotificationBanner> : null}
      {notice ? <NotificationBanner variant="success">{notice}</NotificationBanner> : null}

      <div className="flex flex-wrap gap-2">
        {([
          ['roster', 'Roster & Enroll'],
          ['guardians', 'Guardians'],
          ['documents', 'Documents'],
          ['medical', 'Medical Profile'],
          ['transfers', 'Transfers'],
          ['promotions', 'Promotions & Bulk Import'],
        ] as Array<[StudentTab, string]>).map(([id, label]) => (
          <Button key={id} size="sm" variant={tab === id ? 'primary' : 'outline'} onClick={() => setTab(id)}>{label}</Button>
        ))}
      </div>

      {tab !== 'roster' && tab !== 'promotions' ? (
        <div className="flex items-center gap-2 rounded-lg border bg-white p-3 text-sm">
          <span className="font-medium">Selected Student:</span>
          <select className="rounded border px-2 py-1" value={selectedStudentId} onChange={(e) => setSelectedStudentId(Number(e.target.value))}>
            <option value={0}>Select student</option>
            {students.map((st) => <option key={st.id} value={st.id}>{st.fullName || [st.givenName, st.familyName].filter(Boolean).join(' ')} (#{st.id})</option>)}
          </select>
        </div>
      ) : null}

      {tab === 'roster' ? (
        <>
          <Card>
            <CardContent className="space-y-3 p-5">
              <h2 className="font-semibold">Enroll student</h2>
              <form className="grid gap-3 sm:grid-cols-3" onSubmit={(e) => void enroll(e)}>
                <Input required placeholder="First name" value={givenName} onChange={(e) => setGivenName(e.target.value)} />
                <Input required placeholder="Last name" value={familyName} onChange={(e) => setFamilyName(e.target.value)} />
                <Input placeholder="Admission number" value={admissionNumber} onChange={(e) => setAdmissionNumber(e.target.value)} />
                <div className="sm:col-span-3">
                  <Button type="submit" size="sm" disabled={saving}>{saving ? 'Enrolling…' : 'Add student'}</Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {loading ? <div className="grid min-h-36 place-items-center"><Spinner label="Loading students" /></div> : students.length === 0 ? (
            <EmptyState title="No students enrolled" description="Add students above to populate the roster." />
          ) : (
            <div className="space-y-2">
              {students.map((st) => (
                <Card key={st.id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-2 p-4">
                    <div>
                      <div className="font-semibold">{st.fullName || [st.givenName, st.familyName].filter(Boolean).join(' ') || `Student #${st.id}`}</div>
                      <div className="text-xs text-slate-500">Admission: {st.admissionNumber || '—'}</div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge>{st.status || 'ACTIVE'}</Badge>
                      <Button size="sm" variant="outline" disabled={saving} onClick={() => void run(`Issued ID card for ${st.fullName || `#${st.id}`}.`, () => eduApi.issueIdCard(institutionId, st.id))}>Issue ID</Button>
                      <Button size="sm" variant="outline" disabled={saving} onClick={() => void (async () => {
                        setSaving(true); setError(''); setNotice('');
                        try { const res = await eduApi.issuePickupOtp(institutionId, st.id); setNotice(`Pickup OTP generated: ${String(res.otp ?? 'Issued')}`); }
                        catch (c) { setError(errorText(c, 'Could not generate pickup OTP.')); }
                        finally { setSaving(false); }
                      })()}>Pickup OTP</Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      ) : null}

      {tab === 'guardians' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Add Guardian Link</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3">
              <Input placeholder="Guardian full name" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} />
              <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={guardianRelation} onChange={(e) => setGuardianRelation(e.target.value)}>
                <option value="PARENT">Parent</option>
                <option value="FATHER">Father</option>
                <option value="MOTHER">Mother</option>
                <option value="GUARDIAN">Guardian</option>
              </select>
              <Input placeholder="Phone" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} />
              <div className="sm:col-span-3">
                <Button size="sm" disabled={saving || !selectedStudentId || !guardianName.trim()} onClick={() => void run('Guardian linked.', async () => {
                  await eduApi.addGuardian(institutionId, selectedStudentId, { name: guardianName.trim(), relationship: guardianRelation, phone: guardianPhone.trim() || undefined });
                  setGuardianName(''); setGuardianPhone('');
                })}>Link Guardian</Button>
              </div>
            </CardContent>
          </Card>
          {guardians.map((g, idx) => (
            <Card key={String(g.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <span>{textOf(g, 'name', 'full_name', 'guardian_user_id')} · {textOf(g, 'phone')}</span>
              <Badge>{textOf(g, 'relationship', 'status')}</Badge>
            </CardContent></Card>
          ))}
        </div>
      ) : null}

      {tab === 'documents' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Attach Student Document</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={docType} onChange={(e) => setDocType(e.target.value)}>
                <option value="BIRTH_CERTIFICATE">Birth Certificate</option>
                <option value="TRANSFER_CERTIFICATE">Transfer Certificate</option>
                <option value="ID_PROOF">ID Proof</option>
                <option value="MARKSHEET">Previous Marksheet</option>
              </select>
              <Input placeholder="Document title" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} className="max-w-sm" />
              <Button size="sm" disabled={saving || !selectedStudentId || !docTitle.trim()} onClick={() => void run('Document recorded.', async () => {
                await eduApi.uploadStudentDocument(institutionId, selectedStudentId, { documentType: docType, title: docTitle.trim() });
                setDocTitle('');
              })}>Add Document</Button>
            </CardContent>
          </Card>
          {documents.map((d, idx) => (
            <Card key={String(d.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <span>{textOf(d, 'title', 'document_type')} ({textOf(d, 'document_type')})</span>
              <div className="flex items-center gap-2">
                <Badge>{textOf(d, 'status', 'review_status')}</Badge>
                {Number(d.id) > 0 ? <Button size="sm" variant="outline" disabled={saving} onClick={() => void run('Document verified.', () => eduApi.reviewStudentDocument(institutionId, Number(d.id), { decision: 'APPROVED' }))}>Verify</Button> : null}
              </div>
            </CardContent></Card>
          ))}
        </div>
      ) : null}

      {tab === 'medical' ? (
        <Card>
          <CardHeader><CardTitle>Medical Profile (#{selectedStudentId || '—'})</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Input placeholder="Blood group (e.g. O+)" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} />
            <Input placeholder="Allergies / conditions" value={allergies} onChange={(e) => setAllergies(e.target.value)} />
            <p className="text-xs text-slate-500 sm:col-span-2">Current saved blood group: {textOf(medical, 'blood_group', 'bloodGroup')}</p>
            <div className="sm:col-span-2">
              <Button size="sm" disabled={saving || !selectedStudentId} onClick={() => void run('Medical profile saved.', () => eduApi.updateStudentMedical(institutionId, selectedStudentId, { bloodGroup: bloodGroup.trim() || undefined, allergies: allergies.trim() || undefined }))}>Save Medical Profile</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {tab === 'transfers' ? (
        <Card>
          <CardHeader><CardTitle>Student Transfer / TC Request</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Input placeholder="Target section ID (optional)" value={targetSectionId} onChange={(e) => setTargetSectionId(e.target.value)} />
            <Input placeholder="Transfer reason" value={transferReason} onChange={(e) => setTransferReason(e.target.value)} />
            <div className="sm:col-span-2">
              <Button size="sm" disabled={saving || !selectedStudentId || !transferReason.trim()} onClick={() => void run('Transfer recorded.', async () => {
                await eduApi.transferStudent(institutionId, selectedStudentId, { reason: transferReason.trim(), targetSectionId: targetSectionId ? Number(targetSectionId) : undefined });
                setTransferReason(''); setTargetSectionId('');
              })}>Submit Transfer</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {tab === 'promotions' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Bulk Student Import (JSON Array)</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <textarea rows={4} className="w-full rounded-lg border border-slate-300 p-2 font-mono text-xs" placeholder='[{"givenName":"Aarav","familyName":"Rao","admissionNumber":"ADM-901"}]' value={bulkJson} onChange={(e) => setBulkJson(e.target.value)} />
              <Button size="sm" disabled={saving || !bulkJson.trim()} onClick={() => void run('Bulk import completed.', async () => {
                const parsed = JSON.parse(bulkJson);
                await eduApi.bulkImportStudents(institutionId, Array.isArray(parsed) ? parsed : []);
                setBulkJson('');
              })}>Run Bulk Import</Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Promotion History ({promotions.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {promotions.length === 0 ? <p className="text-slate-500">No bulk promotions recorded yet.</p> : promotions.map((p, idx) => (
                <div key={String(p.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                  <span>{textOf(p, 'academic_year', 'from_section_id')} → {textOf(p, 'to_section_id', 'status')}</span>
                  <Badge>{textOf(p, 'status')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
