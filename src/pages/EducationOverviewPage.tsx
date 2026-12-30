import { useEffect, useMemo, useState } from 'react';
import type { EduRecord, EducationModuleState, StoredUser } from '@manacommunityapp/api-sdk';
import {
  ArrowRightIcon,
  BuildingIcon,
  LockIcon,
  PersonAddIcon,
  StatusPill,
  type SemanticTone,
} from '../components/EduIcons';
import { eduApi, textOf } from '../lib/edu';
import { outstandingAmount, personName } from '../lib/eduForms';
import { canAccessEducationItem, isEducationModuleEnabled } from '../lib/eduHelpers';

interface OverviewProps {
  user: StoredUser;
  institutions: readonly EduRecord[];
  selectedInstitutionId: number | null;
  onSelectInstitution: (id: number) => void;
  moduleState: EducationModuleState | null;
  canManageInstitutions: boolean;
  canAdminAcademy: boolean;
  onNavigate: (href: string) => void;
}

interface ActionCardItem {
  id: string;
  title: string;
  moduleLabel: string;
  badgeText: string;
  badgeTone: SemanticTone;
  description: string;
  secondaryLabel: string;
  secondaryHref: string;
  primaryLabel: string;
  primaryHref: string;
}

interface WorkspaceTile {
  id: string;
  title: string;
  description: string;
  href: string;
  lockedReason?: string;
}

interface ActivityRow {
  id: string;
  reference: string;
  module: string;
  summary: string;
  statusLabel: string;
  statusTone: SemanticTone;
  updatedLabel: string;
}

