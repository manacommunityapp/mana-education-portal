import { useCallback, useEffect, useState } from 'react';
import type { EduRecord, EducationModuleState } from '@manacommunityapp/api-sdk';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, PageHeader, Spinner, StatCard } from '@manacommunityapp/ui-kit';
import { eduApi, errorText, textOf } from '../lib/edu';
import { job, loadJobs, loadProblems } from '../lib/eduForms';
import { LoadProblem } from '../components/fields';

type Mode = 'reports' | 'rbac' | 'integrations' | 'settings';

export default function EducationGovernancePage({
  institutionId,
  mode,
  onModulesChanged,
}: {
  institutionId: number | null;
  mode: Mode;
  onModulesChanged?(state: EducationModuleState): void;
}) {
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; text: string } | null>(null);

  const [reportCatalog, setReportCatalog] = useState<EduRecord[]>([]);
  const [reportOutput, setReportOutput] = useState<EduRecord | null>(null);
  const [overview, setOverview] = useState<EduRecord>({});
  const [docTemplates, setDocTemplates] = useState<EduRecord[]>([]);
  const [catalogue, setCatalogue] = useState<EduRecord>({});
  const [members, setMembers] = useState<EduRecord[]>([]);
  const [audit, setAudit] = useState<EduRecord[]>([]);
  const [edusys, setEdusys] = useState<EduRecord>({});
  const [edusysRuns, setEdusysRuns] = useState<EduRecord[]>([]);
  const [edusysDeadLetters, setEdusysDeadLetters] = useState<EduRecord[]>([]);
  const [recoveryItems, setRecoveryItems] = useState<EduRecord[]>([]);
  const [moduleState, setModuleState] = useState<EducationModuleState | null>(null);
  const [plans, setPlans] = useState<EduRecord[]>([]);

  const [branding, setBranding] = useState({
    customDomain: '',
    tagline: '',
    aboutText: '',
    primaryColor: '#047857',
    contactEmail: '',
    contactPhone: '',
    admissionsOpen: true,
  });
  const [problem, setProblem] = useState('');
  const [brandingLoaded, setBrandingLoaded] = useState(false);
  const [edusysUrl, setEdusysUrl] = useState('');
  const [newMemberUserId, setNewMemberUserId] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('TEACHER');
  const [roleUpdateUserId, setRoleUpdateUserId] = useState('');
  const [roleUpdateCode, setRoleUpdateCode] = useState('TEACHER');
  const [campusUpdateBranches, setCampusUpdateBranches] = useState('');

  const load = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    try {
      if (mode === 'reports') {
        setProblem(await loadJobs([
          job('the report list', eduApi.listReportCatalog(institutionId), setReportCatalog, []),
          job('the overview', eduApi.getReportsOverview(institutionId), setOverview, {}),
          job('document templates', eduApi.listDocumentTemplates(institutionId), setDocTemplates, []),
        ]));
      } else if (mode === 'rbac') {
        setProblem(await loadJobs([
          job('the role list', eduApi.getAccessCatalogue(institutionId), setCatalogue, {}),
          job('members', eduApi.listAccessMembers(institutionId), setMembers, []),
          job('the access history', eduApi.listAccessAudit(institutionId), setAudit, []),
        ]));
      } else if (mode === 'integrations') {
        setProblem(await loadJobs([
          job('the EduSys connection', eduApi.getEduSysConnector(institutionId), (value) => {
            setEdusys(value);
            setEdusysUrl(String(value.base_url ?? value.baseUrl ?? ''));
          }, {}),
          job('deleted records', eduApi.listRecoveryBin(institutionId, 'ARCHIVED'), setRecoveryItems, []),
          job('sync runs', eduApi.listEduSysRuns(institutionId), setEdusysRuns, []),
          job('failed sync records', eduApi.listEduSysDeadLetters(institutionId), setEdusysDeadLetters, []),
        ]));
      } else if (mode === 'settings') {
        const results = await Promise.allSettled([
          eduApi.getModules(institutionId),
          eduApi.listSubscriptionPlans(),
          eduApi.getBranding(institutionId),
        ]);
        const [mods, pl, br] = results;
        setProblem(loadProblems(results, ['modules', 'plans', 'branding']));
        if (mods.status === 'fulfilled') {
          setModuleState(mods.value);
          onModulesChanged?.(mods.value);
        }
        if (pl.status === 'fulfilled') setPlans(pl.value);
        // Saving replaces every field, so it waits until the saved ones are on the form.
        setBrandingLoaded(br.status === 'fulfilled');
        if (br.status === 'fulfilled') {
          const b = br.value;
          setBranding({
            customDomain: String(b.custom_domain ?? ''),
            tagline: String(b.tagline ?? ''),
            aboutText: String(b.about_text ?? ''),
            primaryColor: String(b.primary_color ?? '#047857'),
            contactEmail: String(b.contact_email ?? ''),
            contactPhone: String(b.contact_phone ?? ''),
            admissionsOpen: b.admissions_open !== false,
          });
        }
      }
    } finally {
      setLoading(false);
    }
  }, [institutionId, mode, onModulesChanged]);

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

  if (!institutionId) {
    return <EmptyState title="Select an institution first" description="Choose a school or college under Institutions first." />;
  }

  const roles = (Array.isArray(catalogue.roles) ? catalogue.roles : []) as EduRecord[];
  const permissions = (Array.isArray(catalogue.permissions) ? catalogue.permissions : []) as EduRecord[];

  return (
    <div className="space-y-5">
      <PageHeader
        title={
          mode === 'reports' ? 'Reports, Compliance & Document Templates'
            : mode === 'rbac' ? 'Roles, Permission Matrix & Access Audit'
              : mode === 'integrations' ? 'ERP Integrations, Migration Hub & Undo Recovery Centre'
                : 'Dynamic Module Marketplace, SaaS Plan & White-Label Branding'
        }
        description={
          mode === 'reports' ? 'Run regulatory, academic, and financial reports and manage signed letter templates.'
            : mode === 'rbac' ? 'Enforce fine-grained permissions across 17 education roles, campus scopes, and audit trails.'
              : mode === 'integrations' ? 'Configure EduSys/ERP data connectors and recover soft-deleted records.'
                : 'Control 3-tier module activation (Platform -> Plan -> Institution) and white-label school microsites.'
        }
        actions={<Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>Refresh</Button>}
      />
      {notice ? <NotificationBanner variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</NotificationBanner> : null}
      <LoadProblem text={problem} />

      {loading ? <div className="grid min-h-36 place-items-center"><Spinner label="Loading governance controls" /></div> : null}

      {!loading && mode === 'reports' ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Available Reports" value={reportCatalog.length} />
            <StatCard label="Document Templates" value={docTemplates.length} />
            <StatCard label="Students Tracked" value={textOf(overview, 'students', 'studentCount', 'totalStudents')} />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {reportCatalog.map((r, idx) => {
              const code = String(r.code ?? '');
              return (
                <Card key={code || idx}>
                  <CardContent className="flex items-center justify-between gap-2 p-4 text-sm">
                    <div>
                      <p className="font-semibold">{textOf(r, 'title', 'name', 'code')}</p>
                      <p className="text-xs text-slate-500">{textOf(r, 'category', 'description')}</p>
                    </div>
                    <Button size="sm" variant="outline" disabled={busy || !code} onClick={() => void (async () => {
                      setBusy(true);
                      try { setReportOutput(await eduApi.runReport(institutionId, code)); }
                      catch (cause) { setNotice({ variant: 'error', text: errorText(cause) }); }
                      finally { setBusy(false); }
                    })()}>Run</Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
          {reportOutput ? (
            <Card>
              <CardHeader><CardTitle>Report Result</CardTitle></CardHeader>
              <CardContent><pre className="max-h-72 overflow-auto rounded bg-slate-900 p-3 text-xs text-slate-100">{JSON.stringify(reportOutput, null, 2)}</pre></CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}

      {!loading && mode === 'rbac' ? (
        <div className="space-y-5">
          <Card>
            <CardHeader><CardTitle>Institution Role & Permission Matrix ({roles.length} roles · {permissions.length} permissions)</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {roles.length === 0 ? <p className="text-sm text-slate-500">Administrator access is required to inspect or edit the permission matrix.</p> : roles.map((role, idx) => {
                const roleCode = String(role.code ?? '');
                const granted = new Set((Array.isArray(role.permissions) ? role.permissions : []) as string[]);
                const editable = Boolean(role.editable);
                return (
                  <div key={roleCode || idx} className="space-y-2 rounded-lg border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold">{textOf(role, 'title', 'code')}</p>
                        <p className="text-xs text-slate-500">{textOf(role, 'description')}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={editable ? 'default' : 'success'}>{editable ? `${granted.size} permissions` : 'Full Admin (Locked)'}</Badge>
                        {editable ? (
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(`Reset ${roleCode} to default permissions.`, () => eduApi.resetRolePermissions(institutionId, roleCode))}>Reset Defaults</Button>
                        ) : null}
                      </div>
                    </div>
                    {editable ? (
                      <div className="flex flex-wrap gap-1.5">
                        {permissions.filter((p) => !p.adminOnly).slice(0, 16).map((p) => {
                          const pCode = String(p.code ?? '');
                          const active = granted.has(pCode);
                          return (
                            <button
                              key={pCode}
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                const next = new Set(granted);
                                if (active) next.delete(pCode); else next.add(pCode);
                                void run(`Updated ${roleCode} permissions.`, () => eduApi.setRolePermissions(institutionId, roleCode, Array.from(next)));
                              }}
                              className={`rounded-full border px-2.5 py-1 text-xs font-medium ${active ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-500'}`}
                            >
                              {active ? '✓ ' : '+ '}{pCode}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Institution Staff & Campus Scopes ({members.length})</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex flex-wrap gap-2 border-b pb-3">
                  <Input placeholder="User ID" value={newMemberUserId} onChange={(e) => setNewMemberUserId(e.target.value)} className="max-w-28" />
                  <select className="rounded border border-slate-300 bg-white px-2 py-1 text-xs" value={newMemberRole} onChange={(e) => setNewMemberRole(e.target.value)}>
                    {['TEACHER', 'CLASS_TEACHER', 'PRINCIPAL', 'ADMIN', 'ACCOUNTANT', 'LIBRARIAN', 'WARDEN', 'TRANSPORT_MANAGER', 'NURSE', 'COUNSELLOR', 'HR_MANAGER', 'EXAM_CONTROLLER', 'ADMISSIONS_OFFICER'].map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                  <Button size="sm" disabled={busy || !newMemberUserId.trim()} onClick={() => void run('Member added.', async () => {
                    await eduApi.addMember(institutionId, { userId: Number(newMemberUserId), role: newMemberRole });
                    setNewMemberUserId('');
                  })}>Add Staff</Button>
                </div>
                <div className="flex flex-wrap gap-2 border-b pb-3">
                  <Input placeholder="Member User ID" value={roleUpdateUserId} onChange={(e) => setRoleUpdateUserId(e.target.value)} className="max-w-32" />
                  <select className="rounded border border-slate-300 bg-white px-2 py-1 text-xs" value={roleUpdateCode} onChange={(e) => setRoleUpdateCode(e.target.value)}>
                    {['TEACHER', 'CLASS_TEACHER', 'PRINCIPAL', 'ADMIN', 'ACCOUNTANT', 'COORDINATOR', 'EXAM_CONTROLLER', 'ADMISSIONS_OFFICER', 'HR_MANAGER'].map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                  <Button size="sm" variant="outline" disabled={busy || !roleUpdateUserId.trim()} onClick={() => void run('Member role assigned.', () => eduApi.assignMemberRoles(institutionId, Number(roleUpdateUserId), [roleUpdateCode]))}>Assign Role</Button>
                  <Input placeholder="Branch IDs (1,2)" value={campusUpdateBranches} onChange={(e) => setCampusUpdateBranches(e.target.value)} className="max-w-32" />
                  <Button size="sm" variant="outline" disabled={busy || !roleUpdateUserId.trim()} onClick={() => void run('Campus scope updated.', () => eduApi.setMemberCampuses(institutionId, Number(roleUpdateUserId), campusUpdateBranches.split(',').map((s) => Number(s.trim())).filter((n) => n > 0)))}>Set Campuses</Button>
                </div>
                {members.map((m, idx) => (
                  <div key={String(m.user_id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                    <div>
                      <p className="font-medium">{textOf(m, 'full_name', 'email')}</p>
                      <p className="text-xs text-slate-500">Roles: {Array.isArray(m.roles) ? m.roles.join(', ') : textOf(m, 'primary_role')}</p>
                    </div>
                    <Badge>{Array.isArray(m.branch_ids) && m.branch_ids.length > 0 ? `${m.branch_ids.length} campus(es)` : 'All campuses'}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Access Change Audit Log ({audit.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {audit.slice(0, 10).map((a, idx) => (
                  <div key={String(a.id ?? idx)} className="rounded border p-2.5">
                    <div className="flex items-center justify-between">
                      <Badge>{textOf(a, 'action')}</Badge>
                      <span className="text-xs text-slate-500">{textOf(a, 'actor_name')}</span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-600">{textOf(a, 'detail')}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {!loading && mode === 'integrations' ? (
        <div className="grid gap-5 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>EduSys / External ERP Migration Connector</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-slate-600">Status: <Badge>{textOf(edusys, 'status', 'enabled')}</Badge></p>
              <Input placeholder="Connector Base URL" value={edusysUrl} onChange={(e) => setEdusysUrl(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" disabled={busy || !edusysUrl.trim()} onClick={() => void run('Connector saved.', () => eduApi.saveEduSysConnector(institutionId, { baseUrl: edusysUrl.trim(), enabled: true }))}>Save Connector</Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Sync triggered.', () => eduApi.triggerEduSysSync(institutionId, {}))}>Run Sync Now</Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Connector paused.', () => eduApi.pauseEduSysConnector(institutionId))}>Pause</Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Connector resumed.', () => eduApi.resumeEduSysConnector(institutionId))}>Resume</Button>
              </div>
              <div className="space-y-2 border-t pt-3">
                <p className="font-semibold text-xs uppercase tracking-wide text-slate-500">Sync Runs ({edusysRuns.length})</p>
                {edusysRuns.length === 0 ? <p className="text-xs text-slate-500">No sync runs recorded yet.</p> : edusysRuns.slice(0, 6).map((r, idx) => (
                  <div key={String(r.id ?? idx)} className="flex items-center justify-between rounded border p-2 text-xs">
                    <span>Run #{textOf(r, 'id')} · {textOf(r, 'status')}</span>
                    {Number(r.id) > 0 ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Retried sync run.', () => eduApi.retryEduSysRun(institutionId, Number(r.id)))}>Retry</Button> : null}
                  </div>
                ))}
              </div>
              <div className="space-y-2 border-t pt-3">
                <p className="font-semibold text-xs uppercase tracking-wide text-slate-500">Dead Letters ({edusysDeadLetters.length})</p>
                {edusysDeadLetters.length === 0 ? <p className="text-xs text-slate-500">Zero failed dead-letter items.</p> : edusysDeadLetters.slice(0, 6).map((d, idx) => (
                  <div key={String(d.id ?? idx)} className="flex items-center justify-between rounded border p-2 text-xs">
                    <span>Item #{textOf(d, 'id')} · {textOf(d, 'error_message', 'status')}</span>
                    {Number(d.id) > 0 ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Dead letter resolved.', () => eduApi.resolveEduSysDeadLetter(institutionId, Number(d.id)))}>Resolve</Button> : null}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Undo & Recovery Centre ({recoveryItems.length} archived)</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {recoveryItems.length === 0 ? <p className="text-slate-500">No soft-deleted records awaiting recovery.</p> : recoveryItems.map((item, idx) => (
                <div key={String(item.id ?? idx)} className="flex items-center justify-between rounded border p-2.5">
                  <div>
                    <p className="font-medium">{textOf(item, 'display_label')}</p>
                    <p className="text-xs text-slate-500">{textOf(item, 'entity_type')} #{textOf(item, 'entity_id')} · {textOf(item, 'deleted_by_name')}</p>
                  </div>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void run('Record restored from Recovery Centre.', () => eduApi.restoreRecoveryItem(institutionId, Number(item.id)))}>Restore</Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {!loading && mode === 'settings' ? (
        <div className="space-y-5">
          <Card>
            <CardHeader><CardTitle>Dynamic Module Marketplace (3-Tier SaaS Gating)</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {moduleState ? (
                <>
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <Badge variant="success">Plan: {moduleState.planName} ({moduleState.planCode})</Badge>
                    <Badge>Enabled: {moduleState.enabledModules.length} / {moduleState.allModules.length}</Badge>
                    {moduleState.platformDisabledModules?.length ? (
                      <Badge variant="warning">Platform Disabled: {moduleState.platformDisabledModules.length}</Badge>
                    ) : null}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {moduleState.allModules.map((mod) => {
                      const platformBlocked = moduleState.platformDisabledModules?.includes(mod) ?? false;
                      const enabled = moduleState.enabledModules.includes(mod);
                      return (
                        <button
                          key={mod}
                          type="button"
                          disabled={busy || platformBlocked}
                          onClick={() => {
                            const next = { ...moduleState.moduleOverrides, [mod]: !enabled };
                            void run(`${mod} ${!enabled ? 'enabled' : 'disabled'} for this institution.`, async () => {
                              const updated = await eduApi.updateModuleOverrides(institutionId, next);
                              setModuleState(updated);
                              onModulesChanged?.(updated);
                            });
                          }}
                          className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium ${
                            platformBlocked
                              ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                              : enabled
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                                : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          <span>{mod}</span>
                          <span>{platformBlocked ? 'Platform Off' : enabled ? 'ON' : 'OFF'}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : <p className="text-sm text-slate-500">Module entitlement state unavailable.</p>}

              {plans.length > 0 ? (
                <div className="flex flex-wrap gap-2 border-t pt-3">
                  {plans.map((pl) => {
                    const code = String(pl.code ?? '');
                    return (
                      <Button
                        key={code}
                        size="sm"
                        variant={moduleState?.planCode === code ? 'primary' : 'outline'}
                        disabled={busy}
                        onClick={() => void run(`Switched subscription plan to ${code}.`, () => eduApi.updateSubscription(institutionId, { planCode: code, billingCycle: 'MONTHLY' }))}
                      >
                        {textOf(pl, 'name', 'code')}
                      </Button>
                    );
                  })}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>White-Label School Website Builder & Custom Domain</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <Input placeholder="Custom domain (e.g. admissions.manahigh.edu)" value={branding.customDomain} onChange={(e) => setBranding({ ...branding, customDomain: e.target.value })} />
              <Input placeholder="Tagline" value={branding.tagline} onChange={(e) => setBranding({ ...branding, tagline: e.target.value })} />
              <Input placeholder="Admissions contact email" value={branding.contactEmail} onChange={(e) => setBranding({ ...branding, contactEmail: e.target.value })} />
              <Input placeholder="Admissions phone" value={branding.contactPhone} onChange={(e) => setBranding({ ...branding, contactPhone: e.target.value })} />
              <Input placeholder="Brand primary hex color" value={branding.primaryColor} onChange={(e) => setBranding({ ...branding, primaryColor: e.target.value })} />
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={branding.admissionsOpen} onChange={(e) => setBranding({ ...branding, admissionsOpen: e.target.checked })} />
                Public Admission Enquiry Funnel Open
              </label>
              <textarea
                rows={3}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
                placeholder="About the institution (displayed on public school microsite)"
                value={branding.aboutText}
                onChange={(e) => setBranding({ ...branding, aboutText: e.target.value })}
              />
              <div className="sm:col-span-2">
                <Button size="sm" disabled={busy || !brandingLoaded} onClick={() => void run('White-label branding saved.', () => eduApi.saveBranding(institutionId, branding))}>Save Branding & Microsite</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
