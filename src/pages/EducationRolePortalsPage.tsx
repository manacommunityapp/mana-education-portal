import { useCallback, useEffect, useState } from 'react';
import type { EduRecord, StoredUser } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { eduApi, errorText, textOf } from '../lib/edu';
import { job, loadJobs, personName } from '../lib/eduForms';
import { LoadProblem, Pick } from '../components/fields';

type PortalRole = 'teacher' | 'parent' | 'student';

function studentsOf(dashboard: EduRecord): EduRecord[] {
  return Array.isArray(dashboard.students) ? (dashboard.students as EduRecord[]) : [];
}

/** Surveys belong to a school, and families reach their schools through the students linked to them. */
async function surveysOf(students: EduRecord[], audience: string): Promise<EduRecord[]> {
  const schools = [...new Set(students.map((row) => Number(row.institution_id)).filter(Boolean))];
  const lists = await Promise.all(schools.map(async (school) => (await eduApi.listSurveys(school, audience)).map((row) => ({ ...row, institution_id: school }))));
  return lists.flat();
}

export default function EducationRolePortalsPage({
  role,
  institutionId,
  user,
}: {
  role: PortalRole;
  institutionId: number | null;
  user: StoredUser;
}) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

  const [teacherTimetable, setTeacherTimetable] = useState<EduRecord[]>([]);
  const [teacherAllocations, setTeacherAllocations] = useState<EduRecord[]>([]);
  const [parentDashboard, setParentDashboard] = useState<EduRecord>({});
  const [children, setChildren] = useState<EduRecord[]>([]);
  const [parentInbox, setParentInbox] = useState<EduRecord[]>([]);
  const [studentDashboard, setStudentDashboard] = useState<EduRecord>({});
  const [notifications, setNotifications] = useState<EduRecord[]>([]);
  const [diary, setDiary] = useState<EduRecord[]>([]);
  const [ptmSlots, setPtmSlots] = useState<EduRecord[]>([]);
  const [surveys, setSurveys] = useState<EduRecord[]>([]);

  const [diaryTitle, setDiaryTitle] = useState('');
  const [diaryNotes, setDiaryNotes] = useState('');
  const [parentMessage, setParentMessage] = useState('');
  const [problem, setProblem] = useState('');
  const [names, setNames] = useState<{ sections: EduRecord[]; courses: EduRecord[] }>({ sections: [], courses: [] });
  const [chosenAllocationId, setAllocationId] = useState(0);
  const [replyToId, setReplyToId] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (role === 'teacher' && institutionId) {
        const uid = Number(user.userId ?? 0);
        setProblem(await loadJobs([
          job('your timetable', uid > 0 ? eduApi.listTeacherTimetable(institutionId, uid) : Promise.resolve([]), setTeacherTimetable, []),
          job('your sections', eduApi.listResource(institutionId, 'teacher-allocations')
            .then((rows) => rows.filter((row) => Number(row.teacher_user_id) === uid && row.active !== false)), setTeacherAllocations, []),
          job('sections', eduApi.listResource(institutionId, 'sections'), (sections) => setNames((old) => ({ ...old, sections })), []),
          job('courses', eduApi.listResource(institutionId, 'courses'), (courses) => setNames((old) => ({ ...old, courses })), []),
          job('diary entries', eduApi.listDiaryEntries(institutionId), setDiary, []),
          job('meeting slots', eduApi.listPtmSlots(institutionId), setPtmSlots, []),
        ]));
      } else if (role === 'parent') {
        const family = eduApi.getParentChildren();
        setProblem(await loadJobs([
          job('your notices', eduApi.getParentDashboard(), setParentDashboard, {}),
          job('your children', family, setChildren, []),
          job('messages', eduApi.getParentInbox(), setParentInbox, []),
          job('notifications', eduApi.listEducationNotifications(20), setNotifications, []),
          job('surveys', family.catch((): EduRecord[] => []).then((rows) => surveysOf(rows, 'PARENTS')), setSurveys, []),
        ]));
      } else if (role === 'student') {
        const profile = eduApi.getStudentDashboard();
        setProblem(await loadJobs([
          job('your profile', profile, setStudentDashboard, {}),
          job('notifications', eduApi.listEducationNotifications(20), setNotifications, []),
          job('surveys', profile.catch((): EduRecord => ({})).then((value) => surveysOf(studentsOf(value), 'STUDENTS')), setSurveys, []),
        ]));
      }
    } finally {
      setLoading(false);
    }
  }, [role, institutionId, user.userId]);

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

  const allocationId = chosenAllocationId || Number(teacherAllocations[0]?.id ?? 0);
  const allocation = teacherAllocations.find((row) => Number(row.id) === allocationId);
  const nameOf = (rows: EduRecord[], id: unknown) => textOf(rows.find((row) => Number(row.id) === Number(id)), 'name', 'title');
  const replyTo = parentInbox.find((row) => Number(row.id) === replyToId);
  const myProfile = studentsOf(studentDashboard)[0];

  return (
    <div className="space-y-5">
      <PageHeader
        title={role === 'teacher' ? 'Mana Teacher Portal' : role === 'parent' ? 'Mana Parent Portal' : 'Mana Student Portal'}
        description={
          role === 'teacher'
            ? 'Focused staff workspace for your allocated classes, timetable, digital diary, and PTM slots.'
            : role === 'parent'
              ? 'View your children’s attendance, report cards, fees, digital diary, messages, and school surveys.'
              : 'Your personal timetable, coursework, exams, certificates, notices, and learning tools.'
        }
        actions={<Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>}
      />
      {notice ? <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</NotificationBanner> : null}
      <LoadProblem text={problem} />

      {loading ? <div className="grid min-h-36 place-items-center"><Spinner label="Loading portal" /></div> : null}

      {!loading && role === 'teacher' ? (
        !institutionId ? (
          <EmptyState title="Select an institution first" description="Pick your school under Institutions to load your teacher schedule." />
        ) : (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard label="My Timetable Slots" value={teacherTimetable.length} />
              <StatCard label="Assigned Sections" value={teacherAllocations.length} />
              <StatCard label="PTM Slots" value={ptmSlots.length} />
            </div>

            <Card>
              <CardHeader><CardTitle>Post Digital Diary Note to Parents</CardTitle></CardHeader>
              <CardContent className="grid items-end gap-3 sm:grid-cols-2">
                <Pick label="Section" rows={teacherAllocations} value={allocationId} onChange={setAllocationId} name={(row) => `${nameOf(names.sections, row.section_id)} · ${nameOf(names.courses, row.course_id)}`} />
                <Input placeholder="Diary title (e.g. Math Chapter 4 Homework)" value={diaryTitle} onChange={(e) => setDiaryTitle(e.target.value)} />
                <Input placeholder="Notes for parents & students" value={diaryNotes} onChange={(e) => setDiaryNotes(e.target.value)} />
                <Button size="sm" disabled={busy || !allocation || !diaryTitle.trim() || !diaryNotes.trim()} onClick={() => void run('Digital diary posted.', async () => {
                  await eduApi.createDiaryEntry(institutionId, { sectionId: Number(allocation?.section_id), branchId: Number(allocation?.branch_id), title: diaryTitle.trim(), notes: diaryNotes.trim(), entryType: 'HOMEWORK_NOTE' });
                  setDiaryTitle('');
                  setDiaryNotes('');
                })}>Publish Diary</Button>
                {teacherAllocations.length === 0 ? <p className="text-sm text-slate-500 sm:col-span-2">You are not assigned to a section yet. Ask your school administrator to assign you under Academics.</p> : null}
              </CardContent>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader><CardTitle>My Timetable ({teacherTimetable.length})</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {teacherTimetable.length === 0 ? <p className="text-slate-500">No timetable periods allocated yet.</p> : teacherTimetable.map((t, idx) => (
                    <div key={String(t.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                      <span>Day {textOf(t, 'day_of_week', 'dayOfWeek')} · {textOf(t, 'start_time', 'starts_at')}</span>
                      <Badge>{textOf(t, 'course_name', 'room')}</Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle>Recent Diary Entries ({diary.length})</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {diary.slice(0, 8).map((d, idx) => (
                    <div key={String(d.id ?? idx)} className="rounded border p-2.5">
                      <div className="flex items-center justify-between"><span className="font-medium">{textOf(d, 'title')}</span><Badge>{textOf(d, 'entry_type')}</Badge></div>
                      <p className="mt-1 text-xs text-slate-600">{textOf(d, 'notes')}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        )
      ) : null}

      {!loading && role === 'parent' ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Linked Children" value={children.length} />
            <StatCard label="Unread Notices" value={textOf(parentDashboard, 'unreadCount')} />
            <StatCard label="Parent Inbox" value={parentInbox.length} />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>My Children</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {children.length === 0 ? <p className="text-slate-500">No children linked to your guardian account yet.</p> : children.map((c, idx) => (
                  <div key={String(c.id ?? c.student_id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <div>
                      <p className="font-semibold">{personName(c)}</p>
                      <p className="text-xs text-slate-500">Admission: {textOf(c, 'admission_number')} · {textOf(c, 'institution_name')}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="success">{textOf(c, 'status')}</Badge>
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Pickup code issued.', async () => {
                        const pickup = await eduApi.issuePickupOtp(Number(c.institution_id), Number(c.student_id));
                        return `Pickup code for ${personName(c)}: ${textOf(pickup, 'otp')}. Show it at the school gate within ${textOf(pickup, 'expiresInMinutes')} minutes.`;
                      })}>Pickup code</Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Teacher Communication Inbox</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                {parentInbox.length === 0 ? <p className="text-slate-500">Messages from your child's school appear here. You can reply once a member of staff has written to you.</p> : (
                  <div className="space-y-2">
                    <Pick label="Reply to" rows={parentInbox} value={replyToId} onChange={setReplyToId} name={(row) => `${textOf(row, 'subject')} (${personName(row)})`} />
                    <div className="flex gap-2">
                      <Input placeholder="Your reply" value={parentMessage} onChange={(e) => setParentMessage(e.target.value)} />
                      <Button size="sm" disabled={busy || !replyTo || !parentMessage.trim()} onClick={() => void run('Reply sent.', async () => {
                        const subject = textOf(replyTo, 'subject');
                        await eduApi.sendParentMessage({
                          studentId: Number(replyTo?.student_id),
                          staffUserId: Number(replyTo?.sender_user_id),
                          subject: /^re:/i.test(subject) ? subject : `Re: ${subject}`,
                          body: parentMessage.trim(),
                        });
                        setParentMessage('');
                      })}>Send</Button>
                    </div>
                  </div>
                )}
                {parentInbox.slice(0, 6).map((m, idx) => (
                  <div key={String(m.id ?? idx)} className="rounded border p-2.5">
                    <p className="font-medium">{textOf(m, 'subject', 'title')}</p>
                    <p className="text-xs text-slate-600">{textOf(m, 'body', 'message')}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {surveys.length > 0 ? (
            <Card>
              <CardHeader><CardTitle>Open Parent Surveys</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {surveys.map((sv, idx) => (
                  <div key={String(sv.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <span>{textOf(sv, 'title')}</span>
                    <span className="flex gap-1" role="group" aria-label={`Rate ${textOf(sv, 'title')} from 1 to 5`}>
                      {[1, 2, 3, 4, 5].map((rating) => (
                        <Button key={rating} size="sm" variant="outline" disabled={busy} onClick={() => void run(`Thank you. You rated this ${rating} out of 5.`, () => eduApi.submitSurveyResponse(Number(sv.institution_id), Number(sv.id), { rating, respondentRole: 'PARENT' }))}>{rating}</Button>
                      ))}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}

      {!loading && role === 'student' ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Student Profile" value={myProfile ? personName(myProfile) : 'Not linked yet'} helper={myProfile ? `${textOf(myProfile, 'section_name')} · ${textOf(myProfile, 'institution_name')}` : 'Ask your school to link your account.'} />
            <StatCard label="Notices" value={notifications.length} />
            <StatCard label="Open Surveys" value={surveys.length} />
          </div>
          <Card>
            <CardHeader><CardTitle>School Notifications & Updates</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {notifications.length === 0 ? <p className="text-slate-500">No education notifications right now.</p> : notifications.map((n, idx) => (
                <div key={String(n.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                  <div>
                    <p className="font-medium">{textOf(n, 'title', 'subject')}</p>
                    <p className="text-xs text-slate-600">{textOf(n, 'message', 'body')}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>{textOf(n, 'status', 'category')}</Badge>
                    {Number(n.id) > 0 && !n.read_at ? (
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Notification marked read.', () => eduApi.markEducationNotificationRead(Number(n.id)))}>Mark Read</Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