function formatRoleTitle(rawRole?: string | null): string {
  if (!rawRole) return 'Member';
  const cleaned = rawRole
    .split(',')[0]
    .trim()
    .replace(/^ROLE_/i, '')
    .replaceAll('_', ' ')
    .toLowerCase();
  if (!cleaned) return 'Member';
  return cleaned.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function shortDate(value: unknown): string {
  const str = String(value ?? '').trim();
  if (!str) return 'Recent';
  return str.slice(0, 10);
}

export default function EducationOverviewPage({
  user,
  institutions,
  selectedInstitutionId,
  onSelectInstitution,
  moduleState,
  canManageInstitutions,
  canAdminAcademy,
  onNavigate,
}: OverviewProps) {
  const [students, setStudents] = useState<EduRecord[]>([]);
  const [branches, setBranches] = useState<EduRecord[]>([]);
  const [years, setYears] = useState<EduRecord[]>([]);
  const [enquiries, setEnquiries] = useState<EduRecord[]>([]);
  const [corrections, setCorrections] = useState<EduRecord[]>([]);
  const [feeDues, setFeeDues] = useState<EduRecord[]>([]);
  const [payrollRuns, setPayrollRuns] = useState<EduRecord[]>([]);
  const [loadingSignals, setLoadingSignals] = useState(false);

  const isModuleEnabled = (code?: string) => isEducationModuleEnabled(code, moduleState?.enabledModules);
  const canOpenInstitutions = canAccessEducationItem(user, 'institutions');
  const canOpenAdmissions = canAccessEducationItem(user, 'admissions') && isModuleEnabled('ADMISSIONS_PLUS');
  const canOpenStudents = canAccessEducationItem(user, 'students');
  const canOpenAttendance = canAccessEducationItem(user, 'attendance');
  const canOpenFinance = canAccessEducationItem(user, 'finance');
  const canOpenHr = canAccessEducationItem(user, 'hr') && (isModuleEnabled('PAYROLL') || isModuleEnabled('HR_BRIDGE'));

  useEffect(() => {
    if (!selectedInstitutionId) {
      setStudents([]);
      setBranches([]);
      setYears([]);
      setEnquiries([]);
      setCorrections([]);
      setFeeDues([]);
      setPayrollRuns([]);
      return;
    }

    let active = true;
    setLoadingSignals(true);

    Promise.allSettled([
      canOpenStudents ? eduApi.listResource(selectedInstitutionId, 'students') : Promise.resolve([]),
      canOpenInstitutions ? eduApi.listResource(selectedInstitutionId, 'branches') : Promise.resolve([]),
      canOpenInstitutions ? eduApi.listResource(selectedInstitutionId, 'academic-years') : Promise.resolve([]),
      canOpenAdmissions ? eduApi.listEnquiries(selectedInstitutionId) : Promise.resolve([]),
      canOpenAttendance ? eduApi.listAttendanceCorrections(selectedInstitutionId) : Promise.resolve([]),
      canOpenFinance ? eduApi.listFeeDues(selectedInstitutionId) : Promise.resolve([]),
      canOpenHr ? eduApi.listPayrollRuns(selectedInstitutionId) : Promise.resolve([]),
    ])
      .then((results) => {
        if (!active) return;
        const pick = (index: number) => (results[index].status === 'fulfilled' ? results[index].value : []);
        setStudents(pick(0));
        setBranches(pick(1));
        setYears(pick(2));
        setEnquiries(pick(3));
        setCorrections(pick(4));
        setFeeDues(pick(5));
        setPayrollRuns(pick(6));
      })
      .finally(() => {
        if (active) setLoadingSignals(false);
      });

    return () => {
      active = false;
    };
  }, [
    selectedInstitutionId,
    canOpenStudents,
    canOpenInstitutions,
    canOpenAdmissions,
    canOpenAttendance,
    canOpenFinance,
    canOpenHr,
  ]);

  const selectedInstitution = useMemo(
    () => institutions.find((inst) => Number(inst.id) === selectedInstitutionId) ?? null,
    [institutions, selectedInstitutionId],
  );

  const institutionName = selectedInstitution
    ? textOf(selectedInstitution, 'name', 'title', 'code')
    : user.communityName || 'Mana Education Workspace';
  const institutionCode = selectedInstitution ? textOf(selectedInstitution, 'code') : '—';
  const institutionType = selectedInstitution
    ? textOf(selectedInstitution, 'institutionType', 'institution_type')
    : 'ERP';
  const institutionCity = selectedInstitution ? textOf(selectedInstitution, 'city', 'primaryBranchCity') : '—';
  const instStatus = String(selectedInstitution?.status ?? '').toUpperCase();
  const isVerified = instStatus === 'VERIFIED' || instStatus === 'ACTIVE';

  const activeYear = useMemo(() => {
    const active = years.find((yr) => String(yr.status ?? '').toUpperCase() === 'ACTIVE') ?? years[0];
    return active ? textOf(active, 'name', 'title', 'code') : null;
  }, [years]);

  const roleDisplay = formatRoleTitle(user.role || user.roles?.[0]);

  const pendingEnquiriesCount = useMemo(
    () =>
      enquiries.filter((e) => {
        const s = String(e.status ?? '').toUpperCase();
        return s !== 'CONVERTED' && s !== 'CLOSED' && s !== 'REJECTED';
      }).length,
    [enquiries],
  );

  const pendingCorrectionsCount = useMemo(
    () => corrections.filter((c) => String(c.status ?? 'PENDING').toUpperCase() === 'PENDING').length,
    [corrections],
  );

  const openDuesCount = useMemo(
    () => feeDues.filter((d) => outstandingAmount(d) > 0 || String(d.status ?? '').toUpperCase() === 'OVERDUE').length,
    [feeDues],
  );

  const prioritizedActions: ActionCardItem[] = useMemo(() => {
    const cards: ActionCardItem[] = [];

    if (canOpenAdmissions) {
      cards.push({
        id: 'admissions',
        title: 'Admissions & placement',
        moduleLabel: 'Admissions CRM',
        badgeText: pendingEnquiriesCount > 0 ? `${pendingEnquiriesCount} awaiting` : 'Pipeline clear',
        badgeTone: pendingEnquiriesCount > 0 ? 'warning' : 'success',
        description:
          pendingEnquiriesCount > 0
            ? `${pendingEnquiriesCount} active enquiries and applicants are ready for entrance review or section admission.`
            : 'Track enquiries, schedule entrance assessments, and publish merit lists for incoming batches.',
        secondaryLabel: 'View funnel',
        secondaryHref: '/admissions',
        primaryLabel: 'Review applicants',
        primaryHref: '/admissions',
      });
    }

    if (canOpenAttendance) {
      cards.push({
        id: 'attendance',
        title: 'Attendance corrections',
        moduleLabel: 'Attendance & Devices',
        badgeText: pendingCorrectionsCount > 0 ? `${pendingCorrectionsCount} pending` : 'Synced',
        badgeTone: pendingCorrectionsCount > 0 ? 'warning' : 'success',
        description:
          pendingCorrectionsCount > 0
            ? `${pendingCorrectionsCount} staff or student attendance correction requests need verification.`
            : 'Monitor daily attendance, biometric/RFID gate devices, and staff punch logs.',
        secondaryLabel: 'Devices',
        secondaryHref: '/attendance',
        primaryLabel: pendingCorrectionsCount > 0 ? 'Approve requests' : 'Record attendance',
        primaryHref: '/attendance',
      });
    }

    if (canOpenFinance) {
      cards.push({
        id: 'finance',
        title: 'Fee collection & dues',
        moduleLabel: 'Fees & Finance',
        badgeText: openDuesCount > 0 ? `${openDuesCount} open` : 'All settled',
        badgeTone: openDuesCount > 0 ? 'error' : 'success',
        description:
          openDuesCount > 0
            ? `${openDuesCount} student fee invoices have outstanding balances awaiting collection or reconciliation.`
            : 'Configure fee structures, generate campus dues, and reconcile bank or UPI receipts.',
        secondaryLabel: 'Fee ledger',
        secondaryHref: '/finance',
        primaryLabel: 'Collect dues',
        primaryHref: '/finance',
      });
    }

    if (cards.length < 3 && canAccessEducationItem(user, 'teacher-portal')) {
      cards.push({
        id: 'teacher-portal',
        title: 'Class & teaching schedule',
        moduleLabel: 'Teacher Portal',
        badgeText: 'Active',
        badgeTone: 'info',
        description: 'View assigned sections, mark daily attendance, publish homework, and enter exam marks.',
        secondaryLabel: 'Academics',
        secondaryHref: '/academics',
        primaryLabel: 'Open Teacher Portal',
        primaryHref: '/teacher',
      });
    }

    if (cards.length < 3 && canAccessEducationItem(user, 'parent-portal')) {
      cards.push({
        id: 'parent-portal',
        title: 'Guardian & ward updates',
        moduleLabel: 'Parent Portal',
        badgeText: 'Active',
        badgeTone: 'info',
        description: 'Check student attendance, school diary notes, report cards, pickup authorization, and fee dues.',
        secondaryLabel: 'Analytics',
        secondaryHref: '/analytics',
        primaryLabel: 'Open Parent Portal',
        primaryHref: '/parent',
      });
    }

    if (cards.length < 3 && canAccessEducationItem(user, 'student-portal')) {
      cards.push({
        id: 'student-portal',
        title: 'Lessons, tasks & results',
        moduleLabel: 'Student Portal',
        badgeText: 'Active',
        badgeTone: 'info',
        description: 'Access your timetable, assignments, study materials, AI Education Buddy, and holistic cards.',
        secondaryLabel: 'Community Academy',
        secondaryHref: '/academy',
        primaryLabel: 'Open Student Portal',
        primaryHref: '/student',
      });
    }

    if (cards.length < 3 && canAccessEducationItem(user, 'academy')) {
      cards.push({
        id: 'academy',
        title: 'Community Academy learning',
        moduleLabel: 'Community Academy',
        badgeText: 'Open',
        badgeTone: 'success',
        description: 'Browse society-wide skill cohorts, enroll in live sessions, and track learning certificates.',
        secondaryLabel: 'Analytics Hub',
        secondaryHref: '/analytics',
        primaryLabel: 'Browse catalog',
        primaryHref: '/academy',
      });
    }

    return cards.slice(0, 3);
  }, [
    canOpenAdmissions,
    canOpenAttendance,
    canOpenFinance,
    pendingEnquiriesCount,
    pendingCorrectionsCount,
    openDuesCount,
    user,
  ]);

  const workspaceTiles: WorkspaceTile[] = useMemo(() => {
    const tiles: WorkspaceTile[] = [];

    if (canOpenStudents) {
      tiles.push({
        id: 'students',
        title: 'Students',
        description: 'Roster, ID cards, guardians, medical profiles & transfers.',
        href: '/students',
      });
    }
    if (canAccessEducationItem(user, 'academics')) {
      tiles.push({
        id: 'academics',
        title: 'Academics & Courses',
        description: 'Departments, classes, sections & teacher allocations.',
        href: '/academics',
      });
    }
    if (canAccessEducationItem(user, 'exams')) {
      const enabled = isModuleEnabled('EXAMS');
      tiles.push({
        id: 'exams',
        title: 'Examinations',
        description: enabled
          ? 'Schedules, seating/OMR, report cards & holistic rubrics.'
          : 'Disabled for this institution plan entitlement.',
        href: '/exams',
        lockedReason: enabled ? undefined : 'Requires Examinations module entitlement',
      });
    }
    if (canAccessEducationItem(user, 'lms')) {
      const enabled = isModuleEnabled('LMS');
      tiles.push({
        id: 'lms',
        title: 'Learning / LMS & Buddy',
        description: enabled
          ? 'Lesson plans, assignments, quizzes & AI study buddy.'
          : 'Disabled for this institution plan entitlement.',
        href: '/lms',
        lockedReason: enabled ? undefined : 'Requires LMS module entitlement',
      });
    }
    if (canAdminAcademy) {
      tiles.push({
        id: 'academy-admin',
        title: 'Academy Governance',
        description: 'Approve courses, cohorts, and community instructors.',
        href: '/academy/admin',
      });
    } else if (canManageInstitutions) {
      tiles.push({
        id: 'academy-admin-locked',
        title: 'Academy Governance',
        description: 'Requires Community or Platform Admin role.',
        href: '/academy',
        lockedReason: 'Requires Community or Platform Administrator role',
      });
    }

    return tiles.slice(0, 4);
  }, [canOpenStudents, canAdminAcademy, canManageInstitutions, user, moduleState]);

  const recentActivity: ActivityRow[] = useMemo(() => {
    const rows: ActivityRow[] = [];

    for (const st of students.slice(0, 2)) {
      const status = String(st.status ?? 'ENROLLED').toUpperCase();
      rows.push({
        id: `stu-${String(st.id)}`,
        reference: textOf(st, 'admission_number', 'admissionNumber', 'id'),
        module: 'Students',
        summary: `${personName(st, `Student #${String(st.id)}`)} registered in student directory`,
        statusLabel: status === 'APPLIED' ? 'Applied' : status.charAt(0) + status.slice(1).toLowerCase(),
        statusTone: status === 'APPLIED' ? 'warning' : 'success',
        updatedLabel: shortDate(st.updated_at ?? st.created_at),
      });
    }

    for (const enq of enquiries.slice(0, 2)) {
      const status = String(enq.status ?? 'NEW').toUpperCase();
      rows.push({
        id: `enq-${String(enq.id)}`,
        reference: `ENQ-${String(enq.id)}`,
        module: 'Admissions CRM',
        summary: `${textOf(enq, 'applicant_name', 'applicantName', 'student_name')} (${textOf(enq, 'target_grade', 'targetGrade')})`,
        statusLabel: status.replaceAll('_', ' '),
        statusTone: status === 'CONVERTED' ? 'success' : status === 'REJECTED' ? 'error' : 'warning',
        updatedLabel: shortDate(enq.updated_at ?? enq.created_at),
      });
    }

    for (const inv of feeDues.slice(0, 2)) {
      const left = outstandingAmount(inv);
      rows.push({
        id: `inv-${String(inv.id)}`,
        reference: textOf(inv, 'invoice_number', 'invoiceNumber', 'id'),
        module: 'Fees & Finance',
        summary: `${textOf(inv, 'student_name', 'title', 'fee_name')} — balance ${left > 0 ? `₹${left.toLocaleString('en-IN')}` : 'settled'}`,
        statusLabel: left > 0 ? 'Due' : 'Paid',
        statusTone: left > 0 ? 'warning' : 'success',
        updatedLabel: shortDate(inv.due_date ?? inv.updated_at ?? inv.created_at),
      });
    }

    for (const run of payrollRuns.slice(0, 1)) {
      const status = String(run.status ?? 'DRAFT').toUpperCase();
      rows.push({
        id: `pay-${String(run.id)}`,
        reference: `PAY-${textOf(run, 'period', 'id')}`,
        module: 'HR & Payroll',
        summary: `Faculty payroll batch for ${textOf(run, 'period', 'title')}`,
        statusLabel: status.replaceAll('_', ' '),
        statusTone: status === 'PAID' || status === 'APPROVED' ? 'success' : 'warning',
        updatedLabel: shortDate(run.updated_at ?? run.created_at),
      });
    }

    return rows.slice(0, 5);
  }, [students, enquiries, feeDues, payrollRuns]);

  const rolePortals = (
    [
      ['teacher-portal', 'Teacher Portal', '/teacher'],
      ['parent-portal', 'Parent Portal', '/parent'],
      ['student-portal', 'Student Portal', '/student'],
    ] as const
  ).filter(([id]) => canAccessEducationItem(user, id));

  return (
    <div className="flex flex-col gap-4">
      {/* Mobile Institution Switcher Card (matches OverviewMobile.html) */}
      {institutions.length > 0 ? (
        <section
          aria-label="Selected institution"
          className="flex flex-col gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 edu-card-shadow sm:hidden"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              Active institution
            </span>
            <StatusPill tone={isVerified ? 'success' : 'warning'}>
              {isVerified ? 'Verified' : instStatus ? instStatus.replaceAll('_', ' ') : 'Pending'}
            </StatusPill>
          </div>
          <select
            aria-label="Switch institution"
            disabled={institutions.length <= 1}
            value={selectedInstitutionId ?? ''}
            onChange={(event) => {
              const nextId = Number(event.target.value);
              if (nextId) onSelectInstitution(nextId);
            }}
            className="min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--edu-surface-low)] px-3 py-2 text-xs font-semibold text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
          >
            {institutions.map((inst) => (
              <option key={String(inst.id)} value={Number(inst.id)}>
                {textOf(inst, 'name', 'title', 'code')}
              </option>
            ))}
          </select>
        </section>
      ) : null}

      {/* Page Header */}
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex max-w-2xl flex-col gap-1">
          <h1 className="font-heading text-xl font-bold tracking-tight text-[var(--foreground)]">
            Institution Overview
          </h1>
          <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
            Operational launchpad for <strong className="font-semibold text-[var(--foreground)]">{institutionName}</strong>
            {activeYear ? ` • Academic Year ${activeYear}` : ''}
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {canOpenInstitutions ? (
            <button
              type="button"
              onClick={() => onNavigate('/institutions')}
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--card)] px-4 py-2 text-xs font-semibold text-[var(--foreground)] transition-colors duration-150 hover:bg-[var(--muted)] sm:flex-none whitespace-nowrap"
            >
              Switch institution
            </button>
          ) : null}
          {canOpenStudents ? (
            <button
              type="button"
              onClick={() => onNavigate('/students')}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[var(--mana-accent-hover)] sm:min-h-10 sm:flex-none whitespace-nowrap"
            >
              <PersonAddIcon className="h-4 w-4" />
              <span>Admit student</span>
            </button>
          ) : null}
        </div>
      </section>

      {/* Institution & Role Context Banner */}
      <section
        aria-label="Active institution context"
        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 edu-card-shadow"
      >
        <div className="flex min-w-0 items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--edu-primary-tint)] text-[var(--edu-on-primary-tint)]">
            <BuildingIcon className="h-6 w-6" />
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-sm font-bold text-[var(--foreground)]">{institutionName}</h2>
              <span className="edu-mono rounded bg-[var(--edu-surface-low)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)]">
                {[institutionType !== '—' ? institutionType : null, institutionCode !== '—' ? institutionCode : null, institutionCity !== '—' ? institutionCity : null]
                  .filter(Boolean)
                  .join(' • ') || 'Active Workspace'}
              </span>
            </div>
            <p className="text-xs text-[var(--muted-foreground)]">
              {canOpenStudents ? `${students.length} enrolled students • ` : ''}
              {canOpenInstitutions && branches.length > 0 ? `${branches.length} campus${branches.length === 1 ? '' : 'es'} • ` : ''}
              Signed in as <strong className="font-semibold text-[var(--foreground)]">{roleDisplay}</strong>
              {moduleState ? ` • Plan: ${moduleState.planName}` : ''}
            </p>
          </div>
        </div>

        {rolePortals.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            {rolePortals.map(([id, label, href]) => (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(href)}
                className="rounded-lg bg-[var(--edu-surface-low)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] transition-colors duration-150 hover:bg-[var(--edu-surface-container)]"
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
      </section>

      {/* Prioritized Actions (3-Card Launchpad) */}
      <section aria-label="Prioritized next actions" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-base font-bold text-[var(--foreground)]">Prioritized actions</h2>
          <span className="text-xs text-[var(--muted-foreground)]">Scoped to your {roleDisplay} role</span>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3">
          {prioritizedActions.map((card) => (
            <article
              key={card.id}
              className="flex h-full flex-col justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 edu-card-shadow"
            >
              <div className="flex flex-col gap-2">
                <header className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-heading text-sm font-bold text-[var(--foreground)]">{card.title}</h3>
                    <p className="text-xs text-[var(--muted-foreground)]">{card.moduleLabel}</p>
                  </div>
                  <StatusPill tone={card.badgeTone}>{card.badgeText}</StatusPill>
                </header>
                <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">{card.description}</p>
              </div>

              <footer className="flex items-center justify-end gap-2 border-t border-[var(--border)] pt-3">
                <button
                  type="button"
                  onClick={() => onNavigate(card.secondaryHref)}
                  className="inline-flex items-center justify-center rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--primary)] transition-colors duration-150 hover:bg-[var(--edu-primary-tint)] whitespace-nowrap"
                >
                  {card.secondaryLabel}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate(card.primaryHref)}
                  className="inline-flex items-center justify-center rounded-lg bg-[var(--primary)] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[var(--mana-accent-hover)] whitespace-nowrap"
                >
                  {card.primaryLabel}
                </button>
              </footer>
            </article>
          ))}
        </div>
      </section>

      {/* Permitted Workspaces & Module Entitlements */}
      {workspaceTiles.length > 0 ? (
        <section aria-label="Workspace launchpad" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-base font-bold text-[var(--foreground)]">Permitted workspaces</h2>
            {canAccessEducationItem(user, 'settings') ? (
              <button
                type="button"
                onClick={() => onNavigate('/settings')}
                className="text-xs font-semibold text-[var(--primary)] hover:underline"
              >
                Manage module entitlements
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-4">
            {workspaceTiles.map((tile) =>
              tile.lockedReason ? (
                <div
                  key={tile.id}
                  aria-disabled="true"
                  title={tile.lockedReason}
                  className="flex h-full flex-col justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--edu-surface-low)] p-4 opacity-80"
                >
                  <header className="flex items-center justify-between gap-2">
                    <span className="font-heading text-sm font-bold text-[var(--muted-foreground)]">{tile.title}</span>
                    <LockIcon className="h-4 w-4 shrink-0 text-[var(--muted-foreground)]" />
                  </header>
                  <p className="text-xs text-[var(--muted-foreground)]">{tile.description}</p>
                </div>
              ) : (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => onNavigate(tile.href)}
                  className="flex h-full flex-col justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 text-left edu-card-shadow transition-colors duration-150 hover:border-[var(--primary)] hover:bg-[var(--edu-surface-low)]"
                >
                  <header className="flex w-full items-center justify-between gap-2">
                    <span className="font-heading text-sm font-bold text-[var(--foreground)]">{tile.title}</span>
                    <ArrowRightIcon className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                  </header>
                  <p className="text-xs text-[var(--muted-foreground)]">{tile.description}</p>
                </button>
              ),
            )}
          </div>
        </section>
      ) : null}

      {/* Recent Operational Activity */}
      <section aria-label="Recent operational activity" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-bold text-[var(--foreground)]">Recent operational activity</h2>
          {loadingSignals ? <span className="text-xs text-[var(--muted-foreground)]">Syncing…</span> : null}
        </div>

        {recentActivity.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 edu-card-shadow">
            <div>
              <p className="text-xs font-semibold text-[var(--foreground)]">No recent activity recorded yet</p>
              <p className="text-xs text-[var(--muted-foreground)]">
                Enroll students, review admissions enquiries, or record fee payments to populate live operational activity.
              </p>
            </div>
            {canOpenStudents ? (
              <button
                type="button"
                onClick={() => onNavigate('/students')}
                className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--edu-primary-tint)]"
              >
                Open Students Directory
              </button>
            ) : null}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden w-full overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--card)] edu-card-shadow md:block">
              <table className="w-full border-collapse text-left">
                <thead className="border-b border-[var(--border)] bg-[var(--edu-surface-low)]">
                  <tr>
                    <th scope="col" className="px-4 py-3 text-xs font-medium text-[var(--muted-foreground)]">Reference</th>
                    <th scope="col" className="px-4 py-3 text-xs font-medium text-[var(--muted-foreground)]">Module</th>
                    <th scope="col" className="px-4 py-3 text-xs font-medium text-[var(--muted-foreground)]">Summary</th>
                    <th scope="col" className="px-4 py-3 text-xs font-medium text-[var(--muted-foreground)]">Status</th>
                    <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-[var(--muted-foreground)]">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {recentActivity.map((row) => (
                    <tr key={row.id} className="transition-colors duration-150 hover:bg-[var(--edu-surface-low)]">
                      <td className="edu-mono px-4 py-3 text-xs font-medium text-[var(--muted-foreground)]">{row.reference}</td>
                      <td className="px-4 py-3 text-xs text-[var(--muted-foreground)]">{row.module}</td>
                      <td className="px-4 py-3 text-xs font-medium text-[var(--foreground)]">{row.summary}</td>
                      <td className="px-4 py-3">
                        <StatusPill tone={row.statusTone}>{row.statusLabel}</StatusPill>
                      </td>
                      <td className="edu-mono px-4 py-3 text-right text-xs text-[var(--muted-foreground)]">{row.updatedLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Record Cards (matches OverviewMobile.html) */}
            <div className="flex flex-col gap-2.5 md:hidden">
              {recentActivity.map((row) => (
                <article
                  key={row.id}
                  className="flex flex-col gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 edu-card-shadow"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="edu-mono text-xs font-medium text-[var(--muted-foreground)]">{row.reference}</span>
                    <StatusPill tone={row.statusTone}>{row.statusLabel}</StatusPill>
                  </div>
                  <p className="text-xs font-medium text-[var(--foreground)]">{row.summary}</p>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    {row.module} • {row.updatedLabel}
                  </p>
                </article>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
