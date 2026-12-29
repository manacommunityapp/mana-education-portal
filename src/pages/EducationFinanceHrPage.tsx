import { useCallback, useEffect, useState } from 'react';
import type { EduRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { eduApi, errorText, textOf } from '../lib/edu';
import { currentYearId, job, loadJobs, outstandingAmount, personName } from '../lib/eduForms';
import { useSchoolSetup } from '../lib/useSchoolSetup';
import { useSchoolPeople } from '../lib/useSchoolPeople';
import { Field, LoadProblem, Pick, selectClass, studentLabel } from '../components/fields';
import { FeeStructureCard } from '../components/FeeStructureCard';
import { localMonth } from '../lib/dates';

type Mode = 'finance' | 'hr';
type SubTab = 'structures' | 'dues' | 'expenses' | 'scholarships' | 'leaves' | 'payroll' | 'hr-bridge';

export default function EducationFinanceHrPage({ institutionId, mode, canManage = true }: { institutionId: number | null; mode: Mode; canManage?: boolean }) {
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
  const [expenseReference, setExpenseReference] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('OPERATIONS');
  const [awardKind, setAwardKind] = useState<'amount' | 'percentage'>('amount');
  const [awardValue, setAwardValue] = useState('');
  const [awardDeadline, setAwardDeadline] = useState('');
  const [invoiceStudentId, setInvoiceStudentId] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paymentReference, setPaymentReference] = useState('');
  const [chosenYearId, setChosenYearId] = useState(0);
  const [problem, setProblem] = useState('');
  const setup = useSchoolSetup(mode === 'finance' ? institutionId : null);
  const people = useSchoolPeople(institutionId, canManage && mode === 'hr');
  const yearId = chosenYearId || currentYearId(setup.years);
  const activeStructures = structures.filter((row) => row.status === 'ACTIVE');
  const [chosenStructureId, setChosenStructureId] = useState(0);
  const structureId = chosenStructureId || Number(activeStructures[0]?.id ?? 0);

  const load = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    try {
      setProblem(await loadJobs(mode === 'finance'
        ? [
            job('the finance summary', eduApi.getFinanceSummary(institutionId), setSummary, {}),
            job('fee structures', eduApi.listFeeStructures(institutionId), setStructures, []),
            job('fee dues', eduApi.listFeeDues(institutionId), setDues, []),
            job('expenses', eduApi.listExpenses(institutionId), setExpenses, []),
            job('scholarships', eduApi.listScholarshipPrograms(institutionId), setScholarships, []),
          ]
        : [
            job('leave requests', eduApi.listLeaves(institutionId), setLeaves, []),
            job('payroll runs', eduApi.listPayrollRuns(institutionId), setPayrollRuns, []),
            job('the HR link', eduApi.getHrBridgeStatus(institutionId), setHrStatus, {}),
            job('the HR directory', eduApi.listHrDirectory(institutionId), setHrDirectory, []),
            job('vacancies', eduApi.listHrVacancies(institutionId), setHrVacancies, []),
          ]));
    } finally {
      setLoading(false);
    }
  }, [institutionId, mode]);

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
      <LoadProblem text={[setup.problem, people.problem, problem].filter(Boolean).join(' ')} />

      {mode === 'finance' ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Collected" value={`INR ${textOf((summary.fees ?? {}) as EduRecord, 'collected')}`} />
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
          </div>
          <Card>
            <CardHeader><CardTitle>Invoice a student</CardTitle></CardHeader>
            <CardContent className="grid items-end gap-3 sm:grid-cols-3">
              <Pick label="Student" rows={people.students} value={invoiceStudentId} onChange={setInvoiceStudentId} name={studentLabel} />
              <Pick label="Fee structure" rows={activeStructures} value={structureId} onChange={setChosenStructureId} />
              <Button size="sm" disabled={busy || !invoiceStudentId || !structureId} onClick={() => void run('Student invoice created.', async () => {
                await eduApi.createStudentInvoice(institutionId, invoiceStudentId, { structureId });
                setInvoiceStudentId(0);
              })}>Create Invoice</Button>
              {activeStructures.length === 0 ? <p className="text-sm text-slate-500 sm:col-span-3">Invoices take their amount from an active fee structure. Set one up under Fee Structures first.</p> : null}
            </CardContent>
          </Card>
          {dues.length > 0 ? (
            <div className="grid gap-3 rounded-lg border bg-white p-3 sm:grid-cols-2">
              <Field label="Payment received by">
                <select className={selectClass} value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">Bank transfer</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </Field>
              <Field label="Receipt or transaction reference"><Input value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} /></Field>
            </div>
          ) : null}
          {dues.length === 0 ? <EmptyState title="No pending dues" description="Generated student fee invoices appear here." /> : (
            <div className="grid gap-3 md:grid-cols-2">
              {dues.map((d, idx) => (
                <Card key={String(d.id ?? idx)}><CardContent className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                  <div>
                    <p className="font-semibold">{textOf(d, 'customer_name', 'invoice_code')}</p>
                    <p className="text-xs text-slate-500">Due: {textOf(d, 'due_date')} · Status: {textOf(d, 'status')}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>INR {outstandingAmount(d)}</Badge>
                    {Number(d.id) > 0 && String(d.status ?? '').toUpperCase() !== 'PAID' ? (
                      <Button size="sm" variant="outline" disabled={busy || !paymentReference.trim()} onClick={() => void run(`Payment of INR ${outstandingAmount(d)} recorded.`, async () => {
                        await eduApi.recordInvoicePayment(institutionId, Number(d.id), { amount: outstandingAmount(d), method: paymentMethod, reference: paymentReference.trim() });
                        setPaymentReference('');
                      })}>Record Payment</Button>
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
            <CardContent className="grid items-end gap-3 sm:grid-cols-3">
              <Pick label="Academic year" rows={setup.years} value={yearId} onChange={setChosenYearId} />
              <Input placeholder="Structure name (e.g. Annual Tuition 2026-27)" value={structureName} onChange={(e) => setStructureName(e.target.value)} className="max-w-md" />
              <Button size="sm" disabled={busy || !structureName.trim() || !yearId} onClick={() => void run('Fee structure created. Add its fees and due dates next.', async () => {
                await eduApi.createFeeStructure(institutionId, { name: structureName.trim(), academicYearId: yearId });
                setStructureName('');
              })}>Create Structure</Button>
            </CardContent>
          </Card>
          {structures.map((s) => (
            <FeeStructureCard key={String(s.id)} institutionId={institutionId} structure={s} busy={busy} run={run} />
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
              <select aria-label="Category" className={`${selectClass} max-w-44`} value={expenseCategory} onChange={(e) => setExpenseCategory(e.target.value)}>
                <option value="OPERATIONS">Operations</option>
                <option value="MAINTENANCE">Maintenance</option>
                <option value="SUPPLIES">Supplies</option>
                <option value="UTILITIES">Utilities</option>
                <option value="TRANSPORT">Transport</option>
                <option value="EVENTS">Events</option>
                <option value="OTHER">Other</option>
              </select>
              <Input placeholder="Bill or voucher number" value={expenseReference} onChange={(e) => setExpenseReference(e.target.value)} className="max-w-xs" />
              <Button size="sm" disabled={busy || !expenseTitle.trim() || !expenseReference.trim() || !(Number(expenseAmount) > 0)} onClick={() => void run('Expense recorded.', async () => {
                await eduApi.createExpense(institutionId, { description: expenseTitle.trim(), amount: Number(expenseAmount), category: expenseCategory, reference: expenseReference.trim() });
                setExpenseReference('');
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
            <CardContent className="grid items-end gap-3 sm:grid-cols-3">
              <Pick label="Academic year" rows={setup.years} value={yearId} onChange={setChosenYearId} />
              <Field label="Apply before"><Input type="date" value={awardDeadline} onChange={(e) => setAwardDeadline(e.target.value)} /></Field>
              <Field label="Award">
                <span className="flex gap-2">
                  <select aria-label="Award type" className={selectClass} value={awardKind} onChange={(e) => setAwardKind(e.target.value === 'percentage' ? 'percentage' : 'amount')}>
                    <option value="amount">INR</option>
                    <option value="percentage">% of fees</option>
                  </select>
                  <Input type="number" min={1} max={awardKind === 'percentage' ? 100 : undefined} value={awardValue} onChange={(e) => setAwardValue(e.target.value)} />
                </span>
              </Field>
              <Input placeholder="Program name (e.g. Merit Excellence Grant)" value={scholarshipName} onChange={(e) => setScholarshipName(e.target.value)} className="max-w-md" />
              <Button size="sm" disabled={busy || !scholarshipName.trim() || !yearId || !awardDeadline || !(Number(awardValue) > 0)} onClick={() => void run('Scholarship program published.', async () => {
                await eduApi.createScholarshipProgram(institutionId, { name: scholarshipName.trim(), academicYearId: yearId, applicationDeadline: awardDeadline, [awardKind]: Number(awardValue) });
                setAwardValue('');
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
                      <p className="font-semibold">{personName(people.members.find((m) => Number(m.user_id) === Number(lv.user_id)), `Staff #${textOf(lv, 'user_id')}`)} — {textOf(lv, 'leave_type', 'leaveType')}</p>
                      <p className="text-xs text-slate-500">{textOf(lv, 'starts_on', 'from_date')} to {textOf(lv, 'ends_on', 'to_date')} · {textOf(lv, 'reason')}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge>{textOf(lv, 'status')}</Badge>
                      {lvId > 0 && String(lv.status ?? '').toUpperCase() === 'PENDING' ? (
                        <>
                          <Button size="sm" disabled={busy} onClick={() => void run('Leave approved.', () => eduApi.reviewLeave(institutionId, lvId, { status: 'APPROVED' }))}>Approve</Button>
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Leave rejected.', () => eduApi.reviewLeave(institutionId, lvId, { status: 'REJECTED' }))}>Reject</Button>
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
              <Button size="sm" disabled={busy || !payrollPeriod} onClick={() => void run('Payroll run created.', () => eduApi.createPayrollRun(institutionId, { periodMonth: `${payrollPeriod}-01` }))}>Run Payroll</Button>
            </CardContent>
          </Card>
          {payrollRuns.some((pr) => pr.status === 'APPROVED') ? (
            <div className="grid gap-3 rounded-lg border bg-white p-3 sm:grid-cols-2">
              <Field label="Salaries paid by">
                <select className={selectClass} value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  <option value="BANK_TRANSFER">Bank transfer</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CASH">Cash</option>
                </select>
              </Field>
              <Field label="Payment reference"><Input value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} /></Field>
            </div>
          ) : null}
          {payrollRuns.map((pr, idx) => (
            <Card key={String(pr.id ?? idx)}><CardContent className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
              <span>{textOf(pr, 'period_month').slice(0, 7)} · Total: INR {textOf(pr, 'total_amount')}</span>
              <div className="flex items-center gap-2">
                <Badge>{textOf(pr, 'status')}</Badge>
                {Number(pr.id) > 0 && String(pr.status ?? '').toUpperCase() === 'DRAFT' ? (
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Payroll run approved.', () => eduApi.payrollRunAction(institutionId, Number(pr.id), 'approve'))}>Approve</Button>
                ) : null}
                {Number(pr.id) > 0 && String(pr.status ?? '').toUpperCase() === 'APPROVED' ? (
                  <Button size="sm" disabled={busy || !paymentReference.trim()} onClick={() => void run('Payroll run marked paid.', () => eduApi.payrollRunAction(institutionId, Number(pr.id), 'pay', { paymentMethod, paymentReference: paymentReference.trim() }))}>Mark Paid</Button>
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
