import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { getPortalAccessRule } from '@manacommunityapp/auth-sdk';
import { PortalAccessProvider } from '@manacommunityapp/auth-sdk/react';
import { createAnalyticsHubApi, createAuthApi, createMyAccessApi, ManaApiError, type EducationModuleState, type StoredUser } from '@manacommunityapp/api-sdk';
import { AppShell, AuthPanel, Badge, Button, Card, CardContent, MyAccessView, NotificationBanner, PageHeader, PortalAnalyticsHubView, Spinner, StatCard, UserProfileMenu } from '@manacommunityapp/ui-kit';
import { api, onUnauthorized } from './lib/api';
import { eduApi } from './lib/edu';
import { canAccessEducationItem, canAdminEducationAcademy, canManageEducationInstitutions, isEducationModuleEnabled, resolveAcademyTab, resolveEducationRoute } from './lib/eduHelpers';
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
const myAccess = createMyAccessApi(api);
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

  const isModuleEnabled = (code?: string) => isEducationModuleEnabled(code, moduleState?.enabledModules);

  const canAdminAcademy = canAdminEducationAcademy(user);
  const canManageInstitutions = canManageEducationInstitutions(user);

  const rawNavGroups = [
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

  const navGroups = rawNavGroups
    .map((group) => ({ ...group, items: group.items.filter((item) => canAccessEducationItem(user, item.id)) }))
    .filter((group) => group.items.length > 0);

  const activeItemId = resolveEducationRoute(pathname);
  const canAccessActive = canAccessEducationItem(user, activeItemId);
  const academyTab = resolveAcademyTab(pathname);

  return (
    <PortalAccessProvider
      portal={portalId}
      subject={user}
      rule={accessRule}
      fallback={<main className="grid min-h-screen place-items-center"><Spinner label="Verifying education portal access" /></main>}
      denied={(decision) => <main className="mx-auto grid min-h-screen max-w-xl place-items-center p-6"><Card><CardContent className="space-y-4 p-6"><PageHeader title="Education workspace unavailable" description={decision.message} />{decision.reason === 'role_or_permission_required' ? <MyAccessView client={myAccess} /> : null}<Button variant="outline" onClick={onLogout} disabled={busy}>Sign out</Button></CardContent></Card></main>}
    >
      <AppShell
        brand={<span className="font-bold tracking-tight text-white">Mana</span>}
        portalName={portalName}
        sidebarVariant="brand"
        activeItemId={activeItemId}
        navGroups={navGroups}
        onNavigate={navigate}
        headerActions={
          moduleState ? <Badge variant="success">{moduleState.planCode} · {moduleState.enabledModules.length} modules</Badge> : <Badge variant="success">Education workspace</Badge>
        }
        userMenu={
          <UserProfileMenu
            name={user.fullName || user.email || String(user.userId)}
            email={user.email}
            roleLabel={user.role || 'Education'}
            contextLabel={selectedInstitutionId ? `Institution #${selectedInstitutionId}` : (user.communityName || 'Education workspace')}
            onLogout={onLogout}
            busy={busy}
          />
        }
      >
        {activeItemId === 'academy-admin' && !canAdminAcademy ? (
          <PageHeader title="Access unavailable" description="Administrator permission is required to govern Community Academy." />
        ) : !canAccessActive ? (
          <PageHeader title="Access unavailable" description="Your current education role does not have access to this workspace." />
        ) : activeItemId === 'institutions' ? (
          <EducationInstitutionsPage selectedId={selectedInstitutionId} onSelect={setSelectedInstitutionId} canManage={canManageInstitutions} />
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
                  {(
                    [
                      ['institutions', 'Manage institutions', 'primary'],
                      ['admissions', 'Admissions CRM', 'outline'],
                      ['students', 'Student directory', 'outline'],
                      ['academics', 'Academics & courses', 'outline'],
                      ['exams', 'Exams & Holistic Cards', 'outline'],
                      ['finance', 'Fees & Finance', 'outline'],
                      ['rbac', 'Roles & Permissions', 'outline'],
                      ['settings', 'Modules & Branding', 'outline'],
                      ['academy', 'Community Academy', 'outline'],
                      ['analytics', 'Analytics Hub', 'outline'],
                      ['teacher-portal', 'Open Teacher Portal', 'outline'],
                      ['parent-portal', 'Open Parent Portal', 'outline'],
                      ['student-portal', 'Open Student Portal', 'outline'],
                    ] as const
                  )
                    .filter(([id]) => canAccessEducationItem(user, id))
                    .map(([id, label, variant]) => (
                      <Button
                        key={id}
                        size="sm"
                        variant={variant}
                        onClick={() => navigate({ href: id === 'teacher-portal' ? '/teacher' : id === 'parent-portal' ? '/parent' : id === 'student-portal' ? '/student' : `/${id}` })}
                      >
                        {label}
                      </Button>
                    ))}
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
