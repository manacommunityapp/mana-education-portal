import { useEffect, useState, type FormEvent } from 'react';
import { getPortalAccessRule } from '@manacommunityapp/auth-sdk';
import { PortalAccessProvider } from '@manacommunityapp/auth-sdk/react';
import { createAuthApi, ManaApiError, type StoredUser } from '@manacommunityapp/api-sdk';
import { AppShell, Badge, Button, Card, CardContent, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';
import EducationInstitutionsPage from './EducationInstitutionsPage';
import EducationStudentsPage from './EducationStudentsPage';
import EducationAcademicsPage from './EducationAcademicsPage';
import { EducationAcademyAdminPage, EducationAcademyPage } from './EducationAcademyPage';
import EducationCampusOpsPage from './EducationCampusOpsPage';
import './index.css';

const portalName = 'Mana Education Portal';
const portalId = 'education' as const;
const auth = createAuthApi(api);
const accessRule = getPortalAccessRule(portalId);

const baseNavItems = [
  { id: 'overview', label: 'Overview', href: '/' },
  { id: 'institutions', label: 'Institutions', href: '/institutions' },
  { id: 'students', label: 'Students', href: '/students' },
  { id: 'academics', label: 'Academics & Courses', href: '/academics' },
  { id: 'campus-ops', label: 'Fees, Discipline & Bus', href: '/campus-ops' },
  { id: 'academy', label: 'Community Academy', href: '/academy' },
];

type Session = { status: 'loading' } | { status: 'signed-out' } | { status: 'ready'; user: StoredUser } | { status: 'error'; message: string };
function errorMessage(error: unknown): string { return error instanceof Error ? error.message : 'Something went wrong. Please try again.'; }

function EducationWorkspace({ user, onLogout, busy }: { user: StoredUser; onLogout(): void; busy: boolean }) {
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<number | null>(null);
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const sync = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  function navigate(item: { href?: string }) {
    if (!item.href) return;
    window.history.pushState(null, '', item.href);
    setPathname(item.href);
  }

  const roles = (user.roles?.length ? user.roles : user.role ? user.role.split(',') : []).map((r) => r.trim().toUpperCase().replace(/^ROLE_/, ''));
  const canAdminAcademy = roles.some((r) => ['SUPER_ADMIN', 'ADMIN', 'COMMUNITY_ADMIN', 'SOCIETY_ADMIN', 'EDUCATION_ADMIN'].includes(r))
    || (user.permissions?.some((p) => ['Manage Education', 'View Admin', 'Manage Communities'].includes(p)) ?? false);
  const navGroups = [{
    id: 'campus',
    title: 'Schools, Colleges & Academy',
    items: canAdminAcademy
      ? [...baseNavItems, { id: 'academy-admin', label: 'Academy Governance', href: '/academy/admin' }]
      : baseNavItems,
  }];

  const activeItemId = pathname === '/institutions'
    ? 'institutions'
    : pathname === '/students'
      ? 'students'
      : pathname === '/academics'
        ? 'academics'
        : pathname === '/campus-ops'
          ? 'campus-ops'
        : pathname === '/academy/admin'
          ? 'academy-admin'
          : pathname.startsWith('/academy')
            ? 'academy'
            : 'overview';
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
        headerActions={<div className="flex items-center gap-3"><Badge variant="success">Education workspace</Badge><Button variant="outline" size="sm" onClick={onLogout} disabled={busy}>Sign out</Button></div>}
      >
        {activeItemId === 'institutions' ? (
          <EducationInstitutionsPage selectedId={selectedInstitutionId} onSelect={setSelectedInstitutionId} />
        ) : activeItemId === 'students' ? (
          <EducationStudentsPage institutionId={selectedInstitutionId} />
        ) : activeItemId === 'academics' ? (
          <EducationAcademicsPage institutionId={selectedInstitutionId} />
        ) : activeItemId === 'campus-ops' ? (
          <EducationCampusOpsPage institutionId={selectedInstitutionId} />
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
            <PageHeader title={portalName} description="Unified web workspace for schools, colleges, faculty, students, and parents." />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Account" value={user.fullName || user.email || user.userId} />
              <StatCard label="Community" value={user.communityName || (user.communityId ? `Community #${user.communityId}` : 'Not selected')} />
              <StatCard label="Selected Institution" value={selectedInstitutionId ? `#${selectedInstitutionId}` : 'None selected'} />
              <StatCard label="Status" value={user.status || 'Active'} />
            </div>
            <Card className="mt-6">
              <CardContent className="space-y-3 p-6">
                <h2 className="font-semibold">Campus operations</h2>
                <p className="text-sm text-slate-600">Select or register a school/college under Institutions, manage student admissions, and browse academic branches and courses.</p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => navigate({ href: '/institutions' })}>Manage institutions</Button>
                  <Button size="sm" variant="outline" onClick={() => navigate({ href: '/students' })}>Student directory</Button>
                  <Button size="sm" variant="outline" onClick={() => navigate({ href: '/academics' })}>Academics & courses</Button>
                  <Button size="sm" variant="outline" onClick={() => navigate({ href: '/academy' })}>Community Academy</Button>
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
