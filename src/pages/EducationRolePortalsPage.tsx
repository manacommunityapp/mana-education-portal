import { useCallback, useEffect, useState } from 'react';
import type { EduRecord, StoredUser } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { eduApi, errorText, textOf } from '../lib/edu';

type PortalRole = 'teacher' | 'parent' | 'student';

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

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (role === 'teacher' && institutionId) {
        const uid = Number(user.userId ?? 0);
        const [tt, al, dy, pt] = await Promise.allSettled([
          uid > 0 ? eduApi.listTeacherTimetable(institutionId, uid) : Promise.resolve([]),
          eduApi.listResource(institutionId, 'teacher-allocations'),
          eduApi.listDiaryEntries(institutionId),
          eduApi.listPtmSlots(institutionId),
        ]);
        if (tt.status === 'fulfilled') setTeacherTimetable(tt.value);
        if (al.status === 'fulfilled') setTeacherAllocations(al.value);
        if (dy.status === 'fulfilled') setDiary(dy.value);
        if (pt.status === 'fulfilled') setPtmSlots(pt.value);
      } else if (role === 'parent') {
        const [pd, ch, inbox, notif, sv] = await Promise.allSettled([
          eduApi.getParentDashboard(),
          eduApi.getParentChildren(),
          eduApi.getParentInbox(),
          eduApi.listEducationNotifications(20),
          institutionId ? eduApi.listSurveys(institutionId, 'PARENTS') : Promise.resolve([]),
        ]);
        if (pd.status === 'fulfilled') setParentDashboard(pd.value);
        if (ch.status === 'fulfilled') setChildren(ch.value);
        if (inbox.status === 'fulfilled') setParentInbox(inbox.value);
        if (notif.status === 'fulfilled') setNotifications(notif.value);
        if (sv.status === 'fulfilled') setSurveys(sv.value);
      } else if (role === 'student') {
        const [sd, notif, sv] = await Promise.allSettled([
          eduApi.getStudentDashboard(),
          eduApi.listEducationNotifications(20),
          institutionId ? eduApi.listSurveys(institutionId, 'STUDENTS') : Promise.resolve([]),
        ]);
        if (sd.status === 'fulfilled') setStudentDashboard(sd.value);
        if (notif.status === 'fulfilled') setNotifications(notif.value);
        if (sv.status === 'fulfilled') setSurveys(sv.value);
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
      await fn();
      setNotice({ variant: 'success', text: message });
      await load();
    } catch (cause) {
      setNotice({ variant: 'error', text: errorText(cause) });
    } finally {
      setBusy(false);
    }
  }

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
              <CardContent className="grid gap-3 sm:grid-cols-3">
                <Input placeholder="Diary title (e.g. Math Chapter 4 Homework)" value={diaryTitle} onChange={(e) => setDiaryTitle(e.target.value)} />
                <Input placeholder="Notes for parents & students" value={diaryNotes} onChange={(e) => setDiaryNotes(e.target.value)} />
                <Button size="sm" disabled={busy || !diaryTitle.trim() || !diaryNotes.trim()} onClick={() => void run('Digital diary posted.', async () => {
                  const firstSection = Number(teacherAllocations[0]?.section_id ?? 1);
                  const firstBranch = Number(teacherAllocations[0]?.branch_id ?? 1);
                  await eduApi.createDiaryEntry(institutionId, { sectionId: firstSection, branchId: firstBranch, title: diaryTitle.trim(), notes: diaryNotes.trim(), entryType: 'HOMEWORK_NOTE' });
                  setDiaryTitle('');
                  setDiaryNotes('');
                })}>Publish Diary</Button>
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
            <StatCard label="Unread Notices" value={textOf(parentDashboard, 'unreadCount', 'unreadNotifications')} />
            <StatCard label="Parent Inbox" value={parentInbox.length} />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>My Children</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {children.length === 0 ? <p className="text-slate-500">No children linked to your guardian account yet.</p> : children.map((c, idx) => (
                  <div key={String(c.id ?? c.student_id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <div>
                      <p className="font-semibold">{textOf(c, 'full_name', 'fullName', 'given_name')}</p>
                      <p className="text-xs text-slate-500">Admission: {textOf(c, 'admission_number', 'admissionNumber')} · {textOf(c, 'institution_name')}</p>
                    </div>
                    <Badge variant="success">{textOf(c, 'status')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Teacher Communication Inbox</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex gap-2">
                  <Input placeholder="Message your child's school / teacher" value={parentMessage} onChange={(e) => setParentMessage(e.target.value)} />
                  <Button size="sm" disabled={busy || !parentMessage.trim()} onClick={() => void run('Message sent to school.', async () => {
                    await eduApi.sendParentMessage({ body: parentMessage.trim(), subject: 'Parent Message' });
                    setParentMessage('');
                  })}>Send</Button>
                </div>
                {parentInbox.slice(0, 6).map((m, idx) => (
                  <div key={String(m.id ?? idx)} className="rounded border p-2.5">
                    <p className="font-medium">{textOf(m, 'subject', 'title')}</p>
                    <p className="text-xs text-slate-600">{textOf(m, 'body', 'message')}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {surveys.length > 0 && institutionId ? (
            <Card>
              <CardHeader><CardTitle>Open Parent Surveys</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {surveys.map((sv, idx) => (
                  <div key={String(sv.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <span>{textOf(sv, 'title')}</span>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Survey rating submitted (5/5).', () => eduApi.submitSurveyResponse(institutionId, Number(sv.id), { rating: 5, respondentRole: 'PARENT', comments: 'Submitted from Parent Portal' }))}>Rate 5★</Button>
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
            <StatCard label="Student Profile" value={textOf(studentDashboard, 'studentName', 'fullName', 'status')} />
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
