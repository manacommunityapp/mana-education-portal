import { useCallback, useEffect, useState } from 'react';
import type { EduRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { eduApi, errorText, textOf } from '../lib/edu';
import { loadProblems, personName } from '../lib/eduForms';
import { useSchoolSetup } from '../lib/useSchoolSetup';
import { LoadProblem, Pick, staffLabel, staffRows } from '../components/fields';
import { localDate } from '../lib/dates';

type Tab = 'students' | 'corrections' | 'staff' | 'devices';

export default function EducationAttendancePage({ institutionId, canManage = true }: { institutionId: number | null; canManage?: boolean }) {
  const [tab, setTab] = useState<Tab>('students');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

  const [students, setStudents] = useState<EduRecord[]>([]);
  const [corrections, setCorrections] = useState<EduRecord[]>([]);
  const [staffAttendance, setStaffAttendance] = useState<EduRecord[]>([]);

  const [members, setMembers] = useState<EduRecord[]>([]);
  const [problem, setProblem] = useState('');
  const [attendanceDate, setAttendanceDate] = useState(localDate());
  const [rejectNote, setRejectNote] = useState('');
  const [chosenBranchId, setChosenBranchId] = useState(0);
  const [deviceSecret, setDeviceSecret] = useState('');
  const setup = useSchoolSetup(institutionId);
  const branchId = chosenBranchId || Number(setup.branches[0]?.id ?? 0);
  const [staffUserId, setStaffUserId] = useState(0);
  const [staffStatus, setStaffStatus] = useState('PRESENT');
  const [deviceCode, setDeviceCode] = useState('');
  const [deviceType, setDeviceType] = useState('BIOMETRIC');

  const load = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    try {
      const results = await Promise.allSettled([
        eduApi.listResource(institutionId, 'students'),
        eduApi.listAttendanceCorrections(institutionId),
        eduApi.listStaffAttendance(institutionId),
        canManage ? eduApi.listAccessMembers(institutionId) : Promise.resolve([]),
      ]);
      const [s, c, st, mb] = results;
      setProblem(loadProblems(results, ['students', 'correction requests', 'staff attendance', 'staff']));
      if (mb.status === 'fulfilled') setMembers(mb.value);
      if (s.status === 'fulfilled') setStudents(s.value);
      if (c.status === 'fulfilled') setCorrections(c.value);
      if (st.status === 'fulfilled') setStaffAttendance(st.value);
    } finally {
      setLoading(false);
    }
  }, [institutionId, canManage]);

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

  if (!institutionId) {
    return <EmptyState title="Select an institution first" description="Choose a school or college under Institutions to manage attendance." />;
  }

  const today = localDate();
  const staff = staffRows(members);
  const staffName = (id: unknown) => {
    const row = staff.find((member) => Number(member.id) === Number(id));
    return row ? staffLabel(row) : `Staff #${String(id)}`;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Attendance, Corrections & Biometric Devices"
        description="Mark daily student & staff attendance, review correction approvals, and register RFID or biometric terminals."
        actions={<Button size="sm" variant="outline" onClick={() => void Promise.all([load(), setup.reload()])} disabled={loading}>Refresh</Button>}
      />
      {notice ? <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</NotificationBanner> : null}
      <LoadProblem text={[setup.problem, problem].filter(Boolean).join(' ')} />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Students on Roster" value={students.length} helper={`Date: ${attendanceDate}`} />
        <StatCard label="Pending Corrections" value={corrections.filter((c) => String(c.status ?? '').toUpperCase() === 'PENDING').length} />
        <StatCard label="Staff Check-ins" value={staffAttendance.length} />
      </div>

      <div className="flex flex-wrap gap-2">
        {([
          ['students', 'Student Attendance'],
          ['corrections', 'Correction Approvals'],
          ['staff', 'Staff Attendance'],
          ['devices', 'Biometric & RFID Devices'],
        ] as Array<[Tab, string]>).filter(([id]) => canManage || id !== 'devices').map(([id, label]) => (
          <Button key={id} size="sm" variant={tab === id ? 'primary' : 'outline'} onClick={() => setTab(id)}>{label}</Button>
        ))}
      </div>

      {loading ? <div className="grid min-h-36 place-items-center"><Spinner label="Loading attendance records" /></div> : null}

      {!loading && tab === 'students' ? (
        students.length === 0 ? <EmptyState title="No students enrolled" description="Enroll students first to mark attendance." /> : (
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium">
              Date
              <Input type="date" max={today} value={attendanceDate} onChange={(e) => setAttendanceDate(e.target.value || today)} className="max-w-44" />
            </label>
            {students.map((st, idx) => {
              const sid = Number(st.id ?? 0);
              return (
                <Card key={String(st.id ?? idx)}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                    <div>
                      <p className="font-semibold">{personName(st, `Student #${sid}`)}</p>
                      <p className="text-xs text-slate-500">Admission: {textOf(st, 'admission_number')}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" disabled={busy || !sid} onClick={() => void run(`${personName(st, `Student #${sid}`)} marked present for ${attendanceDate}.`, () => eduApi.markStudentAttendance(institutionId, sid, { attendanceDate, status: 'PRESENT' }))}>Present</Button>
                      <Button size="sm" variant="outline" disabled={busy || !sid} onClick={() => void run(`${personName(st, `Student #${sid}`)} marked absent for ${attendanceDate}.`, () => eduApi.markStudentAttendance(institutionId, sid, { attendanceDate, status: 'ABSENT' }))}>Absent</Button>
                      <Button size="sm" variant="outline" disabled={busy || !sid} onClick={() => void run(`${personName(st, `Student #${sid}`)} marked late for ${attendanceDate}.`, () => eduApi.markStudentAttendance(institutionId, sid, { attendanceDate, status: 'LATE' }))}>Late</Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )
      ) : null}

      {!loading && tab === 'corrections' ? (
        corrections.length === 0 ? <EmptyState title="No correction requests" description="Teacher attendance correction requests appear here for approval." /> : (
          <div className="space-y-2">
            <Input placeholder="Reason for rejecting (needed to reject)" value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} className="max-w-md" />
            {corrections.map((req, idx) => {
              const reqId = Number(req.id ?? 0);
              return (
                <Card key={String(req.id ?? idx)}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                    <div>
                      <p className="font-semibold">{personName(students.find((st) => Number(st.id) === Number(req.student_id)), `Student #${textOf(req, 'student_id')}`)} — {textOf(req, 'requested_status', 'requestedStatus')}</p>
                      <p className="text-xs text-slate-500">Reason: {textOf(req, 'reason')}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge>{textOf(req, 'status')}</Badge>
                      {reqId > 0 && String(req.status ?? '').toUpperCase() === 'PENDING' ? (
                        <>
                          <Button size="sm" disabled={busy} onClick={() => void run('Correction approved.', () => eduApi.decideAttendanceCorrection(institutionId, reqId, { decision: 'APPROVED' }))}>Approve</Button>
                          <Button size="sm" variant="outline" disabled={busy || !rejectNote.trim()} onClick={() => void run('Correction rejected.', async () => {
                            await eduApi.decideAttendanceCorrection(institutionId, reqId, { decision: 'REJECTED', note: rejectNote.trim() });
                            setRejectNote('');
                          })}>Reject</Button>
                        </>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )
      ) : null}

      {!loading && tab === 'staff' ? (
        <div className="space-y-4">
          {canManage ? <Card>
            <CardHeader><CardTitle>Record Staff Attendance for {today}</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap items-end gap-3">
              <Pick label="Staff member" rows={staff} value={staffUserId} onChange={setStaffUserId} name={staffLabel} />
              <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={staffStatus} onChange={(e) => setStaffStatus(e.target.value)}>
                <option value="PRESENT">Present</option>
                <option value="ABSENT">Absent</option>
                <option value="LATE">Late</option>
                <option value="HALF_DAY">Half Day</option>
                <option value="ON_LEAVE">On Leave</option>
              </select>
              <Button size="sm" disabled={busy || !staffUserId} onClick={() => void run('Staff attendance recorded.', async () => {
                await eduApi.markStaffAttendance(institutionId, { userId: staffUserId, attendanceDate: today, status: staffStatus });
                setStaffUserId(0);
              })}>Mark Staff Attendance</Button>
            </CardContent>
          </Card> : null}
          <div className="space-y-2">
            {staffAttendance.map((row, idx) => (
              <Card key={String(row.id ?? idx)}>
                <CardContent className="flex items-center justify-between p-4 text-sm">
                  <span>{members.length > 0 ? staffName(row.user_id) : textOf(row, 'staff_email')} · {textOf(row, 'attendance_date', 'attendanceDate')}</span>
                  <Badge>{textOf(row, 'status')}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : null}

      {!loading && tab === 'devices' && canManage ? (
        <Card>
          <CardHeader><CardTitle>Register Biometric or RFID Terminal</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-slate-600">Devices push live attendance events to <code>/api/education/institutions/{institutionId}/campus/device-events</code> with <code>X-Education-Device</code> and <code>X-Education-Secret</code> headers.</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input placeholder="Device code (e.g. GATE-BIO-01)" value={deviceCode} onChange={(e) => setDeviceCode(e.target.value)} />
              <Pick label="Campus" rows={setup.branches} value={branchId} onChange={setChosenBranchId} />
              <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={deviceType} onChange={(e) => setDeviceType(e.target.value)}>
                <option value="BIOMETRIC">Biometric Terminal</option>
                <option value="RFID">RFID Reader</option>
              </select>
            </div>
            <Button size="sm" disabled={busy || !deviceCode.trim() || !branchId} onClick={() => void run('Attendance device registered.', async () => {
              const device = await eduApi.registerDevice(institutionId, { deviceCode: deviceCode.trim(), branchId, integrationType: deviceType });
              setDeviceSecret(String(device.deviceSecret ?? ''));
              setDeviceCode('');
            })}>Register Device</Button>
            {deviceSecret ? (
              <NotificationBanner variant="warning" title="Copy this device secret now" onDismiss={() => setDeviceSecret('')}>
                It is shown only once, and the device needs it to send attendance. <code className="break-all">{deviceSecret}</code>
              </NotificationBanner>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
