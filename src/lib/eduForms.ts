/** Pure helpers behind the school forms, kept free of React and the network so they can be tested on their own. */

type Row = Record<string, unknown>;

/** Says what a page could not load and why, so a refused request does not look like an empty list. */
export function loadProblems(results: readonly PromiseSettledResult<unknown>[], labels: readonly string[]): string {
  const byReason = new Map<string, string[]>();
  results.forEach((result, index) => {
    if (result.status !== 'rejected') return;
    const reason = loadReason(result.reason);
    byReason.set(reason, [...(byReason.get(reason) ?? []), labels[index] || 'some details']);
  });
  return [...byReason].map(([reason, names]) => `Could not load ${[...new Set(names)].join(', ')}: ${reason}`).join(' ');
}

function loadReason(cause: unknown): string {
  const message = (cause instanceof Error ? cause.message : '').trim();
  if (/^No endpoint found/i.test(message)) return 'this feature is not switched on here.';
  if (!message) return 'the request failed. Please try again.';
  return /[.!?]$/.test(message) ? message : `${message}.`;
}

export function personName(row: Row | null | undefined, fallback = 'Unnamed'): string {
  const whole = String(row?.full_name ?? row?.fullName ?? '').trim();
  if (whole) return whole;
  const parts = [row?.given_name ?? row?.givenName, row?.family_name ?? row?.familyName];
  return parts.map((part) => String(part ?? '').trim()).filter(Boolean).join(' ') || fallback;
}

/** The school to open: the one chosen earlier in this tab when the person still belongs to it, otherwise their first. */
export function pickInstitution(ids: readonly number[], remembered: number | null): number | null {
  if (remembered !== null && ids.includes(remembered)) return remembered;
  return ids[0] ?? null;
}

/** The year in use, or the most recent one when none is active. */
export function currentYearId(years: readonly Row[]): number {
  return Number((years.find((year) => year.status === 'ACTIVE') ?? years[0])?.id ?? 0);
}

/** What the server needs to place something in a section: the section fixes its branch and academic year. */
export function sectionScope(section: Row | undefined): { sectionId: number; branchId: number; academicYearId: number } | null {
  const scope = {
    sectionId: Number(section?.id ?? 0),
    branchId: Number(section?.branch_id ?? 0),
    academicYearId: Number(section?.academic_year_id ?? 0),
  };
  return scope.sectionId && scope.branchId && scope.academicYearId ? scope : null;
}

/** The section and course a page opens on: a teacher's own assignment where there is one, otherwise the first in the school. */
export function startingClass(sections: Row[], courses: Row[], allocations: Row[], teacherId: number | null): { sectionId: number; courseId: number } {
  const own = teacherId ? allocations.find((row) => Number(row.teacher_user_id) === teacherId && row.active !== false) : undefined;
  return {
    sectionId: Number(own?.section_id ?? sections[0]?.id ?? 0),
    courseId: Number(own?.course_id ?? courses[0]?.id ?? 0),
  };
}

/** "A, B, C" becomes { 1: 'A', 2: 'B', 3: 'C' }. A blank answer is left out, and the ones after it keep their number. */
export function numberedAnswers(text: string): Record<string, string> {
  const answers: Record<string, string> = {};
  text.split(',').forEach((answer, index) => {
    const value = answer.trim().toUpperCase();
    if (value) answers[String(index + 1)] = value;
  });
  return answers;
}

/** Turns the value of a date-and-time field, which is in the person's own time zone, into the exact moment. */
export function localMoment(value: string): string {
  const moment = new Date(value);
  if (!value || Number.isNaN(moment.getTime())) throw new Error('Enter a valid date and time.');
  return moment.toISOString();
}

/** Checks pasted import rows and fills in the campus, so a mistake is named before anything is sent. */
export function importRows(text: string, branchId: number): Row[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('The rows are not valid JSON.');
  }
  if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('Paste a list with at least one student.');
  return parsed.map((item, index) => {
    const row = (item && typeof item === 'object' ? item : {}) as Row;
    for (const key of ['givenName', 'admissionNumber']) {
      if (!String(row[key] ?? '').trim()) throw new Error(`Row ${index + 1} has no ${key}.`);
    }
    return { ...row, branchId: row.branchId ?? branchId };
  });
}

/** Still to be paid on a fee invoice. */
export function outstandingAmount(invoice: Row): number {
  const left = Number(invoice.net_amount ?? 0) - Number(invoice.paid_amount ?? 0);
  return Math.max(0, Math.round(left * 100) / 100);
}

export type LoadJob = { label: string; done: Promise<void> };

/** One thing a page loads. When it fails, what was shown before is cleared, so old records are not taken for current ones. */
export function job<T>(label: string, request: Promise<T>, show: (value: T) => void, whenFailed: NoInfer<T>): LoadJob {
  return {
    label,
    done: request.then(show, (cause: unknown) => {
      show(whenFailed);
      throw cause;
    }),
  };
}

/** Waits for everything a page loads and says what is missing, or '' when nothing is. */
export async function loadJobs(jobs: readonly LoadJob[]): Promise<string> {
  const results = await Promise.allSettled(jobs.map((item) => item.done));
  return loadProblems(results, jobs.map((item) => item.label));
}

/** Equal parts that add up to exactly 100 %, due every few months. A due day that a month does not have becomes its last day. */
export function installmentPlan(parts: number, firstDue: string, monthsApart: number): Array<{ name: string; dueDate: string; percentage: number }> {
  const [year, month, day] = firstDue.split('-').map(Number);
  const share = Math.floor(10_000 / parts);
  return Array.from({ length: parts }, (_, index) => {
    const monthIndex = month - 1 + index * monthsApart;
    const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    const due = new Date(Date.UTC(year, monthIndex, Math.min(day, lastDay)));
    return {
      name: parts === 1 ? 'Full payment' : `Installment ${index + 1}`,
      dueDate: due.toISOString().slice(0, 10),
      percentage: (index === parts - 1 ? 10_000 - share * (parts - 1) : share) / 100,
    };
  });
}
