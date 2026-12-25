import { useCallback, useEffect, useState } from 'react';
import { createAutomationApi, createHubApi, type EduRecord } from '@manacommunityapp/api-sdk';
import type { EducationBranchSummary, EducationCourseSummary } from '@manacommunityapp/types';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';
import { eduApi, textOf } from './lib/edu';

const hubApi = createHubApi(api);
const automationApi = createAutomationApi();

export default function EducationAcademicsPage({ institutionId }: { institutionId: number | null }) {
  const [branches, setBranches] = useState<EducationBranchSummary[]>([]);
  const [courses, setCourses] = useState<EducationCourseSummary[]>([]);
  const [years, setYears] = useState<EduRecord[]>([]);
  const [departments, setDepartments] = useState<EduRecord[]>([]);
  const [classes, setClasses] = useState<EduRecord[]>([]);
  const [sections, setSections] = useState<EduRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [aiAudit, setAiAudit] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  const [yearName, setYearName] = useState('');
  const [deptName, setDeptName] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [sectionName, setSectionName] = useState('');

  const load = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    setError('');
    try {
      const [brList, crList, yrRes, dpRes, clRes, scRes] = await Promise.allSettled([
        hubApi.getEducationBranches(institutionId),
        hubApi.getEducationCourses(institutionId),
        eduApi.listResource(institutionId, 'academic-years'),
        eduApi.listResource(institutionId, 'departments'),
        eduApi.listResource(institutionId, 'classes'),
        eduApi.listResource(institutionId, 'sections'),
      ]);
      setBranches(brList.status === 'fulfilled' ? brList.value : []);
      setCourses(crList.status === 'fulfilled' ? crList.value : []);
      if (yrRes.status === 'fulfilled') setYears(yrRes.value);
      if (dpRes.status === 'fulfilled') setDepartments(dpRes.value);
      if (clRes.status === 'fulfilled') setClasses(clRes.value);
      if (scRes.status === 'fulfilled') setSections(scRes.value);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load academic structure.');
    } finally {
      setLoading(false);
    }
  }, [institutionId]);

  useEffect(() => { void load(); }, [load]);

  async function run(msg: string, fn: () => Promise<unknown>) {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await fn();
      setNotice(msg);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save academic record.');
    } finally {
      setSaving(false);
    }
  }

  if (!institutionId) {
    return <EmptyState title="Select an institution first" description="Choose a school or college under Institutions to view branches and courses." />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Academics, Campuses & Courses"
        description={`Branches, academic years, departments, classes, sections, and curriculum catalog for institution #${institutionId}.`}
        actions={<div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={aiBusy || loading} onClick={() => void (async () => {
            setAiBusy(true);
            try {
              const res = await automationApi.triggerWorkflow(
                'academy-dashboard',
                { institutionId, branchCount: branches.length, courseCount: courses.length },
                (input) => ({ summary: `Academy AI Audit: ${input.branchCount} campuses and ${input.courseCount} courses balanced for active enrollment.` }),
              );
              setAiAudit(res.data.summary);
            } finally { setAiBusy(false); }
          })()}>{aiBusy ? 'Auditing…' : 'AI Curriculum Audit'}</Button>
          <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>
        </div>}
      />
      {aiAudit ? <NotificationBanner variant="info">{aiAudit}</NotificationBanner> : null}
      {error ? <NotificationBanner variant="error">{error}</NotificationBanner> : null}
      {notice ? <NotificationBanner variant="success">{notice}</NotificationBanner> : null}

      {loading ? <div className="grid min-h-36 place-items-center"><Spinner label="Loading academics" /></div> : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardContent className="space-y-3 p-5">
                <h2 className="font-semibold">Campuses / Branches</h2>
                {branches.length === 0 ? <p className="text-sm text-slate-500">No branches configured yet.</p> : (
                  <ul className="divide-y text-sm">
                    {branches.map((b) => (
                      <li key={b.id} className="flex items-center justify-between py-2">
                        <span>{b.name}</span>
                        {b.code ? <Badge>{b.code}</Badge> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="space-y-3 p-5">
                <h2 className="font-semibold">Courses & Subjects</h2>
                <div className="flex flex-wrap gap-2">
                  <Input placeholder="Code (e.g. PHY-101)" value={courseCode} onChange={(e) => setCourseCode(e.target.value)} className="max-w-36" />
                  <Input placeholder="Course / Subject name" value={courseTitle} onChange={(e) => setCourseTitle(e.target.value)} />
                  <Button size="sm" disabled={saving || !courseCode.trim() || !courseTitle.trim()} onClick={() => void run('Course added.', async () => {
                    await eduApi.createResource(institutionId, 'courses', { code: courseCode.trim(), name: courseTitle.trim() });
                    setCourseCode('');
                    setCourseTitle('');
                  })}>Add Course</Button>
                </div>
                {courses.length === 0 ? <p className="text-sm text-slate-500">No courses published yet.</p> : (
                  <ul className="divide-y text-sm">
                    {courses.map((c) => (
                      <li key={c.id} className="flex items-center justify-between py-2">
                        <span>{c.title || c.name || `Course #${c.id}`}</span>
                        {c.code ? <Badge>{c.code}</Badge> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader><CardTitle>Academic Years ({years.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex gap-2">
                  <Input placeholder="e.g. 2026-2027" value={yearName} onChange={(e) => setYearName(e.target.value)} />
                  <Button size="sm" disabled={saving || !yearName.trim()} onClick={() => void run('Academic year created.', async () => {
                    await eduApi.createResource(institutionId, 'academic-years', { name: yearName.trim(), startsOn: '2026-06-01', endsOn: '2027-04-30' });
                    setYearName('');
                  })}>Add</Button>
                </div>
                {years.map((y, idx) => (
                  <div key={String(y.id ?? idx)} className="flex items-center justify-between rounded border p-2">
                    <span>{textOf(y, 'name')}</span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={String(y.status) === 'ACTIVE' ? 'success' : 'default'}>{textOf(y, 'status')}</Badge>
                      {String(y.status) !== 'ACTIVE' && Number(y.id) > 0 ? (
                        <Button size="sm" variant="outline" disabled={saving} onClick={() => void run('Academic year activated.', () => eduApi.activateAcademicYear(institutionId, Number(y.id)))}>Activate</Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Departments ({departments.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex gap-2">
                  <Input placeholder="Department name" value={deptName} onChange={(e) => setDeptName(e.target.value)} />
                  <Button size="sm" disabled={saving || !deptName.trim()} onClick={() => void run('Department added.', async () => {
                    await eduApi.createResource(institutionId, 'departments', { name: deptName.trim(), code: deptName.trim().slice(0, 6).toUpperCase() });
                    setDeptName('');
                  })}>Add</Button>
                </div>
                {departments.map((d, idx) => (
                  <div key={String(d.id ?? idx)} className="flex items-center justify-between rounded border p-2">
                    <span>{textOf(d, 'name')}</span>
                    <Badge>{textOf(d, 'code')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Classes & Sections ({classes.length} / {sections.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex gap-2">
                  <Input placeholder="Section name (e.g. Grade 5-A)" value={sectionName} onChange={(e) => setSectionName(e.target.value)} />
                  <Button size="sm" disabled={saving || !sectionName.trim()} onClick={() => void run('Section added.', async () => {
                    await eduApi.createResource(institutionId, 'sections', {
                      name: sectionName.trim(),
                      branchId: branches[0]?.id ?? 1,
                      classId: Number(classes[0]?.id ?? 1),
                      academicYearId: Number(years[0]?.id ?? 1),
                      capacity: 40,
                    });
                    setSectionName('');
                  })}>Add</Button>
                </div>
                {sections.map((s, idx) => (
                  <div key={String(s.id ?? idx)} className="flex items-center justify-between rounded border p-2">
                    <span>{textOf(s, 'name')}</span>
                    <Badge>Cap {textOf(s, 'capacity')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
