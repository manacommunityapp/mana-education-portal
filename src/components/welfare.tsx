import { useState, type FormEvent } from 'react';
import type { EduRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@manacommunityapp/ui-kit';
import { eduApi, textOf } from '../lib/edu';
import { localDate } from '../lib/dates';
import { personName } from '../lib/eduForms';
import { Field, Pick, selectClass, staffLabel, staffRows, studentLabel } from './fields';

type Run = (message: string, fn: () => Promise<unknown>) => Promise<unknown>;

export function DisciplinePanel({ institutionId, incidents, students, canManage, busy, run }: {
  institutionId: number;
  incidents: EduRecord[];
  students: EduRecord[];
  canManage: boolean;
  busy: boolean;
  run: Run;
}) {
  const [studentId, setStudentId] = useState(0);
  const [severity, setSeverity] = useState('MINOR');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await run('Incident recorded.', async () => {
      await eduApi.createDisciplineIncident(institutionId, { studentId, severity, title: title.trim(), description: description.trim() });
      setTitle('');
      setDescription('');
    });
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Log Discipline Incident</CardTitle></CardHeader>
        <CardContent>
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => void save(e)}>
            <Pick label="Student" rows={students} value={studentId} onChange={setStudentId} name={studentLabel} />
            <Field label="Severity">
              <select className={selectClass} value={severity} onChange={(e) => setSeverity(e.target.value)}>
                <option value="MINOR">Minor</option>
                <option value="MAJOR">Major</option>
                {canManage ? <option value="CRITICAL">Critical</option> : null}
              </select>
            </Field>
            <Field label="Title"><Input required value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
            <Field label="What happened"><Input required value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
            <div className="sm:col-span-2"><Button type="submit" size="sm" disabled={busy || !studentId}>Record Incident</Button></div>
          </form>
        </CardContent>
      </Card>
      {incidents.map((item, idx) => (
        <Card key={String(item.id ?? idx)}><CardContent className="flex items-center justify-between gap-3 p-4 text-sm">
          <div>
            <p className="font-medium">{textOf(item, 'title', 'description')}</p>
            <p className="text-xs text-slate-500">{personName(item, `Student #${textOf(item, 'student_id')}`)} · {textOf(item, 'incident_date')}</p>
          </div>
          <Badge variant="warning">{textOf(item, 'severity', 'status')}</Badge>
        </CardContent></Card>
      ))}
    </div>
  );
}

export function PtmSlotsCard({ institutionId, slots, members, canManage, busy, run }: {
  institutionId: number;
  slots: EduRecord[];
  members: EduRecord[];
  canManage: boolean;
  busy: boolean;
  run: Run;
}) {
  const [teacherId, setTeacherId] = useState(0);
  const [slotDate, setSlotDate] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await run('Meeting slot published.', async () => {
      if (endsAt <= startsAt) throw new Error('The end time must be after the start time.');
      // Teachers publish their own slots, so the server takes the teacher from the sign-in.
      await eduApi.createPtmSlot(institutionId, { slotDate, startsAt, endsAt, ...(canManage ? { teacherUserId: teacherId } : {}) });
      setStartsAt('');
      setEndsAt('');
    });
  }

  return (
    <Card>
      <CardHeader><CardTitle>Parent-Teacher Meeting Slots</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => void save(e)}>
          {canManage ? <Pick label="Teacher" rows={staffRows(members)} value={teacherId} onChange={setTeacherId} name={staffLabel} /> : null}
          <Field label="Date"><Input required type="date" min={localDate()} value={slotDate} onChange={(e) => setSlotDate(e.target.value)} /></Field>
          <Field label="Starts"><Input required type="time" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} /></Field>
          <Field label="Ends"><Input required type="time" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} /></Field>
          <div className="sm:col-span-2"><Button type="submit" size="sm" disabled={busy || (canManage && !teacherId)}>Publish</Button></div>
        </form>
        {slots.map((slot, idx) => (
          <div key={String(slot.id ?? idx)} className="flex items-center justify-between gap-3 rounded border p-2.5 text-sm">
            <span>{textOf(slot, 'slot_date')} · {textOf(slot, 'starts_at').slice(0, 5)}–{textOf(slot, 'ends_at').slice(0, 5)} · {textOf(slot, 'teacher_name', 'teacher_email')}</span>
            <Badge>{textOf(slot, 'status')}</Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
