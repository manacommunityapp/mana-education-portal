import { useCallback, useEffect, useState } from 'react';
import { createPortalModulesApi, type PortalRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';
import { eduApi, textOf } from './lib/edu';
import { job, loadJobs, outstandingAmount } from './lib/eduForms';
import { useSchoolPeople } from './lib/useSchoolPeople';
import { LoadProblem } from './components/fields';
import { DisciplinePanel, PtmSlotsCard } from './components/welfare';

const ext = createPortalModulesApi(api);
type CampusTab = 'finance' | 'discipline' | 'ptm-complaints' | 'transport';

export default function EducationCampusOpsPage({ institutionId, canManage = true }: { institutionId: number | null; canManage?: boolean }) {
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

  const [problem, setProblem] = useState('');
  const people = useSchoolPeople(institutionId, canManage);

  const loadAll = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    try {
      setProblem(await loadJobs([
        job('fee dues', ext.listEducationFinanceDues(institutionId), setDues, []),
        job('the fee summary', eduApi.getFinanceSummary(institutionId), setFeeSummary, {}),
        job('discipline incidents', ext.listEducationDisciplineIncidents(institutionId), setIncidents, []),
        job('meeting slots', ext.listEducationPtmSlots(institutionId), setPtmSlots, []),
        job('complaints', ext.listEducationComplaints(institutionId), setComplaints, []),
        job('school buses', ext.listSchoolBuses(), setBuses, []),
        job('bus routes', ext.listSchoolBusRoutes(), setRoutes, []),
      ]));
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
        title="Campus Fees, Discipline, PTM & School Transport"
        description="Manage student fee dues & billing runs, behavioral incidents, parent-teacher meeting slots, campus complaints, and school bus fleet."
      />

      {notice && <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</NotificationBanner>}
      <LoadProblem text={[problem, people.problem].filter(Boolean).join(' ')} />

      <div className="grid gap-4 md:grid-cols-4">
        <StatCard label="Pending Fee Dues" value={dues.length} helper={`Collected: INR ${textOf((feeSummary.fees ?? {}) as PortalRecord, 'collected')}`} />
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
                <div><p className="font-semibold">{textOf(d, 'customer_name', 'invoice_code')}</p><p className="text-xs text-slate-500">Due: {textOf(d, 'due_date')}</p></div>
                <Badge>INR {outstandingAmount(d)}</Badge>
              </CardContent></Card>
            ))}
          </div>
        </div>
      )}

      {!loading && tab === 'discipline' && (
        <DisciplinePanel institutionId={institutionId} incidents={incidents} students={people.students} canManage={canManage} busy={busy} run={runAction} />
      )}

      {!loading && tab === 'ptm-complaints' && (
        <div className="grid gap-4 md:grid-cols-2">
          <PtmSlotsCard institutionId={institutionId} slots={ptmSlots} members={people.members} canManage={canManage} busy={busy} run={runAction} />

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
