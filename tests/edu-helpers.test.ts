import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canAccessEducationItem,
  canAdminEducationAcademy,
  canManageEducationInstitutions,
  errorText,
  isEducationModuleEnabled,
  numOf,
  resolveAcademyTab,
  resolveEducationRoute,
  textOf,
} from '../src/lib/eduHelpers.ts';

describe('education data helpers', () => {
  it('textOf returns the first non-blank value or em dash', () => {
    assert.equal(textOf(null, 'name'), '—');
    assert.equal(textOf({ title: '  ', name: 'Maths' }, 'title', 'name'), 'Maths');
    assert.equal(textOf({ count: 0 }, 'count'), '0');
    assert.equal(textOf({ title: '' }, 'title'), '—');
  });

  it('numOf parses finite numbers and rejects invalid values', () => {
    assert.equal(numOf(undefined, 'score'), 0);
    assert.equal(numOf({ score: '42.5' }, 'score'), 42.5);
    assert.equal(numOf({ a: Number.NaN, b: Number.POSITIVE_INFINITY, c: '7' }, 'a', 'b', 'c'), 7);
    assert.equal(numOf({ score: '  ' }, 'score'), 0);
  });

  it('errorText extracts Error messages and uses fallback otherwise', () => {
    assert.equal(errorText(new Error('Boom')), 'Boom');
    assert.equal(errorText('raw', 'Fallback'), 'Fallback');
  });
});

describe('education routing, modules, and RBAC', () => {
  it('maps core, analytics, and academy routes safely', () => {
    assert.equal(resolveEducationRoute('/teacher'), 'teacher-portal');
    assert.equal(resolveEducationRoute('/analytics/fees'), 'analytics');
    assert.equal(resolveEducationRoute('/academy/admin'), 'academy-admin');
    assert.equal(resolveEducationRoute('/academy/my-learning'), 'academy');
    assert.equal(resolveEducationRoute('/unknown'), 'overview');
    assert.equal(resolveAcademyTab('/academy/my-learning'), 'my-learning');
    assert.equal(resolveAcademyTab('/academy/teaching'), 'teaching');
    assert.equal(resolveAcademyTab('/academy'), 'catalog');
  });

  it('gates modules only when an entitlement list is loaded', () => {
    assert.equal(isEducationModuleEnabled('EXAMS', null), true);
    assert.equal(isEducationModuleEnabled('EXAMS', ['LMS']), false);
    assert.equal(isEducationModuleEnabled('EXAMS', ['EXAMS', 'LMS']), true);
  });

  it('restricts Academy Governance to community/platform admin roles matching backend', () => {
    assert.equal(canAdminEducationAcademy({ role: 'ROLE_ADMIN' }), true);
    assert.equal(canAdminEducationAcademy({ roles: ['COMMUNITY_ADMIN'] }), true);
    assert.equal(canAdminEducationAcademy({ roles: ['SUPER_ADMIN'] }), true);
    assert.equal(canAdminEducationAcademy({ role: 'ROLE_EDUCATION_ADMIN' }), false);
    assert.equal(canAdminEducationAcademy({ role: 'PRINCIPAL', permissions: ['Manage Education'] }), false);
    assert.equal(canAdminEducationAcademy({ roles: ['USER'], permissions: ['Manage Education'] }), false);
    assert.equal(canAdminEducationAcademy({ roles: ['STUDENT', 'PARENT'], permissions: ['View Courses'] }), false);
  });

  it('scopes School ERP workspaces cleanly for TEACHER, ACCOUNTANT, PARENT, and STUDENT', () => {
    const teacher = { roles: ['TEACHER', 'USER'] };
    const parent = { roles: ['PARENT', 'USER'] };
    const student = { roles: ['STUDENT', 'USER'] };
    const accountant = { roles: ['ACCOUNTANT', 'USER'] };
    const principal = { roles: ['PRINCIPAL', 'USER'] };

    assert.equal(canManageEducationInstitutions(teacher), false);
    assert.equal(canManageEducationInstitutions(parent), false);
    assert.equal(canManageEducationInstitutions(student), false);
    assert.equal(canManageEducationInstitutions(principal), true);

    assert.equal(canAccessEducationItem(teacher, 'teacher-portal'), true);
    assert.equal(canAccessEducationItem(teacher, 'academics'), true);
    assert.equal(canAccessEducationItem(teacher, 'finance'), false);
    assert.equal(canAccessEducationItem(teacher, 'rbac'), false);
    assert.equal(canAccessEducationItem(teacher, 'parent-portal'), false);

    assert.equal(canAccessEducationItem(parent, 'parent-portal'), true);
    assert.equal(canAccessEducationItem(parent, 'analytics'), true);
    assert.equal(canAccessEducationItem(parent, 'teacher-portal'), false);
    assert.equal(canAccessEducationItem(parent, 'institutions'), false);
    assert.equal(canAccessEducationItem(parent, 'finance'), false);

    assert.equal(canAccessEducationItem(student, 'student-portal'), true);
    assert.equal(canAccessEducationItem(student, 'academy'), true);
    assert.equal(canAccessEducationItem(student, 'parent-portal'), false);
    assert.equal(canAccessEducationItem(student, 'admissions'), false);

    assert.equal(canAccessEducationItem(accountant, 'finance'), true);
    assert.equal(canAccessEducationItem(accountant, 'hr'), true);
    assert.equal(canAccessEducationItem(accountant, 'admissions'), false);
  });
});
