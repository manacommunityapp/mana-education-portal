import { useCallback, useEffect, useState } from 'react';
import type { EduRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { eduApi, errorText, textOf } from '../lib/edu';
import { localMonth } from '../lib/dates';

type Mode = 'finance' | 'hr';
type SubTab = 'structures' | 'dues' | 'expenses' | 'scholarships' | 'leaves' | 'payroll' | 'hr-bridge';

export default function EducationFinanceHrPage({ institutionId, mode }: { institutionId: number | null; mode: Mode }) {
  const [tab, setTab] = useState<SubTab>(mode === 'finance' ? 'dues' : 'leaves');
  useEffect(() => { setTab(mode === 'finance' ? 'dues' : 'leaves'); }, [mode]);

  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

  const [summary, setSummary] = useState<EduRecord>({});
  const [structures, setStructures] = useState<EduRecord[]>([]);
  const [dues, setDues] = useState<EduRecord[]>([]);
  const [expenses, setExpenses] = useState<EduRecord[]>([]);
  const [scholarships, setScholarships] = useState<EduRecord[]>([]);
  const [leaves, setLeaves] = useState<EduRecord[]>([]);
  const [payrollRuns, setPayrollRuns] = useState<EduRecord[]>([]);
  const [hrStatus, setHrStatus] = useState<EduRecord>({});
  const [hrDirectory, setHrDirectory] = useState<EduRecord[]>([]);
  const [hrVacancies, setHrVacancies] = useState<EduRecord[]>([]);

  const [structureName, setStructureName] = useState('');
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [scholarshipName, setScholarshipName] = useState('');
  const [payrollPeriod, setPayrollPeriod] = useState(() => localMonth());
  const [invoiceStudentId, setInvoiceStudentId] = useState('');
  const [invoiceAmount, setInvoiceAmount] = useState('');

  const load = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    try {
      const res = await Promise.allSettled([
        eduApi.getFinanceSummary(institutionId),
        eduApi.listFeeStructures(institutionId),
        eduApi.listFeeDues(institutionId),
        eduApi.listExpenses(institutionId),
        eduApi.listScholarshipPrograms(institutionId),
        eduApi.listLeaves(institutionId),
        eduApi.listPayrollRuns(institutionId),
        eduApi.getHrBridgeStatus(institutionId),
        eduApi.listHrDirectory(institutionId),
        eduApi.listHrVacancies(institutionId),
      ]);
      if (res[0].status === 'fulfilled') setSummary(res[0].value);
      if (res[1].status === 'fulfilled') setStructures(res[1].value);
      if (res[2].status === 'fulfilled') setDues(res[2].value);
      if (res[3].status === 'fulfilled') setExpenses(res[3].value);
      if (res[4].status === 'fulfilled') setScholarships(res[4].value);
      if (res[5].status === 'fulfilled') setLeaves(res[5].value);
      if (res[6].status === 'fulfilled') setPayrollRuns(res[6].value);
      if (res[7].status === 'fulfilled') setHrStatus(res[7].value);
      if (res[8].status === 'fulfilled') setHrDirectory(res[8].value);
      if (res[9].status === 'fulfilled') setHrVacancies(res[9].value);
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
    return <EmptyState title="Select an institution first" description="Choose a school or college under Institutions first." />;
  }

  const tabs: Array<[SubTab, string]> = mode === 'finance'
    ? [['dues', 'Invoices & Dues'], ['structures', 'Fee Structures'], ['expenses', 'Expenses & Ledger'], ['scholarships', 'Scholarships & Awards']]
    : [['leaves', 'Staff Leaves & Approvals'], ['payroll', 'Payroll Runs'], ['hr-bridge', 'HR Bridge & Vacancies']];

  return (
    <div className="space-y-5">
      <PageHeader
        title={mode === 'finance' ? 'Fees, Billing, Scholarships & Ledger' : 'Human Resources, Leaves & Payroll'}
        description={mode === 'finance'
          ? 'Configure fee plans, generate dues, collect payments, manage scholarships, and track campus expenses.'
          : 'Review staff leave requests, run monthly payroll, and sync with Mana Workforce HRM.'}
        actions={<Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>}
      />
      {notice ? <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</NotificationBanner> : null}

      {mode === 'finance' ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Collected" value={`INR ${textOf(summary, 'totalCollected', 'paidAmount', 'collected')}`} />
          <StatCard label="Pending Dues" value={dues.length} />
          <StatCard label="Fee Structures" value={structures.length} />
          <StatCard label="Scholarships" value={scholarships.length} helper={`Expenses: ${expenses.length}`} />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Leave Requests" value={leaves.length} />
          <StatCard label="Payroll Runs" value={payrollRuns.length} />
          <StatCard label="HR Directory" value={hrDirectory.length} helper={`Bridge: ${textOf(hrStatus, 'linked', 'status')}`} />
          <StatCard label="Open Vacancies" value={hrVacancies.length} />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {tabs.map(([id, label]) => (
          <Button key={id} size="sm" variant={tab === id ? 'primary' : 'outline'} onClick={() => setTab(id)}>{label}</Button>
        ))}
      </div>

      {loading ? <div className="grid min-h-36 place-items-center"><Spinner label="Loading records" /></div> : null}

      {!loading && tab === 'dues' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={busy} onClick={() => void run('Generated campus dues.', () => eduApi.generateCampusDues(institutionId, {}))}>Generate Campus Fee Dues</Button>
            <Input placeholder="Student ID" value={invoiceStudentId} onChange={(e) => setInvoiceStudentId(e.target.value)} className="max-w-28" />
            <Input type="number" placeholder="Amount (INR)" value={invoiceAmount} onChange={(e) => setInvoiceAmount(e.target.value)} className="max-w-36" />
            <Button size="sm" variant="outline" disabled={busy || !invoiceStudentId.trim() || !invoiceAmount} onClick={() => void run('Student invoice created.', async () => {
              await eduApi.createStudentInvoice(institutionId, Number(invoiceStudentId), { amount: Number(invoiceAmount), description: 'Tuition Fee' });
              setInvoiceStudentId(''); setInvoiceAmount('');
            })}>Create Invoice</Button>
          </div>
          {dues.length === 0 ? <EmptyState title="No pending dues" description="Generated student fee invoices appear here." /> : (
            <div className="grid gap-3 md:grid-cols-2">
              {dues.map((d, idx) => (
                <Card key={String(d.id ?? idx)}><CardContent className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                  <div>
                    <p className="font-semibold">{textOf(d, 'studentName', 'student_name', 'feeTitle')}</p>
                    <p className="text-xs text-slate-500">Due: {textOf(d, 'dueDate', 'due_date')} · Status: {textOf(d, 'status')}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>INR {textOf(d, 'amount', 'dueAmount', 'balance_amount')}</Badge>
                    {Number(d.id) > 0 && String(d.status ?? '').toUpperCase() !== 'PAID' ? (
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Payment recorded.', () => eduApi.recordInvoicePayment(institutionId, Number(d.id), { amount: Number(d.balance_amount ?? d.dueAmount ?? d.amount ?? 0), method: 'MANUAL' }))}>Record Payment</Button>
                    ) : null}
                  </div>
                </CardContent></Card>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {!loading && tab === 'structures' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Create Fee Structure</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input placeholder="Structure name (e.g. Annual Tuition 2026-27)" value={structureName} onChange={(e) => setStructureName(e.target.value)} className="max-w-md" />
              <Button size="sm" disabled={busy || !structureName.trim()} onClick={() => void run('Fee structure created.', async () => {
                await eduApi.createFeeStructure(institutionId, { name: structureName.trim() });
                setStructureName('');
              })}>Create Structure</Button>
            </CardContent>
          </Card>
          {structures.map((s, idx) => (
            <Card key={String(s.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <span className="font-medium">{textOf(s, 'name')}</span>
              <div className="flex items-center gap-2">
                <Badge>{textOf(s, 'status')}</Badge>
                {Number(s.id) > 0 ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Fee structure activated.', () => eduApi.activateFeeStructure(institutionId, Number(s.id)))}>Activate</Button> : null}
              </div>
            </CardContent></Card>
          ))}
        </div>
      ) : null}

      {!loading && tab === 'expenses' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Record Campus Expense</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input placeholder="Expense description" value={expenseTitle} onChange={(e) => setExpenseTitle(e.target.value)} />
              <Input type="number" placeholder="Amount (INR)" value={expenseAmount} onChange={(e) => setExpenseAmount(e.target.value)} className="max-w-xs" />
              <Button size="sm" disabled={busy || !expenseTitle.trim() || !expenseAmount} onClick={() => void run('Expense recorded.', async () => {
                await eduApi.createExpense(institutionId, { description: expenseTitle.trim(), amount: Number(expenseAmount), category: 'OPERATIONS' });
                setExpenseTitle('');
                setExpenseAmount('');
              })}>Add Expense</Button>
            </CardContent>
          </Card>
          {expenses.map((e, idx) => (
            <Card key={String(e.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <span>{textOf(e, 'description', 'title', 'category')}</span>
              <Badge>INR {textOf(e, 'amount')}</Badge>
            </CardContent></Card>
          ))}
        </div>
      ) : null}

      {!loading && tab === 'scholarships' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Create Scholarship Program</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input placeholder="Program name (e.g. Merit Excellence Grant)" value={scholarshipName} onChange={(e) => setScholarshipName(e.target.value)} className="max-w-md" />
              <Button size="sm" disabled={busy || !scholarshipName.trim()} onClick={() => void run('Scholarship program published.', async () => {
                await eduApi.createScholarshipProgram(institutionId, { name: scholarshipName.trim() });
                setScholarshipName('');
              })}>Publish Program</Button>
            </CardContent>
          </Card>
          {scholarships.map((sc, idx) => (
            <Card key={String(sc.id ?? idx)}><CardContent className="flex items-center justify-between p-4 text-sm">
              <span className="font-medium">{textOf(sc, 'name', 'title')}</span>
              <Badge>{textOf(sc, 'status')}</Badge>
            </CardContent></Card>
          ))}
        </div>
      ) : null}

      {!loading && tab === 'leaves' ? (
        leaves.length === 0 ? <EmptyState title="No leave requests" description="Submitted teacher and staff leave requests appear here." /> : (
          <div className="space-y-2">
            {leaves.map((lv, idx) => {
              const lvId = Number(lv.id ?? 0);
              return (
                <Card key={String(lv.id ?? idx)}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                    <div>
                      <p className="font-semibold">Staff #{textOf(lv, 'staff_user_id', 'user_id')} — {textOf(lv, 'leave_type', 'leaveType')}</p>
                      <p className="text-xs text-slate-500">{textOf(lv, 'starts_on', 'from_date')} to {textOf(lv, 'ends_on', 'to_date')} · {textOf(lv, 'reason')}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge>{textOf(lv, 'status')}</Badge>
                      {lvId > 0 && String(lv.status ?? '').toUpperCase() === 'PENDING' ? (
                        <>
                          <Button size="sm" disabled={busy} onClick={() => void run('Leave approved.', () => eduApi.reviewLeave(institutionId, lvId, { decision: 'APPROVED' }))}>Approve</Button>
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Leave rejected.', () => eduApi.reviewLeave(institutionId, lvId, { decision: 'REJECTED' }))}>Reject</Button>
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

      {!loading && tab === 'payroll' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Create Monthly Payroll Run</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Input type="month" value={payrollPeriod} onChange={(e) => setPayrollPeriod(e.target.value)} className="max-w-xs" />
              <Button size="sm" disabled={busy || !payrollPeriod} onClick={() => void run('Payroll run created.', () => eduApi.createPayrollRun(institutionId, { periodLabel: payrollPeriod }))}>Run Payroll</Button>
            </CardContent>
          </Card>
          {payrollRuns.map((pr, idx) => (
            <Card key={String(pr.id ?? idx)}><CardContent className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
              <span>{textOf(pr, 'period_label', 'periodLabel', 'payroll_month')} · Total: INR {textOf(pr, 'total_net', 'totalAmount')}</span>
              <div className="flex items-center gap-2">
                <Badge>{textOf(pr, 'status')}</Badge>
                {Number(pr.id) > 0 && String(pr.status ?? '').toUpperCase() === 'DRAFT' ? (
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Payroll run approved.', () => eduApi.payrollRunAction(institutionId, Number(pr.id), 'approve'))}>Approve</Button>
                ) : null}
                {Number(pr.id) > 0 && String(pr.status ?? '').toUpperCase() === 'APPROVED' ? (
                  <Button size="sm" disabled={busy} onClick={() => void run('Payroll run marked paid.', () => eduApi.payrollRunAction(institutionId, Number(pr.id), 'pay'))}>Mark Paid</Button>
                ) : null}
              </div>
            </CardContent></Card>
          ))}
        </div>
      ) : null}

      {!loading && tab === 'hr-bridge' ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Synced Staff Directory ({hrDirectory.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {hrDirectory.length === 0 ? <p className="text-slate-500">Link this institution to Mana Workforce HRM to sync staff profiles.</p> : hrDirectory.map((m, idx) => (
                <div key={String(m.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                  <span>{textOf(m, 'full_name', 'name')}</span>
                  <Badge>{textOf(m, 'role', 'designation')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Public Job Vacancies ({hrVacancies.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {hrVacancies.length === 0 ? <p className="text-slate-500">No open staff vacancies published.</p> : hrVacancies.map((v, idx) => (
                <div key={String(v.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                  <span>{textOf(v, 'title', 'role_title')}</span>
                  <Badge>{textOf(v, 'status')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
