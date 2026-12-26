import { useCallback, useEffect, useState } from 'react';
import type { EduRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { eduApi, errorText, textOf } from '../lib/edu';

type Mode = 'exams' | 'lms';
type SubTab = 'exams' | 'holistic' | 'reports' | 'homework' | 'quizzes' | 'virtual' | 'buddy';

export default function EducationExamsLmsPage({ institutionId, mode }: { institutionId: number | null; mode: Mode }) {
  const [tab, setTab] = useState<SubTab>(mode === 'exams' ? 'exams' : 'homework');
  useEffect(() => { setTab(mode === 'exams' ? 'exams' : 'homework'); }, [mode]);

  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

  const [sections, setSections] = useState<EduRecord[]>([]);
  const [students, setStudents] = useState<EduRecord[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState<number>(0);
  const [selectedStudentId, setSelectedStudentId] = useState<number>(0);

  const [exams, setExams] = useState<EduRecord[]>([]);
  const [certificates, setCertificates] = useState<EduRecord[]>([]);
  const [timetable, setTimetable] = useState<EduRecord[]>([]);
  const [rubrics, setRubrics] = useState<EduRecord[]>([]);
  const [holistic, setHolistic] = useState<EduRecord[]>([]);
  const [reportCards, setReportCards] = useState<EduRecord[]>([]);
  const [homework, setHomework] = useState<EduRecord[]>([]);
  const [quizzes, setQuizzes] = useState<EduRecord[]>([]);
  const [virtualClasses, setVirtualClasses] = useState<EduRecord[]>([]);

  const [examTitle, setExamTitle] = useState('');
  const [marksValue, setMarksValue] = useState('85');
  const [certType, setCertType] = useState('BONAFIDE');
  const [omrAnswers, setOmrAnswers] = useState('A,B,C,D');
  const [rubricCode, setRubricCode] = useState('');
  const [rubricTitle, setRubricTitle] = useState('');
  const [rubricDomain, setRubricDomain] = useState('COGNITIVE');
  const [hwTitle, setHwTitle] = useState('');
  const [quizTitle, setQuizTitle] = useState('');
  const [vcTitle, setVcTitle] = useState('');
  const [vcUrl, setVcUrl] = useState('');
  const [buddyQuestion, setBuddyQuestion] = useState('');
  const [buddyAnswer, setBuddyAnswer] = useState('');

  const loadBase = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    try {
      const [sec, stu, rub] = await Promise.allSettled([
        eduApi.listResource(institutionId, 'sections'),
        eduApi.listResource(institutionId, 'students'),
        eduApi.listHolisticRubrics(institutionId),
      ]);
      if (sec.status === 'fulfilled') {
        setSections(sec.value);
        if (!selectedSectionId && sec.value.length > 0) setSelectedSectionId(Number(sec.value[0].id));
      }
      if (stu.status === 'fulfilled') {
        setStudents(stu.value);
        if (!selectedStudentId && stu.value.length > 0) setSelectedStudentId(Number(stu.value[0].id));
      }
      if (rub.status === 'fulfilled') setRubrics(rub.value);
    } finally {
      setLoading(false);
    }
  }, [institutionId, selectedSectionId, selectedStudentId]);

  const loadScoped = useCallback(async () => {
    if (!institutionId) return;
    const jobs: Promise<void>[] = [];
    if (selectedSectionId > 0) {
      jobs.push(
        eduApi.listExaminations(institutionId, selectedSectionId).then(setExams).catch(() => setExams([])),
        eduApi.listHomework(institutionId, selectedSectionId).then(setHomework).catch(() => setHomework([])),
        eduApi.listQuizzes(institutionId, selectedSectionId).then(setQuizzes).catch(() => setQuizzes([])),
        eduApi.listVirtualClassrooms(institutionId, selectedSectionId).then(setVirtualClasses).catch(() => setVirtualClasses([])),
        eduApi.listSectionTimetable(institutionId, selectedSectionId).then(setTimetable).catch(() => setTimetable([])),
      );
    }
    if (selectedStudentId > 0) {
      jobs.push(
        eduApi.listReportCards(institutionId, selectedStudentId).then(setReportCards).catch(() => setReportCards([])),
        eduApi.listStudentHolisticAssessments(institutionId, selectedStudentId).then(setHolistic).catch(() => setHolistic([])),
        eduApi.listCertificates(institutionId, selectedStudentId).then(setCertificates).catch(() => setCertificates([])),
      );
    }
    await Promise.all(jobs);
  }, [institutionId, selectedSectionId, selectedStudentId]);

  useEffect(() => { void loadBase(); }, [loadBase]);
  useEffect(() => { void loadScoped(); }, [loadScoped]);

  async function run(message: string, fn: () => Promise<unknown>) {
    setBusy(true);
    setNotice(null);
    try {
      await fn();
      setNotice({ variant: 'success', text: message });
      await Promise.all([loadBase(), loadScoped()]);
    } catch (cause) {
      setNotice({ variant: 'error', text: errorText(cause) });
    } finally {
      setBusy(false);
    }
  }

  if (!institutionId) {
    return <EmptyState title="Select an institution first" description="Choose a school or college under Institutions first." />;
  }

  const tabs: Array<[SubTab, string]> = mode === 'exams'
    ? [['exams', 'Examinations, Seating & OMR'], ['reports', 'Report Cards & AI Explain'], ['holistic', 'Holistic Progress Cards (NEP)']]
    : [['homework', 'Homework & Assignments'], ['quizzes', 'Quizzes & Question Bank'], ['virtual', 'Virtual Classrooms'], ['buddy', 'Mana Education Buddy AI']];

  return (
    <div className="space-y-5">
      <PageHeader
        title={mode === 'exams' ? 'Examinations, Seating, OMR & Holistic Report Cards' : 'Learning Management System (LMS) & Mana Buddy'}
        description={mode === 'exams'
          ? 'Manage exam schedules, automated seating plans, OMR evaluation, report cards, and NEP holistic progress rubrics.'
          : 'Publish homework, assignments, quizzes, virtual classrooms, and run Mana Education Buddy AI assistance.'}
        actions={<Button size="sm" variant="outline" onClick={() => void Promise.all([loadBase(), loadScoped()])} disabled={loading}>Refresh</Button>}
      />
      {notice ? <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</NotificationBanner> : null}

      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-white p-3 text-sm">
        <label className="flex items-center gap-2 font-medium">
          Section:
          <select className="rounded border px-2 py-1" value={selectedSectionId} onChange={(e) => setSelectedSectionId(Number(e.target.value))}>
            <option value={0}>Select section</option>
            {sections.map((s) => <option key={String(s.id)} value={Number(s.id)}>{textOf(s, 'name', 'code')} (#{String(s.id)})</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 font-medium">
          Student:
          <select className="rounded border px-2 py-1" value={selectedStudentId} onChange={(e) => setSelectedStudentId(Number(e.target.value))}>
            <option value={0}>Select student</option>
            {students.map((s) => <option key={String(s.id)} value={Number(s.id)}>{textOf(s, 'fullName', 'full_name', 'given_name')} (#{String(s.id)})</option>)}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map(([id, label]) => (
          <Button key={id} size="sm" variant={tab === id ? 'primary' : 'outline'} onClick={() => setTab(id)}>{label}</Button>
        ))}
      </div>

      {loading ? <div className="grid min-h-36 place-items-center"><Spinner label="Loading module" /></div> : null}

      {!loading && tab === 'exams' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Schedule Examination</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input placeholder="Exam title (e.g. Term 1 Mathematics)" value={examTitle} onChange={(e) => setExamTitle(e.target.value)} className="max-w-md" />
              <Button size="sm" disabled={busy || !examTitle.trim() || !selectedSectionId} onClick={() => void run('Examination scheduled.', async () => {
                await eduApi.createExamination(institutionId, { title: examTitle.trim(), sectionId: selectedSectionId, maxMarks: 100 });
                setExamTitle('');
              })}>Create Exam</Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>OMR Batch Answer Key & Quick Marks</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap items-center gap-3 text-sm">
              <Input placeholder="Comma-separated answer key (e.g. A,B,C,D)" value={omrAnswers} onChange={(e) => setOmrAnswers(e.target.value)} className="max-w-md" />
              <Input type="number" placeholder="Marks" value={marksValue} onChange={(e) => setMarksValue(e.target.value)} className="max-w-28" />
            </CardContent>
          </Card>
          {exams.length === 0 ? <EmptyState title="No examinations in section" description="Schedule an exam above or choose another section." /> : exams.map((ex, idx) => {
            const exId = Number(ex.id ?? 0);
            return (
              <Card key={String(ex.id ?? idx)}>
                <CardContent className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                  <div>
                    <p className="font-semibold">{textOf(ex, 'title', 'name')}</p>
                    <p className="text-xs text-slate-500">Max marks: {textOf(ex, 'max_marks', 'maxMarks')} · Date: {textOf(ex, 'exam_date', 'examDate')}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{textOf(ex, 'status')}</Badge>
                    {exId > 0 ? (
                      <>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Auto-assigned exam seating plan.', () => eduApi.autoAssignSeating(institutionId, exId))}>Auto-Assign Seating</Button>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Hall tickets generated.', () => eduApi.issueHallTicket(institutionId, exId, { studentId: selectedStudentId || undefined }))}>Issue Hall Ticket</Button>
                        {selectedStudentId > 0 ? (
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(`Recorded ${marksValue} marks for student #${selectedStudentId}.`, () => eduApi.recordExamMarks(institutionId, exId, selectedStudentId, { marksObtained: Number(marksValue || 0) }))}>Record Marks ({marksValue})</Button>
                        ) : null}
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('OMR batch evaluation completed.', () => eduApi.evaluateOmr(institutionId, exId, { answerKey: omrAnswers.split(',').map((a) => a.trim()).filter(Boolean), sheets: [] }))}>Evaluate OMR</Button>
                        <a className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50" href={`/api/education/institutions/${institutionId}/examinations/${exId}/seating/pdf`} target="_blank" rel="noreferrer">Seating PDF</a>
                        <a className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50" href={`/api/education/institutions/${institutionId}/examinations/${exId}/question-paper/pdf`} target="_blank" rel="noreferrer">Paper PDF</a>
                      </>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}

      {!loading && tab === 'reports' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={busy || !selectedStudentId} onClick={() => void run('Report card generated.', () => eduApi.generateReportCard(institutionId, selectedStudentId, { term: 'TERM_1' }))}>
              Generate Report Card for Selected Student
            </Button>
            <select className="rounded border border-slate-300 bg-white px-2 py-1.5 text-sm" value={certType} onChange={(e) => setCertType(e.target.value)}>
              <option value="BONAFIDE">Bonafide Certificate</option>
              <option value="TRANSFER">Transfer Certificate</option>
              <option value="CHARACTER">Character Certificate</option>
              <option value="MERIT">Merit Certificate</option>
            </select>
            <Button size="sm" variant="outline" disabled={busy || !selectedStudentId} onClick={() => void run(`${certType} certificate issued.`, () => eduApi.issueCertificate(institutionId, selectedStudentId, { certificateType: certType }))}>
              Issue Certificate
            </Button>
          </div>
          {certificates.length > 0 ? (
            <Card>
              <CardHeader><CardTitle>Issued Certificates ({certificates.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {certificates.map((c, idx) => (
                  <div key={String(c.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <span>{textOf(c, 'certificate_type', 'title')} · Token: {textOf(c, 'verification_token')}</span>
                    <Badge variant="success">{textOf(c, 'status')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
          {reportCards.length === 0 ? <EmptyState title="No report cards yet" description="Generate a report card for the selected student above." /> : reportCards.map((rc, idx) => {
            const rcId = Number(rc.id ?? 0);
            return (
              <Card key={String(rc.id ?? idx)}>
                <CardContent className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                  <div>
                    <p className="font-semibold">Report Card #{textOf(rc, 'id')} — {textOf(rc, 'term', 'grade')}</p>
                    <p className="text-xs text-slate-500">Percentage: {textOf(rc, 'percentage')}% · GPA: {textOf(rc, 'gpa')}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>{textOf(rc, 'status')}</Badge>
                    {rcId > 0 ? (
                      <>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Report card published.', () => eduApi.publishReportCard(institutionId, rcId))}>Publish</Button>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('AI explanation generated.', () => eduApi.explainReportCard(institutionId, selectedStudentId, rcId))}>AI Explain</Button>
                        <a className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50" href={`/api/education/institutions/${institutionId}/students/${selectedStudentId}/report-cards/${rcId}/pdf`} target="_blank" rel="noreferrer">PDF</a>
                      </>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}

      {!loading && tab === 'holistic' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Add NEP Holistic Competency Rubric</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-4">
              <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={rubricDomain} onChange={(e) => setRubricDomain(e.target.value)}>
                <option value="COGNITIVE">Cognitive</option>
                <option value="SOCIO_EMOTIONAL">Socio-Emotional</option>
                <option value="PHYSICAL">Physical & Sports</option>
                <option value="ARTS_CREATIVE">Arts & Creative</option>
                <option value="ETHICS_CITIZENSHIP">Ethics & Citizenship</option>
                <option value="LIFE_SKILLS">Life Skills</option>
              </select>
              <Input placeholder="Code (e.g. SE-TEAM-01)" value={rubricCode} onChange={(e) => setRubricCode(e.target.value)} />
              <Input placeholder="Competency title" value={rubricTitle} onChange={(e) => setRubricTitle(e.target.value)} />
              <Button size="sm" disabled={busy || !rubricCode.trim() || !rubricTitle.trim()} onClick={() => void run('Holistic rubric created.', async () => {
                await eduApi.createHolisticRubric(institutionId, { domain: rubricDomain, competencyCode: rubricCode.trim(), title: rubricTitle.trim() });
                setRubricCode('');
                setRubricTitle('');
              })}>Add Rubric</Button>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Active Rubrics ({rubrics.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {rubrics.map((r, idx) => (
                  <div key={String(r.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <div>
                      <p className="font-medium">{textOf(r, 'title')}</p>
                      <p className="text-xs text-slate-500">{textOf(r, 'domain')} · {textOf(r, 'competency_code')}</p>
                    </div>
                    {selectedStudentId > 0 ? (
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Recorded PROFICIENT assessment.', () => eduApi.recordHolisticAssessment(institutionId, selectedStudentId, { rubricId: Number(r.id), proficiencyLevel: 'PROFICIENT', termLabel: 'TERM_1' }))}>
                        Rate Proficient
                      </Button>
                    ) : null}
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Student Holistic Progress ({holistic.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {holistic.length === 0 ? <p className="text-slate-500">No holistic assessments recorded for this student yet.</p> : holistic.map((h, idx) => (
                  <div key={String(h.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <div>
                      <p className="font-medium">{textOf(h, 'rubric_title', 'competency_code')}</p>
                      <p className="text-xs text-slate-500">{textOf(h, 'domain')} · {textOf(h, 'term_label')} ({textOf(h, 'assessor_type')})</p>
                    </div>
                    <Badge variant="success">{textOf(h, 'proficiency_level')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {!loading && tab === 'homework' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Assign Homework to Section</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input placeholder="Homework title" value={hwTitle} onChange={(e) => setHwTitle(e.target.value)} className="max-w-md" />
              <Button size="sm" disabled={busy || !hwTitle.trim() || !selectedSectionId} onClick={() => void run('Homework posted.', async () => {
                await eduApi.createHomework(institutionId, selectedSectionId, { title: hwTitle.trim() });
                setHwTitle('');
              })}>Post Homework</Button>
            </CardContent>
          </Card>
          {homework.map((h, idx) => (
            <Card key={String(h.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <span className="font-medium">{textOf(h, 'title')}</span>
              <Badge>{textOf(h, 'due_date', 'dueDate', 'status')}</Badge>
            </CardContent></Card>
          ))}
          {timetable.length > 0 ? (
            <Card>
              <CardHeader><CardTitle>Section Timetable ({timetable.length} periods)</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {timetable.slice(0, 12).map((tt, idx) => (
                  <div key={String(tt.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <span>Day {textOf(tt, 'day_of_week', 'dayOfWeek')} · {textOf(tt, 'starts_at', 'start_time')}</span>
                    <Badge>{textOf(tt, 'course_name', 'room')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}

      {!loading && tab === 'quizzes' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Create Online Quiz</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input placeholder="Quiz title" value={quizTitle} onChange={(e) => setQuizTitle(e.target.value)} className="max-w-md" />
              <Button size="sm" disabled={busy || !quizTitle.trim() || !selectedSectionId} onClick={() => void run('Quiz created.', async () => {
                await eduApi.createQuiz(institutionId, { title: quizTitle.trim(), sectionId: selectedSectionId });
                setQuizTitle('');
              })}>Create Quiz</Button>
            </CardContent>
          </Card>
          {quizzes.map((q, idx) => (
            <Card key={String(q.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <span className="font-medium">{textOf(q, 'title')}</span>
              <Badge>{textOf(q, 'status')}</Badge>
            </CardContent></Card>
          ))}
        </div>
      ) : null}

      {!loading && tab === 'virtual' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Schedule Virtual Classroom</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input placeholder="Session title" value={vcTitle} onChange={(e) => setVcTitle(e.target.value)} />
              <Input placeholder="Meeting URL" value={vcUrl} onChange={(e) => setVcUrl(e.target.value)} />
              <Button size="sm" disabled={busy || !vcTitle.trim() || !selectedSectionId} onClick={() => void run('Virtual classroom scheduled.', async () => {
                await eduApi.createVirtualClassroom(institutionId, { title: vcTitle.trim(), meetingUrl: vcUrl.trim() || undefined, sectionId: selectedSectionId });
                setVcTitle('');
                setVcUrl('');
              })}>Schedule Class</Button>
            </CardContent>
          </Card>
          {virtualClasses.map((vc, idx) => (
            <Card key={String(vc.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <span className="font-medium">{textOf(vc, 'title')}</span>
              <Badge>{textOf(vc, 'meeting_url', 'status')}</Badge>
            </CardContent></Card>
          ))}
        </div>
      ) : null}

      {!loading && tab === 'buddy' ? (
        <Card>
          <CardHeader><CardTitle>Mana Education Buddy (AI Learning Assistant)</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Input placeholder="Ask a study question or request a revision plan..." value={buddyQuestion} onChange={(e) => setBuddyQuestion(e.target.value)} className="max-w-xl" />
              <Button size="sm" disabled={busy || !buddyQuestion.trim() || !selectedStudentId} onClick={() => void (async () => {
                setBusy(true);
                try {
                  const res = await eduApi.askEducationBuddy(institutionId, selectedStudentId, { question: buddyQuestion.trim() });
                  setBuddyAnswer(textOf(res, 'answer', 'response', 'message'));
                } catch (cause) {
                  setNotice({ variant: 'error', text: errorText(cause) });
                } finally {
                  setBusy(false);
                }
              })()}>Ask Mana Buddy</Button>
            </div>
            {buddyAnswer ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">{buddyAnswer}</div> : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
