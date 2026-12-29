import { useCallback, useEffect, useState } from 'react';
import type { EduRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, Input } from '@manacommunityapp/ui-kit';
import { addFeeLine, eduApi, listFeeLines, listInstallments, setInstallments, textOf } from '../lib/edu';
import { installmentPlan, job, loadJobs } from '../lib/eduForms';
import { Field, LoadProblem, selectClass } from './fields';

/** A fee structure can only be used once it has fees and due dates, so a draft shows the steps to get there. */
export function FeeStructureCard({ institutionId, structure, busy, run }: {
  institutionId: number;
  structure: EduRecord;
  busy: boolean;
  run(message: string, fn: () => Promise<unknown>): Promise<unknown>;
}) {
  const id = Number(structure.id);
  const draft = structure.status === 'DRAFT';
  const [lines, setLines] = useState<EduRecord[]>([]);
  const [plan, setPlan] = useState<EduRecord[]>([]);
  const [problem, setProblem] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [parts, setParts] = useState(1);
  const [firstDue, setFirstDue] = useState('');
  const [monthsApart, setMonthsApart] = useState(3);

  const load = useCallback(async () => {
    setProblem(await loadJobs([
      job('fees', listFeeLines(institutionId, id), setLines, []),
      job('due dates', listInstallments(institutionId, id), setPlan, []),
    ]));
  }, [institutionId, id]);

  useEffect(() => { void load(); }, [load]);

  return (
    <Card>
      <CardContent className="space-y-3 p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium">{textOf(structure, 'name')} · INR {lines.reduce((sum, line) => sum + Number(line.amount ?? 0), 0)}</span>
          <div className="flex items-center gap-2">
            <Badge variant={structure.status === 'ACTIVE' ? 'success' : 'default'}>{textOf(structure, 'status')}</Badge>
            {draft ? (
              <Button size="sm" variant="outline" disabled={busy || lines.length === 0 || plan.length === 0} onClick={() => void run('Fee structure activated.', () => eduApi.activateFeeStructure(institutionId, id))}>Activate</Button>
            ) : null}
          </div>
        </div>
        <LoadProblem text={problem} />
        {lines.length > 0 ? <p className="text-slate-600">Fees: {lines.map((line) => `${textOf(line, 'description')} INR ${textOf(line, 'amount')}`).join(', ')}</p> : null}
        {plan.length > 0 ? <p className="text-slate-600">Due: {plan.map((part) => `${textOf(part, 'percentage')}% on ${textOf(part, 'due_date')}`).join(', ')}</p> : null}
        {draft ? (
          <>
            <div className="grid items-end gap-3 sm:grid-cols-4">
              <Field label="Fee code"><Input placeholder="e.g. TUITION" value={code} onChange={(e) => setCode(e.target.value)} /></Field>
              <Field label="Description"><Input value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
              <Field label="Amount (INR)"><Input type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
              <Button size="sm" disabled={busy || !code.trim() || !description.trim() || !(Number(amount) > 0)} onClick={() => void run('Fee added.', async () => {
                await addFeeLine(institutionId, id, { feeCode: code.trim(), description: description.trim(), amount: Number(amount) });
                setCode('');
                setDescription('');
                setAmount('');
              })}>Add fee</Button>
            </div>
            <div className="grid items-end gap-3 sm:grid-cols-4">
              <Field label="Paid in">
                <select className={selectClass} value={parts} onChange={(e) => setParts(Number(e.target.value))}>
                  <option value={1}>One payment</option>
                  {[2, 3, 4, 6, 12].map((count) => <option key={count} value={count}>{count} installments</option>)}
                </select>
              </Field>
              <Field label="First due date"><Input type="date" value={firstDue} onChange={(e) => setFirstDue(e.target.value)} /></Field>
              <Field label="Months between"><Input type="number" min={1} max={12} disabled={parts === 1} value={monthsApart} onChange={(e) => setMonthsApart(Math.max(1, Number(e.target.value) || 1))} /></Field>
              <Button size="sm" variant="outline" disabled={busy || !firstDue} onClick={() => void run('Due dates saved.', () => setInstallments(institutionId, id, installmentPlan(parts, firstDue, monthsApart)))}>Save due dates</Button>
            </div>
            <p className="text-xs text-slate-500">Activating this replaces the active fee structure of the same academic year.</p>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
