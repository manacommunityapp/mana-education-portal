import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  currentYearId, importRows, installmentPlan, job, loadJobs, loadProblems, localMoment, numberedAnswers, outstandingAmount, personName, pickInstitution, sectionScope, startingClass,
} from '../src/lib/eduForms.ts';

const ok: PromiseSettledResult<unknown> = { status: 'fulfilled', value: [] };
const no = (message: string): PromiseSettledResult<unknown> => ({ status: 'rejected', reason: new Error(message) });

describe('failed loads', () => {
  it('says nothing when everything loaded, even when it is all empty', () => {
    assert.equal(loadProblems([ok, ok], ['dues', 'expenses']), '');
  });

  it('names what is missing and groups it by reason', () => {
    assert.equal(
      loadProblems([no('Not verified'), ok, no('Not verified'), no('Link HR first.')], ['dues', 'expenses', 'payroll', 'vacancies']),
      'Could not load dues, payroll: Not verified. Could not load vacancies: Link HR first.',
    );
  });

  it('explains a feature the server does not have, without its address', () => {
    assert.equal(loadProblems([no('No endpoint found for GET /api/x.')], ['sync runs']), 'Could not load sync runs: this feature is not switched on here.');
  });
});

describe('school records', () => {
  it('reads names however the server spells them', () => {
    assert.equal(personName({ given_name: 'QA', family_name: 'Pupil' }), 'QA Pupil');
    assert.equal(personName({ givenName: 'QA', familyName: null }), 'QA');
    assert.equal(personName({ full_name: ' ' }, 'Student #4'), 'Student #4');
  });

  it('reopens the remembered school only while the person belongs to it', () => {
    assert.equal(pickInstitution([4, 7], 7), 7);
    assert.equal(pickInstitution([4, 7], 9), 4);
    assert.equal(pickInstitution([], 9), null);
  });

  it('prefers the active year', () => {
    assert.equal(currentYearId([{ id: 3, status: 'PLANNED' }, { id: 2, status: 'ACTIVE' }]), 2);
    assert.equal(currentYearId([{ id: 3, status: 'PLANNED' }]), 3);
    assert.equal(currentYearId([]), 0);
  });

  it('takes branch and year from the section, and refuses an incomplete one', () => {
    assert.deepEqual(sectionScope({ id: 1, branch_id: 5, academic_year_id: 9 }), { sectionId: 1, branchId: 5, academicYearId: 9 });
    assert.equal(sectionScope({ id: 1, branch_id: 5 }), null);
    assert.equal(sectionScope(undefined), null);
  });

  it('works out what is still owed', () => {
    assert.equal(outstandingAmount({ net_amount: '100.30', paid_amount: '0.10' }), 100.2);
    assert.equal(outstandingAmount({ net_amount: 5, paid_amount: 8 }), 0);
  });
});

describe('form input', () => {
  it('numbers answers and keeps the place of a blank one', () => {
    assert.deepEqual(numberedAnswers('a, ,C'), { 1: 'A', 3: 'C' });
    assert.deepEqual(numberedAnswers(' '), {});
  });

  it('turns a local time into the exact moment', () => {
    assert.equal(localMoment('2027-01-05T10:00'), new Date(2027, 0, 5, 10).toISOString());
    assert.throws(() => localMoment(''), /valid date/);
  });

  it('fills in the campus and names the row that is wrong', () => {
    assert.deepEqual(importRows('[{"givenName":"A","admissionNumber":"1"},{"givenName":"B","admissionNumber":"2","branchId":8}]', 5), [
      { givenName: 'A', admissionNumber: '1', branchId: 5 }, { givenName: 'B', admissionNumber: '2', branchId: 8 },
    ]);
    assert.throws(() => importRows('[{"givenName":"A","admissionNumber":"1"},{"givenName":"B"}]', 5), /Row 2 has no admissionNumber/);
    assert.throws(() => importRows('{}', 5), /at least one student/);
    assert.throws(() => importRows('nope', 5), /not valid JSON/);
  });
});

describe('page loading', () => {
  it('shows what loaded, clears what failed and names it', async () => {
    let dues = ['old'];
    let years = ['old'];
    const problem = await loadJobs([
      job('fee dues', Promise.reject<string[]>(new Error('Not allowed')), (rows) => { dues = rows; }, []),
      job('years', Promise.resolve(['2026']), (rows) => { years = rows; }, []),
    ]);
    assert.equal(problem, 'Could not load fee dues: Not allowed.');
    assert.deepEqual([dues, years], [[], ['2026']]);
  });
});

describe('installments', () => {
  it('always add up to exactly 100', () => {
    for (const parts of [1, 2, 3, 4, 6, 7, 12]) {
      const total = installmentPlan(parts, '2026-06-15', 1).reduce((sum, item) => sum + Math.round(item.percentage * 100), 0);
      assert.equal(total, 10_000);
    }
  });

  it('keep the day, or use the last day of a short month', () => {
    assert.deepEqual(installmentPlan(3, '2026-12-31', 2).map((item) => item.dueDate), ['2026-12-31', '2027-02-28', '2027-04-30']);
    assert.equal(installmentPlan(1, '2026-06-15', 3)[0].name, 'Full payment');
  });
});

describe('the class a page opens on', () => {
  const sections = [{ id: 2 }, { id: 1 }];
  const courses = [{ id: 9 }, { id: 5 }];
  const allocations = [{ teacher_user_id: 7, section_id: 2, course_id: 9, active: false }, { teacher_user_id: 7, section_id: 1, course_id: 5 }];

  it('is the teacher\'s own', () => {
    assert.deepEqual(startingClass(sections, courses, allocations, 7), { sectionId: 1, courseId: 5 });
  });

  it('is the first in the school for everyone else', () => {
    assert.deepEqual(startingClass(sections, courses, allocations, null), { sectionId: 2, courseId: 9 });
    assert.deepEqual(startingClass([], [], [], 7), { sectionId: 0, courseId: 0 });
  });
});
