import { useCallback, useEffect, useState } from 'react';
import { createPortalModulesApi, type PortalRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

const ext = createPortalModulesApi(api);
type CampusTab = 'finance' | 'discipline' | 'ptm-complaints' | 'transport';

function textOf(row: PortalRecord, ...keys: string[]): string {
  for (const key of keys) {
    const v = row[key];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v);
  }
  return '-';
}

export default function EducationCampusOpsPage({ institutionId }: { institutionId: number | null }) {
  const [tab, setTab] = useState<CampusTab>('finance');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

  const [dues, setDues] = useState<PortalRecord[]>([]);
  const [feeSummary, setFeeSummary] = useState<PortalRecord>({});
  const [incidents, setIncidents] = useState<PortalRecord[]>([]);
  const [ptmSlots, setPtmSlots] = useState<PortalRecord[]>([]);
  const [complaints, setComplaints] = useState<PortalRecord[]>([]);
  const [buses, setBuses] = useState<PortalRecord[]>([]);
  const [routes, setRoutes] = useState<PortalRecord[]>([]);

  const [incidentNote, setIncidentNote] = useState('');
  const [ptmDate, setPtmDate] = useState('');

  const loadAll = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    try {
      const res = await Promise.allSettled([
        ext.listEducationFinanceDues(institutionId),
        ext.getEducationFinanceSummary(institutionId),
        ext.listEducationDisciplineIncidents(institutionId),
        ext.listEducationPtmSlots(institutionId),
        ext.listEducationComplaints(institutionId),
        ext.listSchoolBuses(),
        ext.listSchoolBusRoutes(),
      ]);
      if (res[0].status === 'fulfilled') setDues(res[0].value);
      if (res[1].status === 'fulfilled') setFeeSummary(res[1].value);
      if (res[2].status === 'fulfilled') setIncidents(res[2].value);
      if (res[3].status === 'fulfilled') setPtmSlots(res[3].value);
      if (res[4].status === 'fulfilled') setComplaints(res[4].value);
      if (res[5].status === 'fulfilled') setBuses(res[5].value);
      if (res[6].status === 'fulfilled') setRoutes(res[6].value);
    } finally {
      setLoading(false);
    }
  }, [institutionId]);

  useEffect(() => { void loadAll(); }, [loadAll]);

  async function runAction(msg: string, fn: () => Promise<unknown>) {
    setBusy(true);
    setNotice(null);
    try {
      await fn();
      setNotice({ variant: 'success', text: msg });
      await loadAll();
    } catch (err) {
      setNotice({ variant: 'error', text: err instanceof Error ? err.message : 'Request failed' });
    } finally {
      setBusy(false);
    }
  }

  if (!institutionId) {
    return <EmptyState title="Select an institution first" description="Choose a school or college under Institutions first." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Campus Fees, Discipline, PTM & School Transport (#${institutionId})`}
        description="Manage student fee dues & billing runs, behavioral incidents, parent-teacher meeting slots, campus complaints, and school bus fleet."
      />

      {notice && <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</NotificationBanner>}

      <div className="grid gap-4 md:grid-cols-4">
        <StatCard label="Pending Fee Dues" value={dues.length} helper={`Collected: INR ${textOf(feeSummary, 'totalCollected', 'paidAmount')}`} />
        <StatCard label="Discipline Reports" value={incidents.length} />
        <StatCard label="PTM Slots" value={ptmSlots.length} helper={`Complaints: ${complaints.length}`} />
        <StatCard label="School Buses" value={buses.length} helper={`Routes: ${routes.length}`} />
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['finance', 'Fees & Billing Dues'],
            ['discipline', 'Discipline Incidents'],
            ['ptm-complaints', 'PTM & Complaints'],
            ['transport', 'School Buses & Routes'],
          ] as Array<[CampusTab, string]>
        ).map(([id, label]) => (
          <Button key={id} variant={tab === id ? 'primary' : 'outline'} size="sm" onClick={() => setTab(id)}>{label}</Button>
        ))}
      </div>

      {loading ? <div className="grid min-h-40 place-items-center"><Spinner label="Loading campus administration" /></div> : null}

      {!loading && tab === 'finance' && (
        <div className="space-y-4">
          <Button disabled={busy} onClick={() => void runAction('Generated monthly campus dues.', () => ext.generateEducationCampusDues(institutionId, {}))}>
            Generate Campus Fee Dues
          </Button>
          <div className="grid gap-3 md:grid-cols-2">
            {dues.length === 0 ? <EmptyState title="No fee dues" description="Generated student fee invoices appear here." /> : dues.map((d, idx) => (
              <Card key={String(d.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
                <div><p className="font-semibold">{textOf(d, 'studentName', 'feeTitle')}</p><p className="text-xs text-slate-500">Due: {textOf(d, 'dueDate')}</p></div>
                <Badge>INR {textOf(d, 'amount', 'dueAmount')}</Badge>
              </CardContent></Card>
            ))}
          </div>
        </div>
      )}

      {!loading && tab === 'discipline' && (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Log Student Discipline Incident</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input placeholder="Incident summary" value={incidentNote} onChange={(e) => setIncidentNote(e.target.value)} className="max-w-md" />
              <Button disabled={busy || !incidentNote.trim()} onClick={() => void runAction('Incident recorded.', async () => {
                await ext.createEducationDisciplineIncident(institutionId, { description: incidentNote.trim(), severity: 'LOW' });
                setIncidentNote('');
              })}>Record Incident</Button>
            </CardContent>
          </Card>
          <div className="grid gap-3 md:grid-cols-2">
            {incidents.map((inc, idx) => (
              <Card key={String(inc.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
                <span>{textOf(inc, 'description', 'title')}</span>
                <Badge variant="warning">{textOf(inc, 'severity', 'status')}</Badge>
              </CardContent></Card>
            ))}
          </div>
        </div>
      )}

      {!loading && tab === 'ptm-complaints' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Parent-Teacher Meeting Slots</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input placeholder="Slot label (e.g. Sat 10:00 AM)" value={ptmDate} onChange={(e) => setPtmDate(e.target.value)} />
                <Button disabled={busy || !ptmDate.trim()} onClick={() => void runAction('PTM slot created.', async () => {
                  await ext.createEducationPtmSlot(institutionId, { slotTime: ptmDate.trim() });
                  setPtmDate('');
                })}>Publish Slot</Button>
              </div>
              {ptmSlots.map((slot, idx) => (
                <div key={String(slot.id ?? idx)} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                  <span>{textOf(slot, 'slotTime', 'date')}</span>
                  <Badge>{textOf(slot, 'status')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Parent & Student Complaints</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {complaints.length === 0 ? <EmptyState title="No campus complaints" description="Submitted parent tickets appear here." /> : complaints.map((c, idx) => (
                <div key={String(c.id ?? idx)} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                  <span>{textOf(c, 'subject', 'title')}</span>
                  <Badge>{textOf(c, 'status')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && tab === 'transport' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Fleet Buses</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {buses.map((b, idx) => (
                <div key={String(b.id ?? idx)} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                  <span>{textOf(b, 'busNumber', 'registrationNumber')}</span>
                  <Badge variant="success">{textOf(b, 'status')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Active Bus Routes</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {routes.map((r, idx) => (
                <div key={String(r.id ?? idx)} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                  <span>{textOf(r, 'routeName', 'name')}</span>
                  <Badge>{textOf(r, 'stopCount', 'status')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
