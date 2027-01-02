import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { getPortalAccessRule } from '@manacommunityapp/auth-sdk';
import { PortalAccessProvider } from '@manacommunityapp/auth-sdk/react';
import { createAnalyticsHubApi, createAuthApi, createMyAccessApi, createNodApi, listPortalNodModules, ManaApiError, NOD_PORTAL_PROFILES, resolveNodModuleContext, type EduRecord, type EducationModuleState, type StoredUser } from '@manacommunityapp/api-sdk';
import { AuthPanel, Button, Card, CardContent, MyAccessView, NodModuleDrawerButton, NotificationBanner, PageHeader, PortalAnalyticsHubView, Spinner, UserProfileMenu } from '@manacommunityapp/ui-kit';

const nodApi = createNodApi({ portal: 'education' });
const nodProfile = NOD_PORTAL_PROFILES.education;
const nodModules = [...listPortalNodModules('education')];
import { api, onUnauthorized } from './lib/api';
import { pickInstitution } from './lib/eduForms';
import { eduApi, errorText, textOf } from './lib/edu';
import { canAccessEducationItem, canAdminEducationAcademy, canManageEducationInstitutions, isEducationModuleEnabled, resolveAcademyTab, resolveEducationRoute } from './lib/eduHelpers';
import { EducationShell, type EducationNavGroup } from './components/EducationShell';
import { ShieldCheckIcon } from './components/EduIcons';
import EducationOverviewPage from './pages/EducationOverviewPage';
import EducationInstitutionsPage from './EducationInstitutionsPage';
import EducationStudentsPage from './EducationStudentsPage';
import EducationAcademicsPage from './EducationAcademicsPage';
import { EducationAcademyAdminPage, EducationAcademyPage } from './EducationAcademyPage';
import EducationCampusOpsPage from './EducationCampusOpsPage';
import EducationAdmissionsPage from './pages/EducationAdmissionsPage';
import EducationAttendancePage from './pages/EducationAttendancePage';
import EducationExamsLmsPage from './pages/EducationExamsLmsPage';
import EducationFinanceHrPage from './pages/EducationFinanceHrPage';
import EducationCampusOpsFullPage from './pages/EducationCampusOpsFullPage';
import EducationEcosystemCareerPage from './pages/EducationEcosystemCareerPage';
import EducationGovernancePage from './pages/EducationGovernancePage';
import EducationRolePortalsPage from './pages/EducationRolePortalsPage';
import './index.css';

const portalId = 'education' as const;
const auth = createAuthApi(api);
const myAccess = createMyAccessApi(api);
const analyticsApi = createAnalyticsHubApi(api);
const accessRule = getPortalAccessRule(portalId);

/** Pages that do not work on one chosen school. */
const SCHOOL_FREE_ITEMS = new Set(['overview', 'institutions', 'parent-portal', 'student-portal', 'academy', 'academy-admin', 'analytics']);

type Session = { status: 'loading' } | { status: 'signed-out' } | { status: 'ready'; user: StoredUser } | { status: 'error'; message: string };
function errorMessage(error: unknown): string { return error instanceof Error ? error.message : 'Something went wrong. Please try again.'; }

