import { useCallback, useEffect, useState } from 'react';
import { createAutomationApi, createHubApi, createNodApi, NOD_PORTAL_PROFILES, type EduRecord } from '@manacommunityapp/api-sdk';
import type { EducationBranchSummary, EducationCourseSummary } from '@manacommunityapp/types';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NodControlPanel, NotificationBanner, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';
import { eduApi, textOf } from './lib/edu';
import { currentYearId, loadProblems, sectionScope } from './lib/eduForms';
import { LoadProblem, Pick, staffLabel, staffRows } from './components/fields';

const hubApi = createHubApi(api);
const automationApi = createAutomationApi();
const nodApi = createNodApi({ portal: 'education' });
const nodProfile = NOD_PORTAL_PROFILES.education;

export default function EducationAcademicsPage({ institutionId, canManage = true }: { institutionId: number | null; canManage?: boolean }) {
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
  const [sectionClassId, setSectionClassId] = useState(0);
  const [sectionYearId, setSectionYearId] = useState(0);
  const [sectionCapacity, setSectionCapacity] = useState('40');
  const [className, setClassName] = useState('');
  const [classCode, setClassCode] = useState('');
  const [classGrade, setClassGrade] = useState('');
  const [classBranchId, setClassBranchId] = useState(0);
  const [yearStart, setYearStart] = useState('');
  const [yearEnd, setYearEnd] = useState('');
  const [members, setMembers] = useState<EduRecord[]>([]);
  const [allocations, setAllocations] = useState<EduRecord[]>([]);
  const [teacherId, setTeacherId] = useState(0);
  const [teachSectionId, setTeachSectionId] = useState(0);
  const [teachCourseId, setTeachCourseId] = useState(0);
  const [problem, setProblem] = useState('');

  const load = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    setError('');
    try {
      const results = await Promise.allSettled([
        hubApi.getEducationBranches(institutionId),
        hubApi.getEducationCourses(institutionId),
        eduApi.listResource(institutionId, 'academic-years'),
        eduApi.listResource(institutionId, 'departments'),
        eduApi.listResource(institutionId, 'classes'),
        eduApi.listResource(institutionId, 'sections'),
        eduApi.listResource(institutionId, 'teacher-allocations'),
        canManage ? eduApi.listAccessMembers(institutionId) : Promise.resolve([]),
      ]);
      const [brList, crList, yrRes, dpRes, clRes, scRes, alRes, mbRes] = results;
      setProblem(loadProblems(results, ['campuses', 'courses', 'academic years', 'departments', 'classes', 'sections', 'teacher assignments', 'staff']));
      if (alRes.status === 'fulfilled') setAllocations(alRes.value);
      if (mbRes.status === 'fulfilled') setMembers(mbRes.value);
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
  }, [institutionId, canManage]);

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

  const teachers = staffRows(members.filter((m) => Array.isArray(m.roles) && m.roles.some((role) => role === 'TEACHER' || role === 'CLASS_TEACHER')));
  const nameById = (rows: EduRecord[], id: unknown) => textOf(rows.find((row) => Number(row.id) === Number(id)), 'name');
  const classId = sectionClassId || Number(classes[0]?.id ?? 0);
  const yearId = sectionYearId || currentYearId(years);
  const branchId = classBranchId || Number(branches[0]?.id ?? 0);
  const branchRows = branches as unknown as EduRecord[];
  const courseRows = courses as unknown as EduRecord[];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Academics, Campuses & Courses"
        description={`Branches, academic years, departments, classes, sections, and curriculum catalog for institution #${institutionId}.`}
        actions={<div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={aiBusy || loading} onClick={() => void (async () => {
            setAiBusy(true);
            try {
              const res = await automationApi.triggerWorkflow<object, { summary: string }>(
                'academy-dashboard',
                { institutionId, branchCount: branches.length, courseCount: courses.length },
              );
              setAiAudit(res.status === 'success' ? res.data.summary : 'The AI curriculum audit is not available right now, so nothing was checked.');
            } finally { setAiBusy(false); }
          })()}>{aiBusy ? 'Auditing…' : 'AI Curriculum Audit'}</Button>
          <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>
        </div>}
      />
      {aiAudit ? <NotificationBanner variant="info">{aiAudit}</NotificationBanner> : null}
      {error ? <NotificationBanner variant="error">{error}</NotificationBanner> : null}
      {notice ? <NotificationBanner variant="success">{notice}</NotificationBanner> : null}
      <LoadProblem text={problem} />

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
                {canManage ? <div className="flex flex-wrap gap-2">
                  <Input placeholder="Code (e.g. PHY-101)" value={courseCode} onChange={(e) => setCourseCode(e.target.value)} className="max-w-36" />
                  <Input placeholder="Course / Subject name" value={courseTitle} onChange={(e) => setCourseTitle(e.target.value)} />
                  <Button size="sm" disabled={saving || !courseCode.trim() || !courseTitle.trim()} onClick={() => void run('Course added.', async () => {
                    await eduApi.createResource(institutionId, 'courses', { code: courseCode.trim(), name: courseTitle.trim() });
                    setCourseCode('');
                    setCourseTitle('');
                  })}>Add Course</Button>
                </div> : null}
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
                {canManage ? (
                  <div className="space-y-2">
                    <Input placeholder="Name (e.g. 2026-2027)" value={yearName} onChange={(e) => setYearName(e.target.value)} />
                    <div className="grid grid-cols-2 gap-2">
                      <Input type="date" aria-label="Year starts on" value={yearStart} onChange={(e) => setYearStart(e.target.value)} />
                      <Input type="date" aria-label="Year ends on" value={yearEnd} onChange={(e) => setYearEnd(e.target.value)} />
                    </div>
                    <Button size="sm" disabled={saving || !yearName.trim() || !yearStart || !yearEnd} onClick={() => void run('Academic year created.', async () => {
                      await eduApi.createResource(institutionId, 'academic-years', { name: yearName.trim(), startsOn: yearStart, endsOn: yearEnd });
                      setYearName(''); setYearStart(''); setYearEnd('');
                    })}>Add year</Button>
                  </div>
                ) : null}
                {years.map((y, idx) => (
                  <div key={String(y.id ?? idx)} className="flex items-center justify-between rounded border p-2">
                    <span>{textOf(y, 'name')}</span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={String(y.status) === 'ACTIVE' ? 'success' : 'default'}>{textOf(y, 'status')}</Badge>
                      {canManage && String(y.status) !== 'ACTIVE' && Number(y.id) > 0 ? (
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
                {canManage ? <div className="flex gap-2">
                  <Input placeholder="Department name" value={deptName} onChange={(e) => setDeptName(e.target.value)} />
                  <Button size="sm" disabled={saving || !deptName.trim()} onClick={() => void run('Department added.', async () => {
                    await eduApi.createResource(institutionId, 'departments', { name: deptName.trim(), code: deptName.trim().slice(0, 6).toUpperCase() });
                    setDeptName('');
                  })}>Add</Button>
                </div> : null}
                {departments.map((d, idx) => (
                  <div key={String(d.id ?? idx)} className="flex items-center justify-between rounded border p-2">
                    <span>{textOf(d, 'name')}</span>
                    <Badge>{textOf(d, 'code')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Classes ({classes.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {canManage ? (
                  <div className="space-y-2">
                    <Input placeholder="Class name (e.g. Grade 5)" value={className} onChange={(e) => setClassName(e.target.value)} />
                    <div className="grid grid-cols-2 gap-2">
                      <Input placeholder="Code (e.g. G5)" value={classCode} onChange={(e) => setClassCode(e.target.value)} />
                      <Input placeholder="Grade (e.g. 5)" value={classGrade} onChange={(e) => setClassGrade(e.target.value)} />
                    </div>
                    <Pick label="Campus" rows={branchRows} value={branchId} onChange={setClassBranchId} />
                    <Button size="sm" disabled={saving || !className.trim() || !classCode.trim() || !classGrade.trim() || !branchId} onClick={() => void run('Class added.', async () => {
                      await eduApi.createResource(institutionId, 'classes', { name: className.trim(), code: classCode.trim(), gradeLevel: classGrade.trim(), branchId });
                      setClassName(''); setClassCode(''); setClassGrade('');
                    })}>Add class</Button>
                  </div>
                ) : null}
                {classes.map((item, idx) => (
                  <div key={String(item.id ?? idx)} className="flex items-center justify-between rounded border p-2">
                    <span>{textOf(item, 'name')}</span>
                    <Badge>{textOf(item, 'code')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Sections ({sections.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {canManage && classes.length === 0 ? <p className="text-slate-500">Add a class first. Every section belongs to one.</p> : null}
                {canManage && classes.length > 0 ? (
                  <div className="space-y-2">
                    <Input placeholder="Section name (e.g. Grade 5-A)" value={sectionName} onChange={(e) => setSectionName(e.target.value)} />
                    <Pick label="Class" rows={classes} value={classId} onChange={setSectionClassId} />
                    <Pick label="Academic year" rows={years} value={yearId} onChange={setSectionYearId} />
                    <Input type="number" min={1} aria-label="Capacity" placeholder="Capacity" value={sectionCapacity} onChange={(e) => setSectionCapacity(e.target.value)} />
                    <Button size="sm" disabled={saving || !sectionName.trim() || !classId || !yearId} onClick={() => void run('Section added.', async () => {
                      await eduApi.createResource(institutionId, 'sections', {
                        name: sectionName.trim(),
                        classId,
                        branchId: Number(classes.find((item) => Number(item.id) === classId)?.branch_id ?? 0),
                        academicYearId: yearId,
                        capacity: Number(sectionCapacity) || 0,
                      });
                      setSectionName('');
                    })}>Add section</Button>
                  </div>
                ) : null}
                {sections.map((s, idx) => (
                  <div key={String(s.id ?? idx)} className="flex items-center justify-between rounded border p-2">
                    <span>{textOf(s, 'name')}</span>
                    <Badge>Cap {textOf(s, 'capacity')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Teacher assignments ({allocations.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {canManage ? (
                  <div className="space-y-2">
                    <p className="text-slate-600">A teacher can only mark attendance and set work for sections they are assigned to.</p>
                    <Pick label="Teacher" rows={teachers} value={teacherId} onChange={setTeacherId} name={staffLabel} />
                    <Pick label="Section" rows={sections} value={teachSectionId} onChange={setTeachSectionId} />
                    <Pick label="Course" rows={courseRows} value={teachCourseId} onChange={setTeachCourseId} />
                    <Button size="sm" disabled={saving || !teacherId || !teachSectionId || !teachCourseId} onClick={() => void run('Teacher assigned.', async () => {
                      const scope = sectionScope(sections.find((s) => Number(s.id) === teachSectionId));
                      if (!scope) throw new Error('This section has no campus or academic year.');
                      await eduApi.createResource(institutionId, 'teacher-allocations', { ...scope, courseId: teachCourseId, teacherUserId: teacherId });
                      setTeacherId(0);
                    })}>Assign teacher</Button>
                  </div>
                ) : null}
                {allocations.map((item, idx) => {
                  const teacher = teachers.find((row) => Number(row.id) === Number(item.teacher_user_id));
                  return (
                    <div key={String(item.id ?? idx)} className="flex items-center justify-between rounded border p-2">
                      <span>{teacher ? staffLabel(teacher) : `User #${textOf(item, 'teacher_user_id')}`}</span>
                      <Badge>{nameById(sections, item.section_id)} · {nameById(courseRows, item.course_id)}</Badge>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <NodControlPanel
        client={nodApi}
        appId={nodProfile.id}
        portalName={nodProfile.name}
        skillName={nodProfile.skill}
        defaultWorkflow={nodProfile.defaultWorkflows[0]}
        guardrails={nodProfile.guardrails}
      />
    </div>
  );
}
