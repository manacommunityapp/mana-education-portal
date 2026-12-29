import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { EduRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { eduApi, errorText, textOf } from './lib/edu';
import { importRows, loadProblems, personName, sectionScope } from './lib/eduForms';
import { DOCUMENT_TYPES, uploadEducationFile } from './lib/upload';
import { useSchoolSetup } from './lib/useSchoolSetup';
import { Field, LoadProblem, Pick, studentLabel } from './components/fields';

type StudentTab = 'roster' | 'guardians' | 'documents' | 'medical' | 'transfers' | 'promotions';

export default function EducationStudentsPage({ institutionId, communityId }: { institutionId: number | null; communityId?: number | null }) {
  const [tab, setTab] = useState<StudentTab>('roster');
  const [students, setStudents] = useState<EduRecord[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Enroll form
  const [givenName, setGivenName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [admissionNumber, setAdmissionNumber] = useState('');
  const [chosenBranchId, setChosenBranchId] = useState(0);
  const [chosenSectionId, setChosenSectionId] = useState(0);

  // Student 360 state
  const [guardians, setGuardians] = useState<EduRecord[]>([]);
  const [documents, setDocuments] = useState<EduRecord[]>([]);
  const [medical, setMedical] = useState<EduRecord>({});
  const [promotions, setPromotions] = useState<EduRecord[]>([]);
  const [guardianUserId, setGuardianUserId] = useState('');
  const [guardianRelation, setGuardianRelation] = useState('PARENT');
  const [guardianPickup, setGuardianPickup] = useState(true);
  const [docType, setDocType] = useState('BIRTH_CERTIFICATE');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [bloodGroup, setBloodGroup] = useState('');
  const [allergies, setAllergies] = useState('');
  const [transferReason, setTransferReason] = useState('');
  const [targetSectionId, setTargetSectionId] = useState(0);
  const [bulkJson, setBulkJson] = useState('');
  const [problem, setProblem] = useState('');
  const [detailProblem, setDetailProblem] = useState('');
  const setup = useSchoolSetup(institutionId);

  const load = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    setError('');
    try {
      const list = await eduApi.listResource(institutionId, 'students');
      setStudents(list);
      setSelectedStudentId((chosen) => chosen || Number(list[0]?.id ?? 0));
      const [history] = await Promise.allSettled([eduApi.listPromotions(institutionId)]);
      setPromotions(history.status === 'fulfilled' ? history.value : []);
      setProblem(loadProblems([history], ['promotion history']));
    } catch (cause) {
      setError(errorText(cause, 'Unable to load students.'));
    } finally {
      setLoading(false);
    }
  }, [institutionId]);

  const loadStudentDetails = useCallback(async () => {
    if (!institutionId || !selectedStudentId) return;
    const [g, d, m] = await Promise.allSettled([
      eduApi.listGuardians(institutionId, selectedStudentId),
      eduApi.listStudentDocuments(institutionId, selectedStudentId),
      eduApi.getStudentMedical(institutionId, selectedStudentId),
    ]);
    // Clear what failed, so one student's records never stay on screen under another's name.
    setGuardians(g.status === 'fulfilled' ? g.value : []);
    setDocuments(d.status === 'fulfilled' ? d.value : []);
    setDetailProblem(loadProblems([g, d, m], ['guardians', 'documents', 'the medical profile']));
    if (m.status === 'fulfilled') {
      setMedical(m.value);
      setBloodGroup(String(m.value.blood_group ?? m.value.bloodGroup ?? ''));
      setAllergies(String(m.value.allergies ?? ''));
    } else {
      setMedical({});
      setBloodGroup('');
      setAllergies('');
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

  const branchId = chosenBranchId || Number(setup.branches[0]?.id ?? 0);
  const sectionId = chosenSectionId || Number(setup.sections[0]?.id ?? 0);
  const admitTo = sectionScope(setup.sections.find((row) => Number(row.id) === sectionId));
  const medicalReady = Number(medical.student_id ?? medical.studentId ?? 0) === selectedStudentId;

  async function attachDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!institutionId || !selectedStudentId || !docFile) return;
    const form = event.currentTarget;
    await run('Document added.', async () => {
      const mediaId = await uploadEducationFile(docFile, `student-${selectedStudentId}`, communityId);
      await eduApi.uploadStudentDocument(institutionId, selectedStudentId, { mediaId, documentType: docType });
      setDocFile(null);
      form.reset();
    });
  }

  async function enroll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!institutionId || !givenName.trim() || !branchId) return;
    await run('Student added. Admit them to a section next.', async () => {
      await eduApi.createResource(institutionId, 'students', {
        branchId,
        givenName: givenName.trim(),
        familyName: familyName.trim() || undefined,
        admissionNumber: admissionNumber.trim(),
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
        description="Add and admit students, and keep their guardians, documents and medical details."
        actions={<Button size="sm" variant="outline" onClick={() => void Promise.all([load(), loadStudentDetails(), setup.reload()])} disabled={loading}>Refresh</Button>}
      />
      {error ? <NotificationBanner variant="error">{error}</NotificationBanner> : null}
      {notice ? <NotificationBanner variant="success">{notice}</NotificationBanner> : null}
      <LoadProblem text={[setup.problem, problem, tab === 'roster' || tab === 'promotions' ? '' : detailProblem].filter(Boolean).join(' ')} />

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
            {students.map((st) => <option key={String(st.id)} value={Number(st.id)}>{studentLabel(st)}</option>)}
          </select>
        </div>
      ) : null}

      {tab === 'roster' ? (
        <>
          <Card>
            <CardContent className="space-y-3 p-5">
              <h2 className="font-semibold">Add student</h2>
              <form className="grid gap-3 sm:grid-cols-3" onSubmit={(e) => void enroll(e)}>
                <Input required placeholder="First name" value={givenName} onChange={(e) => setGivenName(e.target.value)} />
                <Input placeholder="Last name (optional)" value={familyName} onChange={(e) => setFamilyName(e.target.value)} />
                <Input required placeholder="Admission number" value={admissionNumber} onChange={(e) => setAdmissionNumber(e.target.value)} />
                <Pick label="Campus" rows={setup.branches} value={branchId} onChange={setChosenBranchId} />
                <div className="sm:col-span-3">
                  <Button type="submit" size="sm" disabled={saving || !branchId}>{saving ? 'Saving…' : 'Add student'}</Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {loading ? <div className="grid min-h-36 place-items-center"><Spinner label="Loading students" /></div> : students.length === 0 ? (
            <EmptyState title="No students enrolled" description="Add students above to populate the roster." />
          ) : (
            <div className="space-y-2">
              {students.some((st) => st.status === 'APPLIED') ? (
                <div className="max-w-sm rounded-lg border bg-white p-3">
                  <Pick label="Admit new students to" rows={setup.sections} value={sectionId} onChange={setChosenSectionId} />
                </div>
              ) : null}
              {students.map((st) => {
                const id = Number(st.id);
                const name = personName(st, `Student #${id}`);
                return (
                  <Card key={id}>
                    <CardContent className="flex flex-wrap items-center justify-between gap-2 p-4">
                      <div>
                        <div className="font-semibold">{name}</div>
                        <div className="text-xs text-slate-500">Admission: {textOf(st, 'admission_number')}</div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge>{textOf(st, 'status')}</Badge>
                        {st.status === 'APPLIED' ? (
                          <Button size="sm" disabled={saving || !admitTo} onClick={() => void run(`${name} admitted.`, () => eduApi.admitStudent(institutionId, id, { ...admitTo }))}>Admit</Button>
                        ) : null}
                        <Button size="sm" variant="outline" disabled={saving} onClick={() => void run(`Issued ID card for ${name}.`, () => eduApi.issueIdCard(institutionId, id))}>Issue ID</Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      ) : null}

      {tab === 'guardians' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Add Guardian Link</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3">
              <Input type="number" min={1} aria-label="Guardian account number" placeholder="Guardian's account number" value={guardianUserId} onChange={(e) => setGuardianUserId(e.target.value)} />
              <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={guardianRelation} onChange={(e) => setGuardianRelation(e.target.value)}>
                <option value="PARENT">Parent</option>
                <option value="FATHER">Father</option>
                <option value="MOTHER">Mother</option>
                <option value="GUARDIAN">Guardian</option>
              </select>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={guardianPickup} onChange={(e) => setGuardianPickup(e.target.checked)} />
                May collect the student
              </label>
              <div className="space-y-2 sm:col-span-3">
                <p className="text-sm text-slate-600">The guardian needs an account in this community. They confirm the link in their own portal before they can see the student.</p>
                <Button size="sm" disabled={saving || !selectedStudentId || !Number(guardianUserId)} onClick={() => void run('Guardian invited. They now need to accept the link.', async () => {
                  await eduApi.addGuardian(institutionId, selectedStudentId, {
                    guardianUserId: Number(guardianUserId),
                    relationship: guardianRelation,
                    primaryContact: guardians.length === 0,
                    pickupAuthorized: guardianPickup,
                  });
                  setGuardianUserId('');
                })}>Link Guardian</Button>
              </div>
            </CardContent>
          </Card>
          {guardians.map((g, idx) => (
            <Card key={String(g.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <span>{textOf(g, 'guardian_name', 'guardian_email', 'guardian_user_id')} · {textOf(g, 'relationship')} · {textOf(g, 'guardian_phone', 'guardian_email')}</span>
              <Badge>{textOf(g, 'status')}</Badge>
            </CardContent></Card>
          ))}
        </div>
      ) : null}

      {tab === 'documents' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Attach Student Document</CardTitle></CardHeader>
            <CardContent><form className="flex flex-wrap items-center gap-3" onSubmit={(e) => void attachDocument(e)}>
              <select aria-label="Document type" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={docType} onChange={(e) => setDocType(e.target.value)}>
                <option value="BIRTH_CERTIFICATE">Birth Certificate</option>
                <option value="TRANSFER_CERTIFICATE">Transfer Certificate</option>
                <option value="ACADEMIC_CERTIFICATE">Previous Marksheet or Certificate</option>
                <option value="MEDICAL">Medical</option>
                <option value="PHOTO">Photo</option>
                <option value="OTHER">ID Proof or Other</option>
              </select>
              <input type="file" required accept={DOCUMENT_TYPES} aria-label="Document file" className="min-w-0 flex-1 text-sm" onChange={(e) => setDocFile(e.target.files?.[0] ?? null)} />
              <Button type="submit" size="sm" disabled={saving || !selectedStudentId || !docFile}>{saving ? 'Saving…' : 'Add Document'}</Button>
            </form>
            </CardContent>
          </Card>
          {documents.map((d, idx) => (
            <Card key={String(d.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <span>{textOf(d, 'display_name', 'document_type').replaceAll('_', ' ')} · version {textOf(d, 'version_number')}</span>
              <div className="flex items-center gap-2">
                <Badge>{textOf(d, 'status', 'review_status')}</Badge>
                {d.status === 'PENDING' ? (
                  <>
                    <Button size="sm" variant="outline" disabled={saving} onClick={() => void run('Document approved.', () => eduApi.reviewStudentDocument(institutionId, Number(d.id), { status: 'APPROVED' }))}>Approve</Button>
                    <Button size="sm" variant="outline" disabled={saving} onClick={() => void run('Document rejected.', () => eduApi.reviewStudentDocument(institutionId, Number(d.id), { status: 'REJECTED' }))}>Reject</Button>
                  </>
                ) : null}
              </div>
            </CardContent></Card>
          ))}
        </div>
      ) : null}

      {tab === 'medical' ? (
        <Card>
          <CardHeader><CardTitle>Medical Profile</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Input placeholder="Blood group (e.g. O+)" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} />
            <Input placeholder="Allergies / conditions" value={allergies} onChange={(e) => setAllergies(e.target.value)} />
            <p className="text-xs text-slate-500 sm:col-span-2">Current saved blood group: {textOf(medical, 'blood_group', 'bloodGroup')}</p>
            <div className="sm:col-span-2">
              <Button size="sm" disabled={saving || !selectedStudentId || !medicalReady} onClick={() => void run('Medical profile saved.', () => eduApi.updateStudentMedical(institutionId, selectedStudentId, {
                // The server replaces the whole record, so what is not on this form is sent back unchanged.
                conditions: medical.conditions ?? undefined,
                vaccinations: medical.vaccinations ?? undefined,
                emergencyNotes: medical.emergency_notes ?? undefined,
                doctorName: medical.doctor_name ?? undefined,
                bloodGroup: bloodGroup.trim() || undefined,
                allergies: allergies.trim() || undefined,
              }))}>Save Medical Profile</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {tab === 'transfers' ? (
        <Card>
          <CardHeader><CardTitle>Move Student to Another Section</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Pick label="New section" rows={setup.sections} value={targetSectionId} onChange={setTargetSectionId} />
            <Field label="Reason"><Input value={transferReason} onChange={(e) => setTransferReason(e.target.value)} /></Field>
            <div className="sm:col-span-2">
              <Button size="sm" disabled={saving || !selectedStudentId || !targetSectionId || !transferReason.trim()} onClick={() => void run('Student moved to the new section.', async () => {
                const scope = sectionScope(setup.sections.find((row) => Number(row.id) === targetSectionId));
                if (!scope) throw new Error('This section has no campus or academic year.');
                await eduApi.transferStudent(institutionId, selectedStudentId, { ...scope, reason: transferReason.trim() });
                setTransferReason(''); setTargetSectionId(0);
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
              <div className="max-w-sm"><Pick label="Campus for these students" rows={setup.branches} value={branchId} onChange={setChosenBranchId} /></div>
              <Button size="sm" disabled={saving || !bulkJson.trim() || !branchId} onClick={() => void run('Students imported. Admit them from the roster.', async () => {
                await eduApi.bulkImportStudents(institutionId, importRows(bulkJson, branchId));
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
