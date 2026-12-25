import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { EduRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { eduApi, errorText, textOf } from '../lib/edu';

type Tab = 'enquiries' | 'tests' | 'merit';

export default function EducationAdmissionsPage({ institutionId }: { institutionId: number | null }) {
  const [tab, setTab] = useState<Tab>('enquiries');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

  const [pipeline, setPipeline] = useState<EduRecord>({});
  const [enquiries, setEnquiries] = useState<EduRecord[]>([]);
  const [tests, setTests] = useState<EduRecord[]>([]);
  const [meritLists, setMeritLists] = useState<EduRecord[]>([]);

  const [applicantName, setApplicantName] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [targetGrade, setTargetGrade] = useState('');
  const [meritTitle, setMeritTitle] = useState('');

  const load = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    try {
      const [p, e, t, m] = await Promise.allSettled([
        eduApi.getAdmissionsPipeline(institutionId),
        eduApi.listEnquiries(institutionId),
        eduApi.listAdmissionTests(institutionId),
        eduApi.listMeritLists(institutionId),
      ]);
      if (p.status === 'fulfilled') setPipeline(p.value);
      if (e.status === 'fulfilled') setEnquiries(e.value);
      if (t.status === 'fulfilled') setTests(t.value);
      if (m.status === 'fulfilled') setMeritLists(m.value);
    } finally {
      setLoading(false);
    }
  }, [institutionId]);

  useEffect(() => { void load(); }, [load]);

  async function run(message: string, fn: () => Promise<unknown>) {
    setBusy(true);
    setNotice(null);
    try {
      await fn();
      setNotice({ variant: 'success', text: message });
      await load();
    } catch (cause) {
      setNotice({ variant: 'error', text: errorText(cause) });
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateEnquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!institutionId || !applicantName.trim()) return;
    await run('Admission enquiry created.', async () => {
      await eduApi.createEnquiry(institutionId, {
        applicantName: applicantName.trim(),
        guardianName: guardianName.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        targetGrade: targetGrade.trim() || undefined,
      });
      setApplicantName('');
      setGuardianName('');
      setContactPhone('');
      setTargetGrade('');
    });
  }

  if (!institutionId) {
    return <EmptyState title="Select an institution first" description="Choose a school or college under Institutions to manage Admissions CRM." />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Admissions CRM & Funnel"
        description="Track enquiries, entrance tests, interviews, merit lists, and student conversion."
        actions={<Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>}
      />
      {notice ? <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</NotificationBanner> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Enquiries" value={enquiries.length} helper={`Pipeline total: ${textOf(pipeline, 'total', 'totalEnquiries')}`} />
        <StatCard label="Entrance Tests" value={tests.length} />
        <StatCard label="Merit Lists" value={meritLists.length} />
        <StatCard label="Converted" value={enquiries.filter((e) => String(e.status ?? '').toUpperCase() === 'ADMITTED' || String(e.status ?? '').toUpperCase() === 'CONVERTED').length} />
      </div>

      <div className="flex flex-wrap gap-2">
        {([['enquiries', 'Enquiry Pipeline'], ['tests', 'Entrance Tests & Interviews'], ['merit', 'Merit Lists']] as Array<[Tab, string]>).map(([id, label]) => (
          <Button key={id} size="sm" variant={tab === id ? 'primary' : 'outline'} onClick={() => setTab(id)}>{label}</Button>
        ))}
      </div>

      {loading ? <div className="grid min-h-36 place-items-center"><Spinner label="Loading admissions pipeline" /></div> : null}

      {!loading && tab === 'enquiries' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>New Admission Enquiry</CardTitle></CardHeader>
            <CardContent>
              <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => void handleCreateEnquiry(e)}>
                <Input required placeholder="Applicant full name" value={applicantName} onChange={(e) => setApplicantName(e.target.value)} />
                <Input placeholder="Parent / Guardian name" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} />
                <Input placeholder="Contact phone" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
                <Input placeholder="Target grade / class" value={targetGrade} onChange={(e) => setTargetGrade(e.target.value)} />
                <div className="sm:col-span-2 lg:col-span-4">
                  <Button type="submit" size="sm" disabled={busy}>Log Enquiry</Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {enquiries.length === 0 ? <EmptyState title="No enquiries yet" description="Logged or public microsite enquiries appear here." /> : (
            <div className="space-y-2">
              {enquiries.map((enq, idx) => {
                const id = Number(enq.id ?? 0);
                return (
                  <Card key={String(enq.id ?? idx)}>
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                      <div>
                        <p className="font-semibold">{textOf(enq, 'applicant_name', 'applicantName', 'student_name')}</p>
                        <p className="text-xs text-slate-500">
                          Guardian: {textOf(enq, 'guardian_name', 'guardianName')} · Phone: {textOf(enq, 'contact_phone', 'contactPhone')} · Grade: {textOf(enq, 'target_grade', 'targetGrade')}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge>{textOf(enq, 'status')}</Badge>
                        {id > 0 ? (
                          <>
                            <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Moved enquiry to SHORTLISTED.', () => eduApi.updateEnquiryStatus(institutionId, id, { status: 'SHORTLISTED' }))}>Shortlist</Button>
                            <Button size="sm" disabled={busy} onClick={() => void run('Converted enquiry to student.', () => eduApi.convertEnquiry(institutionId, id))}>Convert to Student</Button>
                          </>
                        ) : null}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {!loading && tab === 'tests' ? (
        <div className="space-y-3">
          {tests.length === 0 ? <EmptyState title="No admission tests scheduled" description="Entrance tests and interview evaluations appear here." /> : tests.map((t, idx) => (
            <Card key={String(t.id ?? idx)}>
              <CardContent className="flex items-center justify-between p-4 text-sm">
                <div>
                  <p className="font-semibold">{textOf(t, 'test_type', 'testType', 'title')} — Enquiry #{textOf(t, 'enquiry_id', 'enquiryId')}</p>
                  <p className="text-xs text-slate-500">Scheduled: {textOf(t, 'scheduled_at', 'scheduledAt')} · Score: {textOf(t, 'score')}</p>
                </div>
                <Badge>{textOf(t, 'outcome', 'status')}</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {!loading && tab === 'merit' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Publish Merit List</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input placeholder="Merit list title (e.g. Grade 1 Round 1)" value={meritTitle} onChange={(e) => setMeritTitle(e.target.value)} className="max-w-md" />
              <Button size="sm" disabled={busy || !meritTitle.trim()} onClick={() => void run('Merit list created.', async () => {
                await eduApi.createMeritList(institutionId, { title: meritTitle.trim() });
                setMeritTitle('');
              })}>Create Merit List</Button>
            </CardContent>
          </Card>
          {meritLists.length === 0 ? <EmptyState title="No merit lists" description="Create a merit list above to rank shortlisted applicants." /> : meritLists.map((m, idx) => (
            <Card key={String(m.id ?? idx)}>
              <CardContent className="flex items-center justify-between p-4 text-sm">
                <span className="font-medium">{textOf(m, 'title', 'name')}</span>
                <Badge>{textOf(m, 'status')}</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  );
}
