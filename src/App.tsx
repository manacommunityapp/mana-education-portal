import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { getPortalAccessRule } from '@manacommunityapp/auth-sdk';
import { PortalAccessProvider } from '@manacommunityapp/auth-sdk/react';
import { createAnalyticsHubApi, createAuthApi, ManaApiError, type EducationModuleState, type StoredUser } from '@manacommunityapp/api-sdk';
import { AppShell, Badge, Button, Card, CardContent, Input, NotificationBanner, PageHeader, PortalAnalyticsHubView, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';
import { eduApi } from './lib/edu';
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

const portalName = 'Mana Education Portal';
const portalId = 'education' as const;
const auth = createAuthApi(api);
const analyticsApi = createAnalyticsHubApi(api);
const accessRule = getPortalAccessRule(portalId);

type Session = { status: 'loading' } | { status: 'signed-out' } | { status: 'ready'; user: StoredUser } | { status: 'error'; message: string };
function errorMessage(error: unknown): string { return error instanceof Error ? error.message : 'Something went wrong. Please try again.'; }

function EducationWorkspace({ user, onLogout, busy }: { user: StoredUser; onLogout(): void; busy: boolean }) {
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<number | null>(null);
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

  const isModuleEnabled = (code?: string) => {
    if (!code || !moduleState) return true;
    return moduleState.enabledModules.includes(code);
  };

  const roles = (user.roles?.length ? user.roles : user.role ? user.role.split(',') : []).map((r) => r.trim().toUpperCase().replace(/^ROLE_/, ''));
  const canAdminAcademy = roles.some((r) => ['SUPER_ADMIN', 'ADMIN', 'COMMUNITY_ADMIN', 'SOCIETY_ADMIN', 'EDUCATION_ADMIN'].includes(r))
    || (user.permissions?.some((p) => ['Manage Education', 'View Admin', 'Manage Communities'].includes(p)) ?? false);

  const navGroups = [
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
        { id: 'admissions', label: 'Admissions CRM', href: '/admissions', disabled: !isModuleEnabled('ADMISSIONS_PLUS') },
        { id: 'students', label: 'Students', href: '/students' },
        { id: 'attendance', label: 'Attendance & Devices', href: '/attendance' },
      ],
    },
    {
      id: 'academics',
      title: 'Academics & Learning',
      items: [
        { id: 'academics', label: 'Academics & Courses', href: '/academics' },
        { id: 'exams', label: 'Examinations & Holistic', href: '/exams', disabled: !isModuleEnabled('EXAMS') },
        { id: 'lms', label: 'Learning / LMS & Buddy', href: '/lms', disabled: !isModuleEnabled('LMS') },
      ],
    },
    {
      id: 'operations',
      title: 'Finance, HR & Campus',
      items: [
        { id: 'finance', label: 'Fees & Finance', href: '/finance' },
        { id: 'hr', label: 'HR & Payroll', href: '/hr', disabled: !isModuleEnabled('PAYROLL') && !isModuleEnabled('HR_BRIDGE') },
        { id: 'campus-full', label: 'Campus Operations', href: '/campus', disabled: !isModuleEnabled('LIBRARY') && !isModuleEnabled('HOSTEL') && !isModuleEnabled('TRANSPORT') },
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

  const routeMap: Record<string, string> = {
    '/': 'overview',
    '/teacher': 'teacher-portal',
    '/parent': 'parent-portal',
    '/student': 'student-portal',
    '/institutions': 'institutions',
    '/admissions': 'admissions',
    '/students': 'students',
    '/attendance': 'attendance',
    '/academics': 'academics',
    '/exams': 'exams',
    '/lms': 'lms',
    '/finance': 'finance',
    '/hr': 'hr',
    '/campus': 'campus-full',
    '/welfare': 'welfare',
    '/campus-ops': 'campus-ops',
    '/communication': 'communication',
    '/ecosystem': 'ecosystem',
    '/career': 'career',
    '/reports': 'reports',
    '/rbac': 'rbac',
    '/integrations': 'integrations',
    '/settings': 'settings',
    '/academy/admin': 'academy-admin',
  };

  const activeItemId = pathname === '/analytics' || pathname.startsWith('/analytics/')
    ? 'analytics'
    : routeMap[pathname] ?? (pathname.startsWith('/academy') ? 'academy' : 'overview');
  const academyTab = pathname === '/academy/my-learning'
    ? 'my-learning'
    : pathname === '/academy/teaching'
      ? 'teaching'
      : 'catalog';

  return (
    <PortalAccessProvider
      portal={portalId}
      subject={user}
      rule={accessRule}
      fallback={<main className="grid min-h-screen place-items-center"><Spinner label="Verifying education portal access" /></main>}
      denied={(decision) => <main className="mx-auto grid min-h-screen max-w-xl place-items-center p-6"><Card><CardContent className="space-y-4 p-6"><PageHeader title="Education workspace unavailable" description={decision.message} /><Button variant="outline" onClick={onLogout} disabled={busy}>Sign out</Button></CardContent></Card></main>}
    >
      <AppShell
        brand={<span className="font-bold text-emerald-700">Mana</span>}
        portalName={portalName}
        activeItemId={activeItemId}
        navGroups={navGroups}
        onNavigate={navigate}
        headerActions={
          <div className="flex items-center gap-2">
            {moduleState ? <Badge variant="success">{moduleState.planCode} · {moduleState.enabledModules.length} modules</Badge> : <Badge variant="success">Education workspace</Badge>}
            <Button variant="outline" size="sm" onClick={onLogout} disabled={busy}>Sign out</Button>
          </div>
        }
      >
        {activeItemId === 'institutions' ? (
          <EducationInstitutionsPage selectedId={selectedInstitutionId} onSelect={setSelectedInstitutionId} />
        ) : activeItemId === 'admissions' ? (
          <EducationAdmissionsPage institutionId={selectedInstitutionId} />
        ) : activeItemId === 'students' ? (
          <EducationStudentsPage institutionId={selectedInstitutionId} />
        ) : activeItemId === 'attendance' ? (
          <EducationAttendancePage institutionId={selectedInstitutionId} />
        ) : activeItemId === 'academics' ? (
          <EducationAcademicsPage institutionId={selectedInstitutionId} />
        ) : activeItemId === 'exams' ? (
          <EducationExamsLmsPage institutionId={selectedInstitutionId} mode="exams" />
        ) : activeItemId === 'lms' ? (
          <EducationExamsLmsPage institutionId={selectedInstitutionId} mode="lms" />
        ) : activeItemId === 'finance' ? (
          <EducationFinanceHrPage institutionId={selectedInstitutionId} mode="finance" />
        ) : activeItemId === 'hr' ? (
          <EducationFinanceHrPage institutionId={selectedInstitutionId} mode="hr" />
        ) : activeItemId === 'campus-full' ? (
          <EducationCampusOpsFullPage institutionId={selectedInstitutionId} mode="campus" />
        ) : activeItemId === 'welfare' ? (
          <EducationCampusOpsFullPage institutionId={selectedInstitutionId} mode="welfare" />
        ) : activeItemId === 'campus-ops' ? (
          <EducationCampusOpsPage institutionId={selectedInstitutionId} />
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
            resolveLink={(href) => href}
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
          <>
            <PageHeader title={portalName} description="Unified Multi-School ERP workspace for institutions, teachers, parents, and students." />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Account" value={user.fullName || user.email || user.userId} />
              <StatCard label="Community" value={user.communityName || (user.communityId ? `Community #${user.communityId}` : 'Not selected')} />
              <StatCard label="Selected Institution" value={selectedInstitutionId ? `#${selectedInstitutionId}` : 'None selected'} />
              <StatCard label="Active Modules" value={moduleState ? `${moduleState.enabledModules.length} / ${moduleState.allModules.length}` : 'All Ready'} helper={moduleState ? `Plan: ${moduleState.planName}` : user.status || 'Active'} />
            </div>
            <Card className="mt-6">
              <CardContent className="space-y-4 p-6">
                <h2 className="font-semibold">School ERP Launchpad</h2>
                <p className="text-sm text-slate-600">Select or register a school/college under Institutions, manage admissions & students, run exams, LMS, fees, campus operations, and configure dynamic SaaS modules & white-label microsites.</p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => navigate({ href: '/institutions' })}>Manage institutions</Button>
                  <Button size="sm" variant="outline" onClick={() => navigate({ href: '/admissions' })}>Admissions CRM</Button>
                  <Button size="sm" variant="outline" onClick={() => navigate({ href: '/students' })}>Student directory</Button>
                  <Button size="sm" variant="outline" onClick={() => navigate({ href: '/academics' })}>Academics & courses</Button>
                  <Button size="sm" variant="outline" onClick={() => navigate({ href: '/exams' })}>Exams & Holistic Cards</Button>
                  <Button size="sm" variant="outline" onClick={() => navigate({ href: '/finance' })}>Fees & Finance</Button>
                  <Button size="sm" variant="outline" onClick={() => navigate({ href: '/rbac' })}>Roles & Permissions</Button>
                  <Button size="sm" variant="outline" onClick={() => navigate({ href: '/settings' })}>Modules & Branding</Button>
                  <Button size="sm" variant="outline" onClick={() => navigate({ href: '/academy' })}>Community Academy</Button>
                </div>
                <div className="flex flex-wrap gap-2 border-t pt-3">
                  <Button size="sm" variant="outline" onClick={() => navigate({ href: '/teacher' })}>Open Teacher Portal</Button>
                  <Button size="sm" variant="outline" onClick={() => navigate({ href: '/parent' })}>Open Parent Portal</Button>
                  <Button size="sm" variant="outline" onClick={() => navigate({ href: '/student' })}>Open Student Portal</Button>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </AppShell>
    </PortalAccessProvider>
  );
}

export default function App() {
  const [session, setSession] = useState<Session>({ status: 'loading' });
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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
    setSession({ status: 'signed-out' });
    setBusy(false);
  }

  if (session.status === 'loading') return <main className="grid min-h-screen place-items-center"><Spinner label="Checking your Mana session" /></main>;
  if (session.status === 'error') return <main className="mx-auto grid min-h-screen max-w-xl place-items-center p-6"><Card><CardContent className="space-y-4 p-6"><PageHeader title="Could not verify your session" description={session.message} /><Button onClick={() => window.location.reload()}>Try again</Button></CardContent></Card></main>;
  if (session.status === 'signed-out') {
    return (
      <main className="mx-auto grid min-h-screen max-w-md place-items-center p-6">
        <Card className="w-full">
          <CardContent className="space-y-5 p-6">
            <PageHeader title="Sign in to Mana" description="Use your Mana account to open the Schools & Colleges portal." />
            <form className="space-y-4" onSubmit={handleLogin}>
              <label className="block space-y-1.5 text-sm font-medium">Email or mobile number<Input autoComplete="username" required value={identifier} onChange={(e) => setIdentifier(e.target.value)} /></label>
              <label className="block space-y-1.5 text-sm font-medium">Password<Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
              {error ? <NotificationBanner variant="error">{error}</NotificationBanner> : null}
              <Button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
            </form>
          </CardContent>
        </Card>
      </main>
    );
  }

  return <EducationWorkspace user={session.user} onLogout={handleLogout} busy={busy} />;
}
