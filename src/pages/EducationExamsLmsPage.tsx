import { useCallback, useEffect, useState } from 'react';
import type { EduRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { eduApi, errorText, textOf } from '../lib/edu';
import { currentYearId, job, loadJobs, localMoment, numberedAnswers, personName, sectionScope, startingClass } from '../lib/eduForms';
import { useSchoolSetup } from '../lib/useSchoolSetup';
import { useSchoolPeople } from '../lib/useSchoolPeople';
import { Field, LoadProblem, Pick, selectClass, staffLabel, studentLabel } from '../components/fields';

type Mode = 'exams' | 'lms';

const CERTIFICATES: Record<string, string> = {
  BONAFIDE: 'Bonafide Certificate',
  TRANSFER: 'Transfer Certificate',
  CHARACTER: 'Character Certificate',
  MERIT: 'Merit Certificate',
};
type SubTab = 'exams' | 'holistic' | 'reports' | 'homework' | 'quizzes' | 'virtual' | 'buddy';

export default function EducationExamsLmsPage({ institutionId, mode, canManage = true, userId }: { institutionId: number | null; mode: Mode; canManage?: boolean; userId?: number }) {
  const [tab, setTab] = useState<SubTab>(mode === 'exams' ? 'exams' : 'homework');
  useEffect(() => { setTab(mode === 'exams' ? 'exams' : 'homework'); }, [mode]);

  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

  const setup = useSchoolSetup(institutionId);
  const people = useSchoolPeople(institutionId, canManage);
  const { sections } = setup;
  const { students } = people;
  const [chosenSectionId, setSelectedSectionId] = useState<number>(0);
  const [chosenStudentId, setSelectedStudentId] = useState<number>(0);
  const [chosenCourseId, setChosenCourseId] = useState<number>(0);
  const [problem, setProblem] = useState('');
  const start = startingClass(sections, setup.courses, setup.allocations, canManage ? null : Number(userId ?? 0));
  const selectedSectionId = chosenSectionId || start.sectionId;
  const selectedStudentId = chosenStudentId || Number(students[0]?.id ?? 0);
  const courseId = chosenCourseId || start.courseId;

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
  const [examDate, setExamDate] = useState('');
  const [examMaximum, setExamMaximum] = useState('100');
  const [marksValue, setMarksValue] = useState('');
  const [hallNumber, setHallNumber] = useState('');
  const [seatNumber, setSeatNumber] = useState('');
  const [studentAnswers, setStudentAnswers] = useState('');
  const [term, setTerm] = useState('TERM_1');
  const [certType, setCertType] = useState('BONAFIDE');
  const [omrAnswers, setOmrAnswers] = useState('');
  const [rubricCode, setRubricCode] = useState('');
  const [rubricTitle, setRubricTitle] = useState('');
  const [rubricDomain, setRubricDomain] = useState('COGNITIVE');
  const [hwTitle, setHwTitle] = useState('');
  const [hwInstructions, setHwInstructions] = useState('');
  const [hwDue, setHwDue] = useState('');
  const [quizTitle, setQuizTitle] = useState('');
  const [vcTitle, setVcTitle] = useState('');
  const [vcUrl, setVcUrl] = useState('');
  const [vcTeacherId, setVcTeacherId] = useState(0);
  const [vcStart, setVcStart] = useState('');
  const [vcEnd, setVcEnd] = useState('');
  const [buddyQuestion, setBuddyQuestion] = useState('');
  const [buddyAnswer, setBuddyAnswer] = useState('');

  const load = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    const ofSection = (list: (id: number, sectionId: number) => Promise<EduRecord[]>) => (selectedSectionId ? list(institutionId, selectedSectionId) : Promise.resolve([]));
    const ofStudent = (list: (id: number, studentId: number) => Promise<EduRecord[]>) => (selectedStudentId ? list(institutionId, selectedStudentId) : Promise.resolve([]));
    try {
      setProblem(await loadJobs(mode === 'exams'
        ? [
            job('examinations', ofSection(eduApi.listExaminations), setExams, []),
            job('report cards', ofStudent(eduApi.listReportCards), setReportCards, []),
            job('certificates', ofStudent(eduApi.listCertificates), setCertificates, []),
            job('progress rubrics', eduApi.listHolisticRubrics(institutionId), setRubrics, []),
            job('progress assessments', ofStudent(eduApi.listStudentHolisticAssessments), setHolistic, []),
          ]
        : [
            job('homework', ofSection(eduApi.listHomework), setHomework, []),
            job('quizzes', ofSection(eduApi.listQuizzes), setQuizzes, []),
            job('virtual classes', ofSection(eduApi.listVirtualClassrooms), setVirtualClasses, []),
            job('the timetable', ofSection(eduApi.listSectionTimetable), setTimetable, []),
          ]));
    } finally {
      setLoading(false);
    }
  }, [institutionId, mode, selectedSectionId, selectedStudentId]);

  useEffect(() => { void load(); }, [load]);

  async function run(message: string, fn: () => Promise<unknown>) {
    setBusy(true);
    setNotice(null);
    try {
      const detail = await fn();
      setNotice({ variant: 'success', text: typeof detail === 'string' && detail ? detail : message });
      await load();
    } catch (cause) {
      setNotice({ variant: 'error', text: errorText(cause) });
    } finally {
      setBusy(false);
    }
  }

  if (!institutionId) {
    return <EmptyState title="Select an institution first" description="Choose a school or college under Institutions first." />;
  }

  const scope = sectionScope(sections.find((row) => Number(row.id) === selectedSectionId));
  const inCourse = scope && courseId ? { ...scope, courseId } : null;
  const student = students.find((row) => Number(row.id) === selectedStudentId);
  const yearId = scope?.academicYearId ?? currentYearId(setup.years);
  const studentName = personName(student, 'the selected student');
  // Only teachers assigned to this section and course can hold its classes.
  const hosts = [...new Set(setup.allocations
    .filter((row) => Number(row.section_id) === selectedSectionId && Number(row.course_id) === courseId && row.active !== false)
    .map((row) => Number(row.teacher_user_id)))]
    .map((id): EduRecord => ({ ...people.members.find((member) => Number(member.user_id) === id), id }));
  const hostId = hosts.some((row) => row.id === vcTeacherId) ? vcTeacherId : Number(hosts[0]?.id ?? 0);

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
        actions={<Button size="sm" variant="outline" onClick={() => void Promise.all([load(), setup.reload()])} disabled={loading}>Refresh</Button>}
      />
      {notice ? <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</NotificationBanner> : null}
      <LoadProblem text={[setup.problem, people.problem, problem].filter(Boolean).join(' ')} />

      <div className="grid gap-3 rounded-lg border bg-white p-3 sm:grid-cols-3">
        <Pick label="Section" rows={sections} value={selectedSectionId} onChange={setSelectedSectionId} />
        <Pick label="Course" rows={setup.courses} value={courseId} onChange={setChosenCourseId} />
        <Pick label="Student" rows={students} value={selectedStudentId} onChange={setSelectedStudentId} name={studentLabel} />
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
            <CardContent className="grid gap-3 sm:grid-cols-3">
              <Field label="Title"><Input placeholder="e.g. Term 1 Mathematics" value={examTitle} onChange={(e) => setExamTitle(e.target.value)} /></Field>
              <Field label="Date"><Input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} /></Field>
              <Field label="Maximum marks"><Input type="number" min={1} value={examMaximum} onChange={(e) => setExamMaximum(e.target.value)} /></Field>
              <div className="sm:col-span-3">
                <Button size="sm" disabled={busy || !examTitle.trim() || !examDate || !(Number(examMaximum) > 0) || !inCourse} onClick={() => void run('Examination scheduled.', async () => {
                  await eduApi.createExamination(institutionId, { ...inCourse, title: examTitle.trim(), examDate, maximumScore: Number(examMaximum) });
                  setExamTitle('');
                })}>Create Exam</Button>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Marks, hall ticket and answer sheet for {studentName}</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3">
              <Field label="Marks"><Input type="number" min={0} value={marksValue} onChange={(e) => setMarksValue(e.target.value)} /></Field>
              <Field label="Hall"><Input placeholder="e.g. Hall-A" value={hallNumber} onChange={(e) => setHallNumber(e.target.value)} /></Field>
              <Field label="Seat"><Input placeholder="e.g. 12" value={seatNumber} onChange={(e) => setSeatNumber(e.target.value)} /></Field>
              <Field label="Answer key"><Input placeholder="e.g. A,B,C,D" value={omrAnswers} onChange={(e) => setOmrAnswers(e.target.value)} /></Field>
              <Field label="Student's answers"><Input placeholder="e.g. A,B,,D" value={studentAnswers} onChange={(e) => setStudentAnswers(e.target.value)} /></Field>
              <p className="self-end text-xs text-slate-500">Fill in what you need, then use the buttons on the exam below. Marks can be entered once the exam is completed. Marking an answer sheet gives one mark per correct answer and replaces the student's marks.</p>
            </CardContent>
          </Card>
          {exams.length === 0 ? <EmptyState title="No examinations in section" description="Schedule an exam above or choose another section." /> : exams.map((ex, idx) => {
            const exId = Number(ex.id ?? 0);
            return (
              <Card key={String(ex.id ?? idx)}>
                <CardContent className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                  <div>
                    <p className="font-semibold">{textOf(ex, 'title', 'name')}</p>
                    <p className="text-xs text-slate-500">Max marks: {textOf(ex, 'maximum_score')} · Date: {textOf(ex, 'exam_date')} · {textOf(ex, 'course_name')}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{textOf(ex, 'status')}</Badge>
                    {exId > 0 ? (
                      <>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Auto-assigned exam seating plan.', () => eduApi.autoAssignSeating(institutionId, exId))}>Auto-Assign Seating</Button>
                        <Button size="sm" variant="outline" disabled={busy || !selectedStudentId || !hallNumber.trim() || !seatNumber.trim()} onClick={() => void run(`Hall ticket issued for ${studentName}.`, () => eduApi.issueHallTicket(institutionId, exId, { studentId: selectedStudentId, hallNumber: hallNumber.trim(), seatNumber: seatNumber.trim() }))}>Issue Hall Ticket</Button>
                        {ex.status === 'SCHEDULED' ? (
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Exam marked as completed. Marks can now be entered.', () => eduApi.updateExaminationStatus(institutionId, exId, { status: 'COMPLETED' }))}>Mark Completed</Button>
                        ) : null}
                        {ex.status === 'COMPLETED' ? (
                          <Button size="sm" variant="outline" disabled={busy || !selectedStudentId || marksValue === ''} onClick={() => void run(`Recorded ${marksValue} marks for ${studentName}.`, () => eduApi.recordExamMarks(institutionId, exId, selectedStudentId, { score: Number(marksValue) }))}>Record Marks</Button>
                        ) : null}
                        <Button size="sm" variant="outline" disabled={busy || !selectedStudentId || !omrAnswers.trim() || !studentAnswers.trim()} onClick={() => void run('Answer sheet marked.', async () => {
                          const marked = await eduApi.evaluateOmr(institutionId, exId, {
                            answerKey: numberedAnswers(omrAnswers),
                            sheets: [{ studentId: selectedStudentId, responses: numberedAnswers(studentAnswers) }],
                          });
                          const result = (Array.isArray(marked.results) ? marked.results[0] : undefined) as EduRecord | undefined;
                          return result ? `Answer sheet marked for ${studentName}: ${textOf(result, 'correct')} correct, score ${textOf(result, 'score')}.` : '';
                        })}>Mark Answer Sheet</Button>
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
          {canManage ? <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Term" className={`${selectClass} max-w-36`} value={term} onChange={(e) => setTerm(e.target.value)}>
              <option value="TERM_1">Term 1</option>
              <option value="TERM_2">Term 2</option>
              <option value="TERM_3">Term 3</option>
              <option value="ANNUAL">Annual</option>
            </select>
            <Button size="sm" disabled={busy || !selectedStudentId || !yearId} onClick={() => void run('Report card generated.', () => eduApi.generateReportCard(institutionId, selectedStudentId, { term, academicYearId: yearId }))}>
              Generate Report Card for Selected Student
            </Button>
            <select className="rounded border border-slate-300 bg-white px-2 py-1.5 text-sm" value={certType} onChange={(e) => setCertType(e.target.value)}>
              {Object.entries(CERTIFICATES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <Button size="sm" variant="outline" disabled={busy || !selectedStudentId} onClick={() => void run(`${CERTIFICATES[certType]} issued.`, () => eduApi.issueCertificate(institutionId, selectedStudentId, { certificateType: certType, title: CERTIFICATES[certType] }))}>
              Issue Certificate
            </Button>
          </div> : null}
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
                    <p className="text-xs text-slate-500">Percentage: {textOf(rc, 'percentage')} · GPA: {textOf(rc, 'gpa')}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>{textOf(rc, 'status')}</Badge>
                    {rcId > 0 ? (
                      <>
                        {canManage && rc.status !== 'PUBLISHED' ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Report card published.', () => eduApi.publishReportCard(institutionId, rcId))}>Publish</Button> : null}
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Explanation ready.', async () => String((await eduApi.explainReportCard(institutionId, selectedStudentId, rcId)).narrative ?? ''))}>Explain</Button>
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
            <CardContent className="grid gap-3 sm:grid-cols-3">
              <Field label="Title"><Input value={hwTitle} onChange={(e) => setHwTitle(e.target.value)} /></Field>
              <Field label="Instructions"><Input value={hwInstructions} onChange={(e) => setHwInstructions(e.target.value)} /></Field>
              <Field label="Due (optional)"><Input type="datetime-local" value={hwDue} onChange={(e) => setHwDue(e.target.value)} /></Field>
              <div className="sm:col-span-3">
                <Button size="sm" disabled={busy || !hwTitle.trim() || !hwInstructions.trim() || !inCourse} onClick={() => void run('Homework posted.', async () => {
                  await eduApi.createHomework(institutionId, selectedSectionId, { ...inCourse, title: hwTitle.trim(), instructions: hwInstructions.trim(), dueAt: hwDue ? localMoment(hwDue) : undefined });
                  setHwTitle('');
                  setHwInstructions('');
                  setHwDue('');
                })}>Post Homework</Button>
              </div>
            </CardContent>
          </Card>
          {homework.map((h, idx) => (
            <Card key={String(h.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <span className="font-medium">{textOf(h, 'title')}</span>
              <Badge>{h.due_at ? `Due ${new Date(String(h.due_at)).toLocaleDateString()}` : 'No due date'}</Badge>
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
              <Button size="sm" disabled={busy || !quizTitle.trim() || !inCourse} onClick={() => void run('Quiz created.', async () => {
                await eduApi.createQuiz(institutionId, { ...inCourse, title: quizTitle.trim() });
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
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <Field label="Title"><Input value={vcTitle} onChange={(e) => setVcTitle(e.target.value)} /></Field>
              <Field label="Meeting link"><Input type="url" placeholder="https://" value={vcUrl} onChange={(e) => setVcUrl(e.target.value)} /></Field>
              <Field label="Starts"><Input type="datetime-local" value={vcStart} onChange={(e) => setVcStart(e.target.value)} /></Field>
              <Field label="Ends"><Input type="datetime-local" value={vcEnd} onChange={(e) => setVcEnd(e.target.value)} /></Field>
              <Pick label="Teacher" rows={hosts} value={hostId} onChange={setVcTeacherId} name={(row) => (row.email ? staffLabel(row) : `Teacher #${String(row.id)}`)} />
              <div className="space-y-2 self-end">
                {hosts.length === 0 ? <p className="text-sm text-slate-500">No teacher is assigned to this section and course yet. Assign one under Academics.</p> : null}
                <Button size="sm" disabled={busy || !vcTitle.trim() || !/^https:\/\//.test(vcUrl.trim()) || !vcStart || !vcEnd || !inCourse || !hostId} onClick={() => void run('Virtual classroom scheduled.', async () => {
                  await eduApi.createVirtualClassroom(institutionId, { ...inCourse, teacherUserId: hostId, title: vcTitle.trim(), joinUrl: vcUrl.trim(), startsAt: localMoment(vcStart), endsAt: localMoment(vcEnd) });
                  setVcTitle('');
                  setVcUrl('');
                })}>Schedule Class</Button>
              </div>
            </CardContent>
          </Card>
          {virtualClasses.map((vc, idx) => (
            <Card key={String(vc.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <span className="font-medium">{textOf(vc, 'title')} · {new Date(String(vc.starts_at)).toLocaleString()}</span>
              {/^https:\/\//.test(String(vc.join_url ?? '')) ? <a className="font-medium text-emerald-700 underline" href={String(vc.join_url)} target="_blank" rel="noreferrer">Join</a> : <Badge>{textOf(vc, 'status')}</Badge>}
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
