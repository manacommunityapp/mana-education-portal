import type { ReactNode } from 'react';
import type { EduRecord } from '@manacommunityapp/api-sdk';
import { NotificationBanner } from '@manacommunityapp/ui-kit';
import { textOf } from '../lib/edu';
import { personName } from '../lib/eduForms';

export const selectClass = 'w-full min-h-10 rounded-lg border border-[var(--border)] bg-[var(--input-background)] px-3 py-2 text-sm text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)] transition-colors duration-150';

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5 text-sm">
      <span className="font-medium text-[var(--foreground)]">{label}</span>
      {children}
    </label>
  );
}

/** A list of records to choose from. 0 means nothing is chosen. */
export function Pick({ label, rows, value, onChange, name, empty = 'Choose' }: {
  label: string;
  rows: EduRecord[];
  value: number;
  onChange(id: number): void;
  name?(row: EduRecord): string;
  empty?: string;
}) {
  return (
    <Field label={label}>
      <select className={selectClass} value={value} onChange={(e) => onChange(Number(e.target.value))}>
        <option value={0}>{rows.length === 0 ? 'None available' : empty}</option>
        {rows.map((row) => <option key={String(row.id)} value={Number(row.id)}>{name ? name(row) : textOf(row, 'name', 'title', 'code')}</option>)}
      </select>
    </Field>
  );
}

export function studentLabel(row: EduRecord): string {
  return `${personName(row, `Student #${String(row.id)}`)} (${textOf(row, 'admission_number', 'id')})`;
}

/** Staff are identified by their account, so the list is turned into rows that carry the account number as their id. */
export function staffRows(members: EduRecord[]): EduRecord[] {
  return members.map((member) => ({ ...member, id: member.user_id }));
}

export function staffLabel(row: EduRecord): string {
  return `${personName(row, textOf(row, 'email'))} (${textOf(row, 'primary_role')})`;
}

export function LoadProblem({ text }: { text: string }) {
  return text ? <NotificationBanner variant="warning">{text}</NotificationBanner> : null;
}