function EducationWorkspace({ user, onLogout, busy }: { user: StoredUser; onLogout(): void; busy: boolean }) {
  const [institutions, setInstitutions] = useState<EduRecord[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<number | null>(null);
  const [schoolChecked, setSchoolChecked] = useState(false);
  const [schoolProblem, setSchoolProblem] = useState('');
  const [moduleState, setModuleState] = useState<EducationModuleState | null>(null);
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const sync = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  // Load dynamic module entitlements whenever the selected institution changes
  const refreshModules = useCallback((instId: number | null) => {
    if (!instId) {
      setModuleState(null);
      return;
    }
    eduApi.getModules(instId).then(setModuleState).catch(() => setModuleState(null));
  }, []);

  useEffect(() => { refreshModules(selectedInstitutionId); }, [selectedInstitutionId, refreshModules]);

  function navigate(item: { href?: string }) {
    if (!item.href) return;
    window.history.pushState(null, '', item.href);
    setPathname(item.href);
  }

  const isModuleEnabled = (code?: string) => isEducationModuleEnabled(code, moduleState?.enabledModules);

  const canAdminAcademy = canAdminEducationAcademy(user);
  const canManageInstitutions = canManageEducationInstitutions(user);
  const canOpenInstitutions = canAccessEducationItem(user, 'institutions');
  const schoolKey = `mana-education-school-${user.userId}`;

  const selectInstitution = useCallback((id: number) => {
    setSelectedInstitutionId(id);
    try { window.sessionStorage.setItem(schoolKey, String(id)); } catch { /* Storage can be blocked; the choice then lasts until reload. */ }
  }, [schoolKey]);

  const loadInstitutions = useCallback(() => {
    if (!canOpenInstitutions) {
      setSchoolChecked(true);
      return () => {};
    }
    let current = true;
    eduApi.listInstitutions()
      .then((list) => {
        if (!current) return;
        setInstitutions(list);
        let remembered: number | null = null;
        try { remembered = Number(window.sessionStorage.getItem(schoolKey)) || null; } catch { /* Fall back to the first school. */ }
        setSelectedInstitutionId((chosen) => chosen ?? pickInstitution(list.map((item) => Number(item.id)), remembered));
      })
      .catch((cause) => { if (current) setSchoolProblem(errorText(cause, 'Your schools could not be loaded.')); })
      .finally(() => { if (current) setSchoolChecked(true); });
    return () => { current = false; };
  }, [canOpenInstitutions, schoolKey]);

  // Opening or reloading any page keeps the school chosen earlier in this tab.
  useEffect(() => loadInstitutions(), [loadInstitutions]);

  const selectedInstitution = useMemo(
    () => institutions.find((item) => Number(item.id) === selectedInstitutionId) ?? null,
    [institutions, selectedInstitutionId],
  );
  const selectedInstitutionName = selectedInstitution
    ? textOf(selectedInstitution, 'name', 'title', 'code')
    : undefined;

  const rawNavGroups: EducationNavGroup[] = [
    {
      id: 'portals',
      title: 'Role Workspaces',
      items: [
        { id: 'overview', label: 'Overview', href: '/' },
        { id: 'teacher-portal', label: 'Teacher Portal', href: '/teacher' },
        { id: 'parent-portal', label: 'Parent Portal', href: '/parent' },
        { id: 'student-portal', label: 'Student Portal', href: '/student' },
      ],
    },
    {
      id: 'core',
      title: 'Institution & Students',
      items: [
        { id: 'institutions', label: 'Institutions', href: '/institutions' },
        {
          id: 'admissions',
          label: 'Admissions CRM',
          href: '/admissions',
          accentTone: 'warning',
          disabled: !isModuleEnabled('ADMISSIONS_PLUS'),
          disabledReason: 'Requires Admissions CRM module entitlement',
        },
        { id: 'students', label: 'Students', href: '/students' },
        { id: 'attendance', label: 'Attendance & Devices', href: '/attendance' },
      ],
    },
    {
      id: 'academics',
      title: 'Academics & Learning',
      items: [
        { id: 'academics', label: 'Academics & Courses', href: '/academics' },
        {
          id: 'exams',
          label: 'Examinations & Holistic',
          href: '/exams',
          disabled: !isModuleEnabled('EXAMS'),
          disabledReason: 'Requires Examinations module entitlement',
        },
        {
          id: 'lms',
          label: 'Learning / LMS & Buddy',
          href: '/lms',
          disabled: !isModuleEnabled('LMS'),
          disabledReason: 'Requires LMS module entitlement',
        },
      ],
    },
    {
      id: 'operations',
      title: 'Finance, HR & Campus',
      items: [
        { id: 'finance', label: 'Fees & Finance', href: '/finance', accentTone: 'success' },
        {
          id: 'hr',
          label: 'HR & Payroll',
          href: '/hr',
          disabled: !isModuleEnabled('PAYROLL') && !isModuleEnabled('HR_BRIDGE'),
          disabledReason: 'Requires Payroll or HR Bridge entitlement',
        },
        {
          id: 'campus-full',
          label: 'Campus Operations',
          href: '/campus',
          disabled: !isModuleEnabled('LIBRARY') && !isModuleEnabled('HOSTEL') && !isModuleEnabled('TRANSPORT'),
          disabledReason: 'Requires Library, Hostel, or Transport entitlement',
        },
        { id: 'welfare', label: 'Welfare, Houses & PTM', href: '/welfare' },
        { id: 'campus-ops', label: 'Fees, Discipline & Bus', href: '/campus-ops' },
      ],
    },
    {
      id: 'ecosystem',
      title: 'Community & Ecosystem',
      items: [
        { id: 'communication', label: 'Communication & Surveys', href: '/communication' },
        { id: 'ecosystem', label: 'Sports, Events & Store', href: '/ecosystem' },
        { id: 'career', label: 'Alumni & Careers', href: '/career' },
        { id: 'academy', label: 'Community Academy', href: '/academy' },
        ...(canAdminAcademy ? [{ id: 'academy-admin', label: 'Academy Governance', href: '/academy/admin' }] : []),
      ],
    },
    {
      id: 'governance',
      title: 'Governance & SaaS',
      items: [
        { id: 'analytics', label: 'Analytics Hub', href: '/analytics' },
        { id: 'reports', label: 'Reports & Documents', href: '/reports' },
        { id: 'rbac', label: 'Roles & Permissions', href: '/rbac' },
        { id: 'integrations', label: 'Integrations & Recovery', href: '/integrations' },
        { id: 'settings', label: 'Modules & Branding', href: '/settings' },
      ],
    },
  ];

  const navGroups = rawNavGroups
    .map((group) => ({ ...group, items: group.items.filter((item) => canAccessEducationItem(user, item.id)) }))
    .filter((group) => group.items.length > 0);

  const activeItemId = resolveEducationRoute(pathname);
  const canAccessActive = canAccessEducationItem(user, activeItemId);
  const academyTab = resolveAcademyTab(pathname);
  const waitingForSchool = !schoolChecked && !SCHOOL_FREE_ITEMS.has(activeItemId);

  const planBadge = (
    <span
      role="status"
      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--edu-surface-container)] px-2.5 py-1 text-xs font-semibold text-[var(--muted-foreground)] whitespace-nowrap"
    >
      <ShieldCheckIcon className="h-3.5 w-3.5 text-[var(--primary)]" />
      <span>
        {moduleState
          ? `${moduleState.planName || moduleState.planCode} • ${moduleState.enabledModules.length}/${moduleState.allModules.length} Modules`
          : 'Education Workspace'}
      </span>
    </span>
  );

  const mobilePlanBadge = (
    <span
      role="status"
      className="inline-flex items-center rounded-full bg-[var(--edu-surface-container)] px-2 py-0.5 text-[11px] font-semibold text-[var(--muted-foreground)] whitespace-nowrap"
    >
      {moduleState ? moduleState.planName || moduleState.planCode : 'Portal'}
    </span>
  );

  return (
    <PortalAccessProvider
      portal={portalId}
      subject={user}
      rule={accessRule}
      fallback={<main className="grid min-h-screen place-items-center"><Spinner label="Verifying education portal access" /></main>}
      denied={(decision) => <main className="mx-auto grid min-h-screen max-w-xl place-items-center p-6"><Card><CardContent className="space-y-4 p-6"><PageHeader title="Education workspace unavailable" description={decision.message} />{decision.reason === 'role_or_permission_required' ? <MyAccessView client={myAccess} /> : null}<Button variant="outline" onClick={onLogout} disabled={busy}>Sign out</Button></CardContent></Card></main>}
    >
      <EducationShell
        navGroups={navGroups}
        activeItemId={activeItemId}
        onNavigate={navigate}
        institutions={institutions}
        selectedInstitutionId={selectedInstitutionId}
        onSelectInstitution={selectInstitution}
        canSwitchInstitution={canOpenInstitutions}
        planBadge={planBadge}
        mobilePlanBadge={mobilePlanBadge}
        userMenu={
          <UserProfileMenu
            name={user.fullName || user.email || String(user.userId)}
            email={user.email}
            roleLabel={user.role || 'Education'}
            contextLabel={selectedInstitutionName || (user.communityName || 'Education workspace')}
            onLogout={onLogout}
            busy={busy}
          />
        }
      >
        {activeItemId === 'academy-admin' && !canAdminAcademy ? (
          <PageHeader title="Access unavailable" description="Administrator permission is required to govern Community Academy." />
        ) : !canAccessActive ? (
          <PageHeader title="Access unavailable" description="Your current education role does not have access to this workspace." />
        ) : !waitingForSchool && schoolProblem && !selectedInstitutionId && !SCHOOL_FREE_ITEMS.has(activeItemId) ? (
          <NotificationBanner variant="error" title="Your school could not be opened">{schoolProblem} Reload the page to try again.</NotificationBanner>
        ) : waitingForSchool ? (
          <div className="grid min-h-36 place-items-center"><Spinner label="Opening your school" /></div>
        ) : activeItemId === 'institutions' ? (
          <EducationInstitutionsPage
            selectedId={selectedInstitutionId}
            onSelect={(id) => {
              selectInstitution(id);
              loadInstitutions();
            }}
            canManage={canManageInstitutions}
            communityId={user.communityId}
          />
        ) : activeItemId === 'admissions' ? (
          <EducationAdmissionsPage institutionId={selectedInstitutionId} />
        ) : activeItemId === 'students' ? (
          <EducationStudentsPage
            institutionId={selectedInstitutionId}
            institutionName={selectedInstitutionName}
            communityId={user.communityId}
          />
        ) : activeItemId === 'attendance' ? (
          <EducationAttendancePage institutionId={selectedInstitutionId} canManage={canManageInstitutions} />
        ) : activeItemId === 'academics' ? (
          <EducationAcademicsPage institutionId={selectedInstitutionId} canManage={canManageInstitutions} />
        ) : activeItemId === 'exams' ? (
          <EducationExamsLmsPage institutionId={selectedInstitutionId} mode="exams" canManage={canManageInstitutions} userId={Number(user.userId)} />
        ) : activeItemId === 'lms' ? (
          <EducationExamsLmsPage institutionId={selectedInstitutionId} mode="lms" canManage={canManageInstitutions} userId={Number(user.userId)} />
        ) : activeItemId === 'finance' ? (
          <EducationFinanceHrPage institutionId={selectedInstitutionId} mode="finance" canManage={canManageInstitutions} />
        ) : activeItemId === 'hr' ? (
          <EducationFinanceHrPage institutionId={selectedInstitutionId} mode="hr" canManage={canManageInstitutions} />
        ) : activeItemId === 'campus-full' ? (
          <EducationCampusOpsFullPage institutionId={selectedInstitutionId} mode="campus" />
        ) : activeItemId === 'welfare' ? (
          <EducationCampusOpsFullPage institutionId={selectedInstitutionId} mode="welfare" canManage={canManageInstitutions} />
        ) : activeItemId === 'campus-ops' ? (
          <EducationCampusOpsPage institutionId={selectedInstitutionId} canManage={canManageInstitutions} />
        ) : activeItemId === 'communication' ? (
          <EducationEcosystemCareerPage institutionId={selectedInstitutionId} mode="communication" />
        ) : activeItemId === 'ecosystem' ? (
          <EducationEcosystemCareerPage institutionId={selectedInstitutionId} mode="ecosystem" />
        ) : activeItemId === 'career' ? (
          <EducationEcosystemCareerPage institutionId={selectedInstitutionId} mode="career" />
        ) : activeItemId === 'analytics' ? (
          <PortalAnalyticsHubView
            client={analyticsApi}
            pathname={pathname}
            onNavigate={(href) => navigate({ href })}
            title="Education & Personal Analytics"
            description="Role-scoped School ERP metrics, admissions funnel, fee collections, and personal student/parent progress."
            filterModules={(list) => {
              const preferred = list.filter((m) => ['education-workspace', 'education', 'my-education', 'my-work'].includes(m.key));
              return preferred.length > 0 ? preferred : list;
            }}
            resolveLink={(link) => {
              if (!link) return null;
              const p = link.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/';
              if (p === '/admissions' || p.startsWith('/admissions/')) return '/admissions';
              if (p === '/students' || p.startsWith('/students/')) return '/students';
              if (p === '/attendance') return '/attendance';
              if (p === '/academics' || p.startsWith('/academics/')) return '/academics';
              if (p === '/exams' || p.startsWith('/exams/')) return '/exams';
              if (p === '/institutions' || p.startsWith('/institutions/')) return '/institutions';
              if (p === '/finance' || p.startsWith('/finance/') || p === '/payments') return '/finance';
              if (p === '/hrm' || p === '/workforce' || p.startsWith('/staff')) return '/hr';
              if (p === '/communication' || p === '/surveys') return '/communication';
              if (p === '/sports' || p === '/events' || p === '/marketplace') return '/ecosystem';
              if (p === '/jobs') return '/career';
              if (p === '/academy' || p.startsWith('/academy/')) return '/academy';
              if (p === '/reports') return '/reports';
              return null;
            }}
          />
        ) : activeItemId === 'reports' ? (
          <EducationGovernancePage institutionId={selectedInstitutionId} mode="reports" />
        ) : activeItemId === 'rbac' ? (
          <EducationGovernancePage institutionId={selectedInstitutionId} mode="rbac" />
        ) : activeItemId === 'integrations' ? (
          <EducationGovernancePage institutionId={selectedInstitutionId} mode="integrations" />
        ) : activeItemId === 'settings' ? (
          <EducationGovernancePage institutionId={selectedInstitutionId} mode="settings" onModulesChanged={setModuleState} />
        ) : activeItemId === 'teacher-portal' ? (
          <EducationRolePortalsPage role="teacher" institutionId={selectedInstitutionId} user={user} />
        ) : activeItemId === 'parent-portal' ? (
          <EducationRolePortalsPage role="parent" institutionId={selectedInstitutionId} user={user} />
        ) : activeItemId === 'student-portal' ? (
          <EducationRolePortalsPage role="student" institutionId={selectedInstitutionId} user={user} />
        ) : activeItemId === 'academy-admin' ? (
          canAdminAcademy
            ? <EducationAcademyAdminPage />
            : <PageHeader title="Access unavailable" description="Administrator permission is required to govern Community Academy." />
        ) : activeItemId === 'academy' ? (
          <EducationAcademyPage
            tab={academyTab}
            onNavigate={(href) => navigate({ href })}
            user={user}
            canAdmin={canAdminAcademy}
          />
        ) : (
          <EducationOverviewPage
            user={user}
            institutions={institutions}
            selectedInstitutionId={selectedInstitutionId}
            onSelectInstitution={selectInstitution}
            moduleState={moduleState}
            canManageInstitutions={canManageInstitutions}
            canAdminAcademy={canAdminAcademy}
            onNavigate={(href) => navigate({ href })}
          />
        )}
      </EducationShell>
      <NodModuleDrawerButton
        variant="floating"
        client={nodApi}
        appId={nodProfile.id}
        portalName={nodProfile.name}
        skillName={nodProfile.skill}
        activeModule={resolveNodModuleContext('education', pathname)}
        modules={nodModules}
        reviewerName={user.fullName || user.email}
        guardrails={nodProfile.guardrails}
      />
    </PortalAccessProvider>
  );
}

