export type EduLikeRecord = Record<string, unknown>;

export function textOf(row: EduLikeRecord | null | undefined, ...keys: string[]): string {
  if (!row) return '—';
  for (const key of keys) {
    const val = row[key];
    if (val !== undefined && val !== null && String(val).trim() !== '') return String(val);
  }
  return '—';
}

export function numOf(row: EduLikeRecord | null | undefined, ...keys: string[]): number {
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

const EDUCATION_ROUTE_MAP: Record<string, string> = {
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

export function resolveEducationRoute(pathname: string): string {
  if (pathname === '/analytics' || pathname.startsWith('/analytics/')) return 'analytics';
  if (Object.hasOwn(EDUCATION_ROUTE_MAP, pathname)) return EDUCATION_ROUTE_MAP[pathname];
  if (pathname.startsWith('/academy')) return 'academy';
  return 'overview';
}

export function resolveAcademyTab(pathname: string): 'my-learning' | 'teaching' | 'catalog' {
  if (pathname === '/academy/my-learning') return 'my-learning';
  if (pathname === '/academy/teaching') return 'teaching';
  return 'catalog';
}

export function isEducationModuleEnabled(code: string | undefined, enabledModules: readonly string[] | null | undefined): boolean {
  if (!code || !enabledModules) return true;
  return enabledModules.includes(code);
}

// Matches backend AcademyController ADMIN_ROLE: hasAnyRole('ADMIN','SUPER_ADMIN','COMMUNITY_ADMIN').
// Community Academy is society-wide governance, so school-scoped roles (EDUCATION_ADMIN, PRINCIPAL)
// and 'Manage Education' permission must not unlock /academy/admin.
const ACADEMY_ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN', 'COMMUNITY_ADMIN'];
const EDUCATION_ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN', 'COMMUNITY_ADMIN', 'EDUCATION_ADMIN', 'PRINCIPAL'];

const TEACHER_ALLOWED_ITEMS = new Set([
  'overview', 'teacher-portal', 'institutions', 'attendance', 'academics',
  'exams', 'lms', 'welfare', 'communication', 'academy', 'analytics',
]);
const ACCOUNTANT_ALLOWED_ITEMS = new Set([
  'overview', 'institutions', 'finance', 'hr', 'reports', 'academy', 'analytics',
]);
const PARENT_ALLOWED_ITEMS = new Set(['overview', 'parent-portal', 'academy', 'analytics']);
const STUDENT_ALLOWED_ITEMS = new Set(['overview', 'student-portal', 'academy', 'analytics']);
const VIEWER_FALLBACK_ITEMS = new Set(['overview', 'academy', 'analytics']);

export type EduAccessSubject = {
  role?: string | null;
  roles?: readonly string[] | null;
  permissions?: readonly string[] | null;
};

function normalizedRoles(user: EduAccessSubject): string[] {
  const rawRoles = user.roles?.length ? user.roles : user.role ? user.role.split(',') : [];
  return rawRoles.map((r) => r.trim().toUpperCase().replace(/^ROLE_/, '')).filter(Boolean);
}

export function canAdminEducationAcademy(user: EduAccessSubject): boolean {
  return normalizedRoles(user).some((r) => ACADEMY_ADMIN_ROLES.includes(r));
}

export function canManageEducationInstitutions(user: EduAccessSubject): boolean {
  const roles = normalizedRoles(user);
  if (roles.some((r) => EDUCATION_ADMIN_ROLES.includes(r))) return true;
  return (user.permissions ?? []).some((p) => p.trim().toLowerCase() === 'manage education');
}

export function canAccessEducationItem(user: EduAccessSubject, itemId: string): boolean {
  if (itemId === 'academy-admin') return canAdminEducationAcademy(user);
  if (itemId === 'overview') return true;
  if (canManageEducationInstitutions(user)) return true;

  const roles = normalizedRoles(user);
  const allowed = new Set<string>();
  if (roles.includes('TEACHER')) TEACHER_ALLOWED_ITEMS.forEach((id) => allowed.add(id));
  if (roles.includes('ACCOUNTANT')) ACCOUNTANT_ALLOWED_ITEMS.forEach((id) => allowed.add(id));
  if (roles.includes('PARENT')) PARENT_ALLOWED_ITEMS.forEach((id) => allowed.add(id));
  if (roles.includes('STUDENT')) STUDENT_ALLOWED_ITEMS.forEach((id) => allowed.add(id));

  if (allowed.size === 0) return VIEWER_FALLBACK_ITEMS.has(itemId);
  return allowed.has(itemId);
}
