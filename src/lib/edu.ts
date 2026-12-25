import { createEducationApi, type EduRecord } from '@manacommunityapp/api-sdk';
import { api } from './api';

export const eduApi = createEducationApi(api);

export function textOf(row: EduRecord | null | undefined, ...keys: string[]): string {
  if (!row) return '—';
  for (const key of keys) {
    const val = row[key];
    if (val !== undefined && val !== null && String(val).trim() !== '') return String(val);
  }
  return '—';
}

export function numOf(row: EduRecord | null | undefined, ...keys: string[]): number {
  if (!row) return 0;
  for (const key of keys) {
    const val = row[key];
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string' && val.trim() !== '' && Number.isFinite(Number(val))) return Number(val);
  }
  return 0;
}

export function errorText(cause: unknown, fallback = 'Request failed. Please try again.'): string {
  return cause instanceof Error ? cause.message : fallback;
}