export default function App() {
  const [session, setSession] = useState<Session>({ status: 'loading' });
  const [sessionNotice, setSessionNotice] = useState('');
  const sessionStatusRef = useRef<Session['status']>('loading');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    sessionStatusRef.current = session.status;
  }, [session.status]);

  useEffect(() => {
    return onUnauthorized(() => {
      if (sessionStatusRef.current !== 'ready') return;
      sessionStatusRef.current = 'signed-out';
      setSessionNotice('Your session expired. Please sign in again.');
      setSession({ status: 'signed-out' });
    });
  }, []);

  useEffect(() => {
    let active = true;
    auth.getMe()
      .then((user) => { if (active) setSession({ status: 'ready', user }); })
      .catch((cause: unknown) => {
        if (!active) return;
        if (cause instanceof ManaApiError && cause.status === 401) setSession({ status: 'signed-out' });
        else setSession({ status: 'error', message: errorMessage(cause) });
      });
    return () => { active = false; };
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await auth.login({ identifier: identifier.trim(), password });
      setPassword('');
      setSession({ status: 'ready', user: await auth.getMe() });
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    try { await auth.logout(); } catch { /* ignore */ }
    setSessionNotice('');
    setSession({ status: 'signed-out' });
    setBusy(false);
  }

  if (session.status === 'loading') return <main className="grid min-h-screen place-items-center"><Spinner label="Checking your Mana session" /></main>;
  if (session.status === 'error') return <main className="mx-auto grid min-h-screen max-w-xl place-items-center p-6"><Card><CardContent className="space-y-4 p-6"><PageHeader title="Could not verify your session" description={session.message} /><Button onClick={() => window.location.reload()}>Try again</Button></CardContent></Card></main>;
  if (session.status === 'signed-out') {
    return (
      <AuthPanel
        description="Use your Mana account to open the Schools & Colleges portal."
        auth={auth}
        signUpNote="New accounts start as standard Mana members. After signing in, submit an access request or ask your school administrator to assign your role."
        notice={sessionNotice || undefined}
        onAuthenticated={async () => {
          setSessionNotice('');
          setSession({ status: 'ready', user: await auth.getMe() });
        }}
      />
    );
  }

  return <EducationWorkspace user={session.user} onLogout={handleLogout} busy={busy} />;
}
