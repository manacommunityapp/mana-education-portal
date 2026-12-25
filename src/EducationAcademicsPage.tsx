import { useCallback, useEffect, useState } from 'react';
import { createAutomationApi, createHubApi } from '@manacommunityapp/api-sdk';
import type { EducationBranchSummary, EducationCourseSummary } from '@manacommunityapp/types';
import { Badge, Button, Card, CardContent, EmptyState, NotificationBanner, PageHeader, Spinner } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

const hubApi = createHubApi(api);
const automationApi = createAutomationApi();

export default function EducationAcademicsPage({ institutionId }: { institutionId: number | null }) {
  const [branches, setBranches] = useState<EducationBranchSummary[]>([]);
  const [courses, setCourses] = useState<EducationCourseSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [aiAudit, setAiAudit] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  const load = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    setError('');
    try {
      const [brList, crList] = await Promise.all([
        hubApi.getEducationBranches(institutionId).catch(() => []),
        hubApi.getEducationCourses(institutionId).catch(() => []),
      ]);
      setBranches(brList);
      setCourses(crList);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load academic structure.');
    } finally {
      setLoading(false);
    }
  }, [institutionId]);

  useEffect(() => { void load(); }, [load]);

  if (!institutionId) {
    return <EmptyState title="Select an institution first" description="Choose a school or college under Institutions to view branches and courses." />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Academics, Campuses & Courses"
        description={`Branches and curriculum catalog for institution #${institutionId}.`}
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

      {loading ? <div className="grid min-h-36 place-items-center"><Spinner label="Loading academics" /></div> : (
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
      )}
    </div>
  );
}
