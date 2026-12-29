import { useCallback, useEffect, useState } from 'react';
import type { EduRecord } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { createEmployer, eduApi, errorText, textOf } from '../lib/edu';
import { job, loadJobs } from '../lib/eduForms';
import { localDate } from '../lib/dates';
import { Field, LoadProblem } from '../components/fields';

type Mode = 'communication' | 'ecosystem' | 'career';

export default function EducationEcosystemCareerPage({ institutionId, mode }: { institutionId: number | null; mode: Mode }) {
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

  const [surveys, setSurveys] = useState<EduRecord[]>([]);
  const [groups, setGroups] = useState<EduRecord[]>([]);
  const [leagues, setLeagues] = useState<EduRecord[]>([]);
  const [events, setEvents] = useState<EduRecord[]>([]);
  const [listings, setListings] = useState<EduRecord[]>([]);
  const [alumni, setAlumni] = useState<EduRecord[]>([]);
  const [jobs, setJobs] = useState<EduRecord[]>([]);
  const [endowments, setEndowments] = useState<EduRecord[]>([]);

  const [surveyTitle, setSurveyTitle] = useState('');
  const [surveyAudience, setSurveyAudience] = useState('PARENTS');
  const [groupName, setGroupName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [jobEmployer, setJobEmployer] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [jobDeadline, setJobDeadline] = useState('');
  const [newEmployers, setNewEmployers] = useState<EduRecord[]>([]);
  const [problem, setProblem] = useState('');

  const load = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    try {
      setProblem(await loadJobs(mode === 'communication'
        ? [
            job('surveys', eduApi.listSurveys(institutionId), setSurveys, []),
            job('parent groups', eduApi.listParentGroups(institutionId), setGroups, []),
          ]
        : mode === 'ecosystem'
          ? [
              job('sports leagues', eduApi.listSportsLeagues(), setLeagues, []),
              job('events', eduApi.listInstitutionEvents(institutionId), setEvents, []),
              job('store listings', eduApi.listMarketplaceListings(), setListings, []),
            ]
          : [
              job('alumni', eduApi.listAlumni(institutionId), setAlumni, []),
              job('placement jobs', eduApi.listPlacementJobs(institutionId), setJobs, []),
              job('endowments', eduApi.listEndowments(institutionId), setEndowments, []),
            ]));
    } finally {
      setLoading(false);
    }
  }, [institutionId, mode]);

  useEffect(() => { void load(); }, [load]);

  async function run(message: string, fn: () => Promise<unknown>) {
    setBusy(true);
    setNotice(null);
    try {
      await fn();
      setNotice({ variant: 'success', text: message });
      await load();
    } catch (cause) {
      setNotice({ variant: 'error', text: errorText(cause) });
    } finally {
      setBusy(false);
    }
  }

  async function postJob(school: number) {
    const name = jobEmployer.trim();
    const sameName = (value: unknown) => String(value ?? '').trim().toLowerCase() === name.toLowerCase();
    // The server has no list of employers, so known ones come from the openings and from this visit.
    let employerId = Number(newEmployers.find((row) => sameName(row.name))?.id ?? jobs.find((row) => sameName(row.employer_name))?.employer_id ?? 0);
    if (!employerId) {
      const employer = await createEmployer(school, { name });
      employerId = Number(employer.id);
      setNewEmployers((rows) => [...rows, employer]);
    }
    await eduApi.createPlacementJob(school, { employerId, title: jobTitle.trim(), description: jobDescription.trim(), applicationDeadline: jobDeadline });
    setJobTitle('');
    setJobDescription('');
  }

  if (!institutionId) {
    return <EmptyState title="Select an institution first" description="Choose a school or college under Institutions first." />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={mode === 'communication' ? 'Communication, Parent Groups & Surveys' : mode === 'ecosystem' ? 'Sports Leagues, Events & School Marketplace' : 'Alumni Network, Endowments & Campus Placements'}
        description={mode === 'communication'
          ? 'Run parent/student/staff surveys and manage class parent community groups.'
          : mode === 'ecosystem'
            ? 'Connected to shared Mana Sports, Events, and Marketplace services.'
            : 'Manage alumni profiles, mentorships, endowment campaigns, and employer placement drives.'}
        actions={<Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>}
      />
      {notice ? <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</NotificationBanner> : null}
      <LoadProblem text={problem} />

      {loading ? <div className="grid min-h-36 place-items-center"><Spinner label="Loading records" /></div> : null}

      {!loading && mode === 'communication' ? (
        <div className="grid gap-5 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Surveys & Feedback ({surveys.length})</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Input placeholder="Survey title (e.g. Annual Parent Feedback)" value={surveyTitle} onChange={(e) => setSurveyTitle(e.target.value)} />
                <select className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={surveyAudience} onChange={(e) => setSurveyAudience(e.target.value)}>
                  <option value="ALL">All</option>
                  <option value="PARENTS">Parents</option>
                  <option value="STUDENTS">Students</option>
                  <option value="STAFF">Staff</option>
                </select>
                <Button size="sm" disabled={busy || !surveyTitle.trim()} onClick={() => void run('Survey launched.', async () => {
                  await eduApi.createSurvey(institutionId, { title: surveyTitle.trim(), audience: surveyAudience });
                  setSurveyTitle('');
                })}>Launch Survey</Button>
              </div>
              {surveys.map((sv, idx) => (
                <div key={String(sv.id ?? idx)} className="flex items-center justify-between rounded border p-3 text-sm">
                  <div>
                    <p className="font-medium">{textOf(sv, 'title')}</p>
                    <p className="text-xs text-slate-500">Audience: {textOf(sv, 'audience')} · Responses: {textOf(sv, 'response_count')} · Avg: {textOf(sv, 'avg_rating')}</p>
                  </div>
                  <Badge variant="success">{textOf(sv, 'status')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Parent Community Groups ({groups.length})</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input placeholder="Group name (e.g. Grade 5 Parents)" value={groupName} onChange={(e) => setGroupName(e.target.value)} />
                <Button size="sm" disabled={busy || !groupName.trim()} onClick={() => void run('Parent group created.', async () => {
                  await eduApi.createParentGroup(institutionId, { name: groupName.trim() });
                  setGroupName('');
                })}>Create Group</Button>
              </div>
              <p className="text-sm text-slate-500">Groups can be created once the school is verified.</p>
              {groups.map((g, idx) => (
                <div key={String(g.id ?? idx)} className="flex items-center justify-between rounded border p-3 text-sm">
                  <span className="font-medium">{textOf(g, 'name')}</span>
                  <Badge>{textOf(g, 'visibility', 'status')}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {!loading && mode === 'ecosystem' ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Sports Leagues" value={leagues.length} />
            <StatCard label="Linked Campus Events" value={events.length} />
            <StatCard label="School Store Listings" value={listings.length} />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader><CardTitle>Sports Leagues</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {leagues.length === 0 ? <p className="text-slate-500">No inter-school sports leagues yet.</p> : leagues.map((l, idx) => (
                  <div key={String(l.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <span>{textOf(l, 'name', 'title')}</span>
                    <Badge>{textOf(l, 'division', 'sport')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Campus Events</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {events.length === 0 ? <p className="text-slate-500">No linked community events.</p> : events.map((ev, idx) => (
                  <div key={String(ev.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <span>{textOf(ev, 'title', 'event_category')}</span>
                    <Badge>{textOf(ev, 'event_category', 'status')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Institution Marketplace</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {listings.length === 0 ? <p className="text-slate-500">No uniforms, books, or store listings yet.</p> : listings.map((li, idx) => (
                  <div key={String(li.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <span>{textOf(li, 'title', 'name')}</span>
                    <Badge>INR {textOf(li, 'price')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}

      {!loading && mode === 'career' ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Alumni Profiles" value={alumni.length} />
            <StatCard label="Placement Jobs" value={jobs.length} />
            <StatCard label="Endowment Campaigns" value={endowments.length} />
          </div>
          <Card>
            <CardHeader><CardTitle>Post Campus Placement Job</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <Field label="Job title"><Input placeholder="e.g. Software Engineer Intern" value={jobTitle} onChange={(ev) => setJobTitle(ev.target.value)} /></Field>
              <Field label="Employer"><Input value={jobEmployer} onChange={(ev) => setJobEmployer(ev.target.value)} /></Field>
              <Field label="Description"><Input value={jobDescription} onChange={(ev) => setJobDescription(ev.target.value)} /></Field>
              <Field label="Apply before"><Input type="date" min={localDate()} value={jobDeadline} onChange={(ev) => setJobDeadline(ev.target.value)} /></Field>
              <div className="sm:col-span-2">
                <Button size="sm" disabled={busy || !jobTitle.trim() || !jobEmployer.trim() || !jobDescription.trim() || !jobDeadline} onClick={() => void run('Placement job published.', () => postJob(institutionId))}>Post Job</Button>
              </div>
            </CardContent>
          </Card>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Placement Openings ({jobs.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {jobs.map((j, idx) => (
                  <div key={String(j.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <span>{textOf(j, 'title')} · {textOf(j, 'employer_name')}</span>
                    <Badge>Until {textOf(j, 'application_deadline')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Alumni Directory ({alumni.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {alumni.map((a, idx) => (
                  <div key={String(a.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <span>{textOf(a, 'full_name', 'headline', 'student_id')}</span>
                    <Badge>{textOf(a, 'graduation_year', 'status')}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  );
}
