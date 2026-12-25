import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createHubApi } from '@manacommunityapp/api-sdk';
import type { EducationStudentSummary } from '@manacommunityapp/types';
import { Badge, Button, Card, CardContent, EmptyState, Input, NotificationBanner, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';
import { eduApi } from './lib/edu';

const hubApi = createHubApi(api);

export default function EducationStudentsPage({ institutionId }: { institutionId: number | null }) {
  const [students, setStudents] = useState<EducationStudentSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [givenName, setGivenName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [admissionNumber, setAdmissionNumber] = useState('');

  const load = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    setError('');
    try {
      setStudents(await hubApi.getEducationStudents(institutionId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load students.');
    } finally {
      setLoading(false);
    }
  }, [institutionId]);

  useEffect(() => { void load(); }, [load]);

  async function enroll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!institutionId || !givenName.trim() || !familyName.trim()) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await hubApi.createEducationStudent(institutionId, {
        givenName: givenName.trim(),
        familyName: familyName.trim(),
        admissionNumber: admissionNumber.trim() || undefined,
      });
      setGivenName('');
      setFamilyName('');
      setAdmissionNumber('');
      setNotice('Student enrolled.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not enroll student.');
    } finally {
      setSaving(false);
    }
  }

  if (!institutionId) {
    return <EmptyState title="Select an institution first" description="Choose a school or college under Institutions to view and enroll students." />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Student Directory & Admissions"
        description={`Students enrolled at institution #${institutionId}.`}
        actions={<Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>}
      />
      {error ? <NotificationBanner variant="error">{error}</NotificationBanner> : null}
      {notice ? <NotificationBanner variant="success">{notice}</NotificationBanner> : null}

      <Card>
        <CardContent className="space-y-3 p-5">
          <h2 className="font-semibold">Enroll student</h2>
          <form className="grid gap-3 sm:grid-cols-3" onSubmit={enroll}>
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
                  <Button size="sm" variant="outline" disabled={saving} onClick={() => void (async () => {
                    setSaving(true); setError(''); setNotice('');
                    try { await eduApi.issueIdCard(institutionId, st.id); setNotice(`Issued ID card for ${st.fullName || `#${st.id}`}.`); }
                    catch (c) { setError(c instanceof Error ? c.message : 'Could not issue ID card.'); }
                    finally { setSaving(false); }
                  })()}>Issue ID</Button>
                  <Button size="sm" variant="outline" disabled={saving} onClick={() => void (async () => {
                    setSaving(true); setError(''); setNotice('');
                    try { const res = await eduApi.issuePickupOtp(institutionId, st.id); setNotice(`Pickup OTP generated: ${String(res.otp ?? 'Issued')}`); }
                    catch (c) { setError(c instanceof Error ? c.message : 'Could not generate pickup OTP.'); }
                    finally { setSaving(false); }
                  })()}>Pickup OTP</Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
