import { useCallback, useEffect, useState } from 'react';
import type { EduRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { eduApi, errorText, textOf } from '../lib/edu';
import { localDate } from '../lib/dates';

type Tab = 'students' | 'corrections' | 'staff' | 'devices';

export default function EducationAttendancePage({ institutionId }: { institutionId: number | null }) {
  const [tab, setTab] = useState<Tab>('students');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

  const [students, setStudents] = useState<EduRecord[]>([]);
  const [corrections, setCorrections] = useState<EduRecord[]>([]);
  const [staffAttendance, setStaffAttendance] = useState<EduRecord[]>([]);

  const [staffUserId, setStaffUserId] = useState('');
  const [staffStatus, setStaffStatus] = useState('PRESENT');
  const [deviceCode, setDeviceCode] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [deviceType, setDeviceType] = useState('BIOMETRIC');

  const load = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    try {
      const [s, c, st] = await Promise.allSettled([
        eduApi.listResource(institutionId, 'students'),
        eduApi.listAttendanceCorrections(institutionId),
        eduApi.listStaffAttendance(institutionId),
      ]);
      if (s.status === 'fulfilled') setStudents(s.value);
      if (c.status === 'fulfilled') setCorrections(c.value);
      if (st.status === 'fulfilled') setStaffAttendance(st.value);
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

  if (!institutionId) {
    return <EmptyState title="Select an institution first" description="Choose a school or college under Institutions to manage attendance." />;
  }

  const today = localDate();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Attendance, Corrections & Biometric Devices"
        description="Mark daily student & staff attendance, review correction approvals, and register RFID/biometric terminals."
        actions={<Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>}
      />
      {notice ? <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</NotificationBanner> : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Students on Roster" value={students.length} helper={`Date: ${today}`} />
        <StatCard label="Pending Corrections" value={corrections.filter((c) => String(c.status ?? '').toUpperCase() === 'PENDING').length} />
        <StatCard label="Staff Check-ins" value={staffAttendance.length} />
      </div>

      <div className="flex flex-wrap gap-2">
        {([
          ['students', 'Student Attendance'],
          ['corrections', 'Correction Approvals'],
          ['staff', 'Staff Attendance'],
          ['devices', 'Biometric & QR Devices'],
        ] as Array<[Tab, string]>).map(([id, label]) => (
          <Button key={id} size="sm" variant={tab === id ? 'primary' : 'outline'} onClick={() => setTab(id)}>{label}</Button>
        ))}
      </div>

      {loading ? <div className="grid min-h-36 place-items-center"><Spinner label="Loading attendance records" /></div> : null}

      {!loading && tab === 'students' ? (
        students.length === 0 ? <EmptyState title="No students enrolled" description="Enroll students first to mark attendance." /> : (
          <div className="space-y-2">
            {students.map((st, idx) => {
              const sid = Number(st.id ?? 0);
              return (
                <Card key={String(st.id ?? idx)}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                    <div>
                      <p className="font-semibold">{textOf(st, 'fullName', 'full_name', 'given_name', 'givenName')}</p>
                      <p className="text-xs text-slate-500">Admission: {textOf(st, 'admissionNumber', 'admission_number')}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" disabled={busy || !sid} onClick={() => void run('Marked PRESENT.', () => eduApi.markStudentAttendance(institutionId, sid, { attendanceDate: today, status: 'PRESENT' }))}>Present</Button>
                      <Button size="sm" variant="outline" disabled={busy || !sid} onClick={() => void run('Marked ABSENT.', () => eduApi.markStudentAttendance(institutionId, sid, { attendanceDate: today, status: 'ABSENT' }))}>Absent</Button>
                      <Button size="sm" variant="outline" disabled={busy || !sid} onClick={() => void run('Marked LATE.', () => eduApi.markStudentAttendance(institutionId, sid, { attendanceDate: today, status: 'LATE' }))}>Late</Button>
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
            {corrections.map((req, idx) => {
              const reqId = Number(req.id ?? 0);
              return (
                <Card key={String(req.id ?? idx)}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                    <div>
                      <p className="font-semibold">Student #{textOf(req, 'student_id', 'studentId')} — {textOf(req, 'requested_status', 'requestedStatus')}</p>
                      <p className="text-xs text-slate-500">Reason: {textOf(req, 'reason')}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge>{textOf(req, 'status')}</Badge>
                      {reqId > 0 && String(req.status ?? '').toUpperCase() === 'PENDING' ? (
                        <>
                          <Button size="sm" disabled={busy} onClick={() => void run('Correction approved.', () => eduApi.decideAttendanceCorrection(institutionId, reqId, { decision: 'APPROVED' }))}>Approve</Button>
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Correction rejected.', () => eduApi.decideAttendanceCorrection(institutionId, reqId, { decision: 'REJECTED' }))}>Reject</Button>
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
          <Card>
            <CardHeader><CardTitle>Record Staff Attendance</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input placeholder="Staff user ID" value={staffUserId} onChange={(e) => setStaffUserId(e.target.value)} className="max-w-xs" />
              <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={staffStatus} onChange={(e) => setStaffStatus(e.target.value)}>
                <option value="PRESENT">Present</option>
                <option value="ABSENT">Absent</option>
                <option value="HALF_DAY">Half Day</option>
                <option value="ON_LEAVE">On Leave</option>
              </select>
              <Button size="sm" disabled={busy || !staffUserId.trim()} onClick={() => void run('Staff attendance recorded.', async () => {
                await eduApi.markStaffAttendance(institutionId, { staffUserId: Number(staffUserId), attendanceDate: today, status: staffStatus });
                setStaffUserId('');
              })}>Mark Staff Attendance</Button>
            </CardContent>
          </Card>
          <div className="space-y-2">
            {staffAttendance.map((row, idx) => (
              <Card key={String(row.id ?? idx)}>
                <CardContent className="flex items-center justify-between p-4 text-sm">
                  <span>Staff #{textOf(row, 'staff_user_id', 'user_id')} · {textOf(row, 'attendance_date', 'attendanceDate')}</span>
                  <Badge>{textOf(row, 'status')}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : null}

      {!loading && tab === 'devices' ? (
        <Card>
          <CardHeader><CardTitle>Register Biometric / RFID / QR Terminal</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-slate-600">Devices push live attendance events to <code>/api/education/institutions/{institutionId}/campus/device-events</code> with <code>X-Education-Device</code> and <code>X-Education-Secret</code> headers.</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input placeholder="Device code (e.g. GATE-BIO-01)" value={deviceCode} onChange={(e) => setDeviceCode(e.target.value)} />
              <Input placeholder="Location / label" value={deviceName} onChange={(e) => setDeviceName(e.target.value)} />
              <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={deviceType} onChange={(e) => setDeviceType(e.target.value)}>
                <option value="BIOMETRIC">Biometric Terminal</option>
                <option value="RFID">RFID Reader</option>
                <option value="QR_KIOSK">QR Check-in Kiosk</option>
              </select>
            </div>
            <Button size="sm" disabled={busy || !deviceCode.trim()} onClick={() => void run('Attendance device registered.', async () => {
              await eduApi.registerDevice(institutionId, { deviceCode: deviceCode.trim(), name: deviceName.trim() || deviceCode.trim(), deviceType });
              setDeviceCode('');
              setDeviceName('');
            })}>Register Device</Button>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
