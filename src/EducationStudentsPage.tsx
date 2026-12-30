import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { EduRecord } from '@manacommunityapp/api-sdk';
import { Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, NotificationBanner, Spinner } from '@manacommunityapp/ui-kit';
import { eduApi, errorText, textOf } from './lib/edu';
import { importRows, loadProblems, personName, sectionScope } from './lib/eduForms';
import { DOCUMENT_TYPES, uploadEducationFile } from './lib/upload';
import { useSchoolSetup } from './lib/useSchoolSetup';
import { Field, LoadProblem, Pick, selectClass, studentLabel } from './components/fields';
import { PersonAddIcon, RefreshIcon, SearchIcon, StatusPill, type SemanticTone } from './components/EduIcons';

type StudentTab = 'roster' | 'guardians' | 'documents' | 'medical' | 'transfers' | 'promotions';

const PAGE_SIZE = 15;

function initialsFor(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => Array.from(part)[0]?.toUpperCase())
      .join('') || 'ST'
  );
}

function statusTone(raw: string): SemanticTone {
  const s = raw.toUpperCase();
  if (s === 'ENROLLED' || s === 'ADMITTED' || s === 'ACTIVE' || s === 'APPROVED') return 'success';
  if (s === 'APPLIED' || s === 'PENDING' || s === 'PENDING_DOCS') return 'warning';
  if (s === 'REJECTED' || s === 'SUSPENDED' || s === 'WITHDRAWN') return 'error';
  return 'neutral';
}

function formatStatus(raw: string): string {
  if (!raw || raw === '—') return 'Unknown';
  const cleaned = raw.replaceAll('_', ' ').toLowerCase();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export default function EducationStudentsPage({
  institutionId,
  institutionName,
  communityId,
}: {
  institutionId: number | null;
  institutionName?: string;
  communityId?: number | null;
}) {
  const [tab, setTab] = useState<StudentTab>('roster');
  const [students, setStudents] = useState<EduRecord[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<number>(0);
  const [checkedIds, setCheckedIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showEnrollForm, setShowEnrollForm] = useState(false);

  // Roster filters & pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  // Enroll form
  const [givenName, setGivenName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [admissionNumber, setAdmissionNumber] = useState('');
  const [chosenBranchId, setChosenBranchId] = useState(0);
  const [chosenSectionId, setChosenSectionId] = useState(0);

  // Student 360 state
  const [guardians, setGuardians] = useState<EduRecord[]>([]);
  const [documents, setDocuments] = useState<EduRecord[]>([]);
  const [medical, setMedical] = useState<EduRecord>({});
  const [promotions, setPromotions] = useState<EduRecord[]>([]);
  const [guardianUserId, setGuardianUserId] = useState('');
  const [guardianRelation, setGuardianRelation] = useState('PARENT');
  const [guardianPickup, setGuardianPickup] = useState(true);
  const [docType, setDocType] = useState('BIRTH_CERTIFICATE');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [bloodGroup, setBloodGroup] = useState('');
  const [allergies, setAllergies] = useState('');
  const [transferReason, setTransferReason] = useState('');
  const [targetSectionId, setTargetSectionId] = useState(0);
  const [bulkJson, setBulkJson] = useState('');
  const [problem, setProblem] = useState('');
  const [detailProblem, setDetailProblem] = useState('');
  const setup = useSchoolSetup(institutionId);

  const load = useCallback(async () => {
    if (!institutionId) return;
    setLoading(true);
    setError('');
    try {
      const list = await eduApi.listResource(institutionId, 'students');
      setStudents(list);
      setSelectedStudentId((chosen) => (chosen && list.some((s) => Number(s.id) === chosen) ? chosen : Number(list[0]?.id ?? 0)));
      const [history] = await Promise.allSettled([eduApi.listPromotions(institutionId)]);
      setPromotions(history.status === 'fulfilled' ? history.value : []);
      setProblem(loadProblems([history], ['promotion history']));
    } catch (cause) {
      setError(errorText(cause, 'Unable to load students.'));
    } finally {
      setLoading(false);
    }
  }, [institutionId]);

  const loadStudentDetails = useCallback(async () => {
    if (!institutionId || !selectedStudentId) return;
    const [g, d, m] = await Promise.allSettled([
      eduApi.listGuardians(institutionId, selectedStudentId),
      eduApi.listStudentDocuments(institutionId, selectedStudentId),
      eduApi.getStudentMedical(institutionId, selectedStudentId),
    ]);
    // Clear what failed, so one student's records never stay on screen under another's name.
    setGuardians(g.status === 'fulfilled' ? g.value : []);
    setDocuments(d.status === 'fulfilled' ? d.value : []);
    setDetailProblem(loadProblems([g, d, m], ['guardians', 'documents', 'the medical profile']));
    if (m.status === 'fulfilled') {
      setMedical(m.value);
      setBloodGroup(String(m.value.blood_group ?? m.value.bloodGroup ?? ''));
      setAllergies(String(m.value.allergies ?? ''));
    } else {
      setMedical({});
      setBloodGroup('');
      setAllergies('');
    }
  }, [institutionId, selectedStudentId]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void loadStudentDetails(); }, [loadStudentDetails]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter, institutionId]);

  async function run(msg: string, fn: () => Promise<unknown>) {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await fn();
      setNotice(msg);
      await Promise.all([load(), loadStudentDetails()]);
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setSaving(false);
    }
  }

  const branchId = chosenBranchId || Number(setup.branches[0]?.id ?? 0);
  const sectionId = chosenSectionId || Number(setup.sections[0]?.id ?? 0);
  const admitTo = sectionScope(setup.sections.find((row) => Number(row.id) === sectionId));
  const medicalReady = Number(medical.student_id ?? medical.studentId ?? 0) === selectedStudentId;

  const branchNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const b of setup.branches) {
      map.set(Number(b.id), textOf(b, 'name', 'code'));
    }
    return map;
  }, [setup.branches]);

  const availableStatuses = useMemo(() => {
    const set = new Set<string>();
    for (const st of students) {
      const s = String(st.status ?? '').trim().toUpperCase();
      if (s) set.add(s);
    }
    return [...set];
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((st) => {
      const status = String(st.status ?? '').toUpperCase();
      if (statusFilter !== 'ALL' && status !== statusFilter) return false;
      if (!q) return true;
      const name = personName(st, '').toLowerCase();
      const adm = textOf(st, 'admission_number', 'admissionNumber').toLowerCase();
      const idStr = String(st.id ?? '').toLowerCase();
      return name.includes(q) || adm.includes(q) || idStr.includes(q);
    });
  }, [students, searchQuery, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedStudents = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredStudents.slice(start, start + PAGE_SIZE);
  }, [filteredStudents, safePage]);

  const selectedStudent = useMemo(
    () => students.find((st) => Number(st.id) === selectedStudentId) ?? null,
    [students, selectedStudentId],
  );

  const pageIds = pagedStudents.map((st) => Number(st.id));
  const allPageChecked = pageIds.length > 0 && pageIds.every((id) => checkedIds.includes(id));

  function toggleAllOnPage() {
    if (allPageChecked) {
      setCheckedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setCheckedIds((prev) => [...new Set([...prev, ...pageIds])]);
    }
  }

  function toggleRow(id: number) {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  async function issueSelectedIdCards() {
    if (!institutionId || checkedIds.length === 0) return;
    await run(`Issued ID cards for ${checkedIds.length} student${checkedIds.length === 1 ? '' : 's'}.`, async () => {
      for (const id of checkedIds) {
        await eduApi.issueIdCard(institutionId, id);
      }
      setCheckedIds([]);
    });
  }

  async function attachDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!institutionId || !selectedStudentId || !docFile) return;
    const form = event.currentTarget;
    await run('Document added.', async () => {
      const mediaId = await uploadEducationFile(docFile, `student-${selectedStudentId}`, communityId);
      await eduApi.uploadStudentDocument(institutionId, selectedStudentId, { mediaId, documentType: docType });
      setDocFile(null);
      form.reset();
    });
  }

  async function enroll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!institutionId || !givenName.trim() || !branchId) return;
    await run('Student added. Admit them to a section next.', async () => {
      await eduApi.createResource(institutionId, 'students', {
        branchId,
        givenName: givenName.trim(),
        familyName: familyName.trim() || undefined,
        admissionNumber: admissionNumber.trim(),
      });
      setGivenName('');
      setFamilyName('');
      setAdmissionNumber('');
      setShowEnrollForm(false);
    });
  }

  if (!institutionId) {
    return <EmptyState title="Select an institution first" description="Choose a school or college under Institutions to view and enroll students." />;
  }

  const tabs: Array<[StudentTab, string]> = [
    ['roster', 'Roster & Enrollment'],
    ['guardians', 'Guardians'],
    ['documents', 'Documents'],
    ['medical', 'Medical Profile'],
    ['transfers', 'Section Transfer'],
    ['promotions', 'Promotion History & Import'],
  ];

  const rangeStart = filteredStudents.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(filteredStudents.length, safePage * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-3">
      {/* Page Header */}
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex max-w-2xl flex-col gap-1">
          <h1 className="font-heading text-xl font-bold tracking-tight text-[var(--foreground)]">Students Directory</h1>
          <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
            Manage enrollment, section transfers, ID cards, guardians, medical profiles, and promotion history
            {institutionName ? (
              <>
                {' '}for <strong className="font-semibold text-[var(--foreground)]">{institutionName}</strong>
              </>
            ) : null}
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void Promise.all([load(), loadStudentDetails(), setup.reload()])}
            disabled={loading}
            aria-label="Refresh students"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-xs font-semibold text-[var(--muted-foreground)] transition-colors duration-150 hover:bg-[var(--muted)] hover:text-[var(--foreground)] disabled:opacity-50"
          >
            <RefreshIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('promotions')}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--card)] px-4 py-2 text-xs font-semibold text-[var(--foreground)] transition-colors duration-150 hover:bg-[var(--muted)] whitespace-nowrap"
          >
            Bulk import
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('roster');
              setShowEnrollForm((prev) => !prev);
            }}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[var(--mana-accent-hover)] whitespace-nowrap"
          >
            <PersonAddIcon className="h-4 w-4" />
            <span>Enroll student</span>
          </button>
        </div>
      </section>

      {error ? <NotificationBanner variant="error">{error}</NotificationBanner> : null}
      {notice ? <NotificationBanner variant="success">{notice}</NotificationBanner> : null}
      <LoadProblem text={[setup.problem, problem, tab === 'roster' || tab === 'promotions' ? '' : detailProblem].filter(Boolean).join(' ')} />

      {/* Underline Sub-navigation Tabs */}
      <nav aria-label="Student module sections" className="hide-scrollbar flex items-center gap-5 overflow-x-auto border-b border-[var(--border)]">
        {tabs.map(([id, label]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => setTab(id)}
              className={`border-b-2 pb-3 pt-1 text-xs font-semibold whitespace-nowrap transition-colors duration-150 ${
                active
                  ? 'border-[var(--primary)] text-[var(--primary)]'
                  : 'border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </nav>

      {/* Selected Student Context Strip */}
      {students.length > 0 ? (
        <section
          aria-label="Selected student context"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--edu-primary-tint)] px-4 py-3"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] font-heading text-xs font-bold text-white">
              {selectedStudent ? initialsFor(personName(selectedStudent, `S${selectedStudentId}`)) : 'ST'}
            </span>
            <div className="min-w-0">
              {selectedStudent ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-semibold text-[var(--edu-on-primary-tint)]">
                      Selected: <strong className="font-bold">{personName(selectedStudent, `Student #${selectedStudentId}`)}</strong>
                    </p>
                    <span className="edu-mono text-[11px] font-medium text-[var(--edu-on-primary-tint)]">
                      {textOf(selectedStudent, 'admission_number', 'admissionNumber', 'id')}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Status: {formatStatus(textOf(selectedStudent, 'status'))}
                    {selectedStudent.branch_id ? ` • ${branchNameById.get(Number(selectedStudent.branch_id)) || `Campus #${String(selectedStudent.branch_id)}`}` : ''}
                  </p>
                </>
              ) : (
                <p className="text-xs font-medium text-[var(--edu-on-primary-tint)]">Choose a student to inspect or manage records</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {tab !== 'roster' ? (
              <select
                aria-label="Switch selected student"
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(Number(e.target.value))}
                className="min-h-8 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 py-1 text-xs font-medium text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
              >
                <option value={0}>Select student</option>
                {students.map((st) => (
                  <option key={String(st.id)} value={Number(st.id)}>
                    {studentLabel(st)}
                  </option>
                ))}
              </select>
            ) : null}
            <button
              type="button"
              disabled={saving || !selectedStudentId}
              onClick={() => void run(`Issued ID card for ${personName(selectedStudent, `Student #${selectedStudentId}`)}.`, () => eduApi.issueIdCard(institutionId, selectedStudentId))}
              className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] transition-colors duration-150 hover:bg-[var(--muted)] disabled:opacity-50"
            >
              Issue ID card
            </button>
            <button
              type="button"
              onClick={() => setTab('transfers')}
              className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] transition-colors duration-150 hover:bg-[var(--muted)]"
            >
              Transfer section
            </button>
            <button
              type="button"
              onClick={() => setTab('medical')}
              className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] transition-colors duration-150 hover:bg-[var(--muted)]"
            >
              Medical profile
            </button>
          </div>
        </section>
      ) : null}

      {tab === 'roster' ? (
        <div className="flex flex-col gap-3">
          {/* Enroll Student Form (shown when toggled or when roster is empty) */}
          {showEnrollForm || (!loading && students.length === 0) ? (
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2">
                <CardTitle>Enroll new student</CardTitle>
                {students.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setShowEnrollForm(false)}
                    className="text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                  >
                    Close
                  </button>
                ) : null}
              </CardHeader>
              <CardContent>
                <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => void enroll(e)}>
                  <Input required placeholder="First name" value={givenName} onChange={(e) => setGivenName(e.target.value)} />
                  <Input placeholder="Last name (optional)" value={familyName} onChange={(e) => setFamilyName(e.target.value)} />
                  <Input required placeholder="Admission number" value={admissionNumber} onChange={(e) => setAdmissionNumber(e.target.value)} />
                  <Pick label="Campus" rows={setup.branches} value={branchId} onChange={setChosenBranchId} />
                  <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
                    <Button type="submit" size="sm" disabled={saving || !branchId}>
                      {saving ? 'Saving…' : 'Add student'}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {/* Admit Section Target Picker when APPLIED students are present */}
          {students.some((st) => st.status === 'APPLIED') ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 py-3 edu-card-shadow">
              <div className="text-xs">
                <p className="font-semibold text-[var(--foreground)]">Applicants awaiting section admission</p>
                <p className="text-[var(--muted-foreground)]">Choose the destination section below, then click Admit on any Applied student row.</p>
              </div>
              <div className="w-full sm:w-64">
                <Pick label="Admit new students to" rows={setup.sections} value={sectionId} onChange={setChosenSectionId} />
              </div>
            </div>
          ) : null}

          {loading ? (
            <div className="grid min-h-36 place-items-center">
              <Spinner label="Loading students" />
            </div>
          ) : students.length === 0 ? (
            <EmptyState title="No students enrolled" description="Use the form above to enroll your first student and populate the roster." />
          ) : (
            /* Search, Filter & Dense Interactive Table */
            <div className="w-full overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)] edu-card-shadow">
              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] p-4">
                <div className="flex flex-1 flex-wrap items-center gap-3">
                  <div className="relative min-w-[220px] flex-1 max-w-sm">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)]">
                      <SearchIcon className="h-4 w-4" />
                    </span>
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by student name or admission ID"
                      aria-label="Search students"
                      className="min-h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] py-2 pl-9 pr-3 text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--primary)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                    />
                  </div>
                  <select
                    aria-label="Filter by enrollment status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-xs text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]"
                  >
                    <option value="ALL">All Statuses</option>
                    {availableStatuses.map((status) => (
                      <option key={status} value={status}>
                        {formatStatus(status)}
                      </option>
                    ))}
                  </select>
                  {checkedIds.length > 0 ? (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void issueSelectedIdCards()}
                      className="min-h-10 rounded-lg bg-[var(--edu-primary-tint)] px-3 py-2 text-xs font-semibold text-[var(--edu-on-primary-tint)] hover:opacity-90 disabled:opacity-50"
                    >
                      Issue ID cards ({checkedIds.length})
                    </button>
                  ) : null}
                </div>
                <span className="edu-mono text-xs text-[var(--muted-foreground)]">
                  Showing {rangeStart}–{rangeEnd} of {filteredStudents.length}
                </span>
              </div>

              {filteredStudents.length === 0 ? (
                <div className="px-4 py-10 text-center text-xs text-[var(--muted-foreground)]">
                  No students match your current search or filter.
                </div>
              ) : (
                <>
                  {/* Desktop Interactive Table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full border-collapse text-left">
                      <thead className="border-b border-[var(--border)] bg-[var(--edu-surface-low)]">
                        <tr>
                          <th scope="col" className="w-12 px-4 py-3">
                            <input
                              type="checkbox"
                              checked={allPageChecked}
                              onChange={toggleAllOnPage}
                              aria-label="Select all students on page"
                              className="rounded border-[var(--border)] text-[var(--primary)] focus:ring-[var(--primary)]"
                            />
                          </th>
                          <th scope="col" className="px-4 py-3 text-xs font-medium text-[var(--muted-foreground)]">Student ID</th>
                          <th scope="col" className="px-4 py-3 text-xs font-medium text-[var(--foreground)]">Student</th>
                          <th scope="col" className="px-4 py-3 text-xs font-medium text-[var(--muted-foreground)]">Campus</th>
                          <th scope="col" className="px-4 py-3 text-xs font-medium text-[var(--muted-foreground)]">Status</th>
                          <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-[var(--muted-foreground)]">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {pagedStudents.map((st) => {
                          const id = Number(st.id);
                          const name = personName(st, `Student #${id}`);
                          const adm = textOf(st, 'admission_number', 'admissionNumber', 'id');
                          const rawStatus = textOf(st, 'status');
                          const isChecked = checkedIds.includes(id);
                          const isSelected = selectedStudentId === id;
                          const campus = st.branch_id
                            ? branchNameById.get(Number(st.branch_id)) || `Campus #${String(st.branch_id)}`
                            : 'Main Campus';

                          return (
                            <tr
                              key={id}
                              aria-selected={isSelected || isChecked}
                              className={`transition-colors duration-150 ${
                                isChecked || isSelected
                                  ? 'bg-[var(--edu-primary-tint)]'
                                  : 'hover:bg-[var(--edu-surface-low)]'
                              }`}
                            >
                              <td className="w-12 px-4 py-3">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleRow(id)}
                                  aria-label={`Select ${name}`}
                                  className="rounded border-[var(--border)] text-[var(--primary)] focus:ring-[var(--primary)]"
                                />
                              </td>
                              <td className="edu-mono px-4 py-3 text-xs font-medium text-[var(--muted-foreground)]">{adm}</td>
                              <td className="px-4 py-3">
                                <p className="text-xs font-semibold text-[var(--foreground)]">{name}</p>
                                {st.email ? <p className="text-[11px] text-[var(--muted-foreground)]">{String(st.email)}</p> : null}
                              </td>
                              <td className="px-4 py-3 text-xs text-[var(--muted-foreground)]">{campus}</td>
                              <td className="px-4 py-3">
                                <StatusPill tone={statusTone(rawStatus)}>{formatStatus(rawStatus)}</StatusPill>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  {st.status === 'APPLIED' ? (
                                    <button
                                      type="button"
                                      disabled={saving || !admitTo}
                                      onClick={() => void run(`${name} admitted.`, () => eduApi.admitStudent(institutionId, id, { ...admitTo }))}
                                      className="rounded-lg bg-[var(--primary)] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[var(--mana-accent-hover)] disabled:opacity-50"
                                    >
                                      Admit
                                    </button>
                                  ) : null}
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => void run(`Issued ID card for ${name}.`, () => eduApi.issueIdCard(institutionId, id))}
                                    className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 py-1 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)] disabled:opacity-50"
                                  >
                                    Issue ID
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedStudentId(id)}
                                    className="rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--card)]"
                                  >
                                    {isSelected ? 'Selected' : 'Inspect'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Record Cards */}
                  <div className="flex flex-col divide-y divide-[var(--border)] md:hidden">
                    {pagedStudents.map((st) => {
                      const id = Number(st.id);
                      const name = personName(st, `Student #${id}`);
                      const adm = textOf(st, 'admission_number', 'admissionNumber', 'id');
                      const rawStatus = textOf(st, 'status');
                      const isSelected = selectedStudentId === id;

                      return (
                        <article
                          key={id}
                          className={`flex flex-col gap-2 p-4 ${isSelected ? 'bg-[var(--edu-primary-tint)]' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="edu-mono text-xs font-medium text-[var(--muted-foreground)]">{adm}</span>
                            <StatusPill tone={statusTone(rawStatus)}>{formatStatus(rawStatus)}</StatusPill>
                          </div>
                          <p className="text-sm font-semibold text-[var(--foreground)]">{name}</p>
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {st.status === 'APPLIED' ? (
                              <button
                                type="button"
                                disabled={saving || !admitTo}
                                onClick={() => void run(`${name} admitted.`, () => eduApi.admitStudent(institutionId, id, { ...admitTo }))}
                                className="min-h-9 rounded-lg bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                              >
                                Admit
                              </button>
                            ) : null}
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void run(`Issued ID card for ${name}.`, () => eduApi.issueIdCard(institutionId, id))}
                              className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] disabled:opacity-50"
                            >
                              Issue ID
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedStudentId(id)}
                              className="min-h-9 rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--primary)]"
                            >
                              {isSelected ? 'Selected' : 'Inspect'}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Pagination Footer */}
              <nav aria-label="Table pagination" className="flex items-center justify-between border-t border-[var(--border)] bg-[var(--card)] px-4 py-3">
                <span className="edu-mono text-xs text-[var(--muted-foreground)]">
                  Page {safePage} of {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--muted)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </nav>
            </div>
          )}
        </div>
      ) : null}

      {tab === 'guardians' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Add Guardian Link</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3">
              <Input type="number" min={1} aria-label="Guardian account number" placeholder="Guardian's account number" value={guardianUserId} onChange={(e) => setGuardianUserId(e.target.value)} />
              <select aria-label="Guardian relationship" className={selectClass} value={guardianRelation} onChange={(e) => setGuardianRelation(e.target.value)}>
                <option value="PARENT">Parent</option>
                <option value="FATHER">Father</option>
                <option value="MOTHER">Mother</option>
                <option value="GUARDIAN">Guardian</option>
              </select>
              <label className="flex items-center gap-2 text-sm text-[var(--foreground)]">
                <input type="checkbox" checked={guardianPickup} onChange={(e) => setGuardianPickup(e.target.checked)} />
                May collect the student
              </label>
              <div className="space-y-2 sm:col-span-3">
                <p className="text-xs text-[var(--muted-foreground)]">The guardian needs an account in this community. They confirm the link in their own portal before they can see the student.</p>
                <Button size="sm" disabled={saving || !selectedStudentId || !Number(guardianUserId)} onClick={() => void run('Guardian invited. They now need to accept the link.', async () => {
                  await eduApi.addGuardian(institutionId, selectedStudentId, {
                    guardianUserId: Number(guardianUserId),
                    relationship: guardianRelation,
                    primaryContact: guardians.length === 0,
                    pickupAuthorized: guardianPickup,
                  });
                  setGuardianUserId('');
                })}>Link Guardian</Button>
              </div>
            </CardContent>
          </Card>
          {guardians.map((g, idx) => (
            <Card key={String(g.id ?? idx)}>
              <CardContent className="flex items-center justify-between p-4 text-sm">
                <span>{textOf(g, 'guardian_name', 'guardian_email', 'guardian_user_id')} · {textOf(g, 'relationship')} · {textOf(g, 'guardian_phone', 'guardian_email')}</span>
                <StatusPill tone={statusTone(textOf(g, 'status'))}>{formatStatus(textOf(g, 'status'))}</StatusPill>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === 'documents' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Attach Student Document</CardTitle></CardHeader>
            <CardContent>
              <form className="flex flex-wrap items-center gap-3" onSubmit={(e) => void attachDocument(e)}>
                <select aria-label="Document type" className={`${selectClass} sm:w-auto`} value={docType} onChange={(e) => setDocType(e.target.value)}>
                  <option value="BIRTH_CERTIFICATE">Birth Certificate</option>
                  <option value="TRANSFER_CERTIFICATE">Transfer Certificate</option>
                  <option value="ACADEMIC_CERTIFICATE">Previous Marksheet or Certificate</option>
                  <option value="MEDICAL">Medical</option>
                  <option value="PHOTO">Photo</option>
                  <option value="OTHER">ID Proof or Other</option>
                </select>
                <input type="file" required accept={DOCUMENT_TYPES} aria-label="Document file" className="min-w-0 flex-1 text-sm" onChange={(e) => setDocFile(e.target.files?.[0] ?? null)} />
                <Button type="submit" size="sm" disabled={saving || !selectedStudentId || !docFile}>{saving ? 'Saving…' : 'Add Document'}</Button>
              </form>
            </CardContent>
          </Card>
          {documents.map((d, idx) => {
            const docStatus = textOf(d, 'status', 'review_status');
            return (
              <Card key={String(d.id ?? idx)}>
                <CardContent className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                  <span>{textOf(d, 'display_name', 'document_type').replaceAll('_', ' ')} · version {textOf(d, 'version_number')}</span>
                  <div className="flex items-center gap-2">
                    <StatusPill tone={statusTone(docStatus)}>{formatStatus(docStatus)}</StatusPill>
                    {d.status === 'PENDING' ? (
                      <>
                        <Button size="sm" variant="outline" disabled={saving} onClick={() => void run('Document approved.', () => eduApi.reviewStudentDocument(institutionId, Number(d.id), { status: 'APPROVED' }))}>Approve</Button>
                        <Button size="sm" variant="outline" disabled={saving} onClick={() => void run('Document rejected.', () => eduApi.reviewStudentDocument(institutionId, Number(d.id), { status: 'REJECTED' }))}>Reject</Button>
                      </>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}

      {tab === 'medical' ? (
        <Card>
          <CardHeader><CardTitle>Medical Profile</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Input placeholder="Blood group (e.g. O+)" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} />
            <Input placeholder="Allergies / conditions" value={allergies} onChange={(e) => setAllergies(e.target.value)} />
            <p className="text-xs text-[var(--muted-foreground)] sm:col-span-2">Current saved blood group: {textOf(medical, 'blood_group', 'bloodGroup')}</p>
            <div className="sm:col-span-2">
              <Button size="sm" disabled={saving || !selectedStudentId || !medicalReady} onClick={() => void run('Medical profile saved.', () => eduApi.updateStudentMedical(institutionId, selectedStudentId, {
                // The server replaces the whole record, so what is not on this form is sent back unchanged.
                conditions: medical.conditions ?? undefined,
                vaccinations: medical.vaccinations ?? undefined,
                emergencyNotes: medical.emergency_notes ?? undefined,
                doctorName: medical.doctor_name ?? undefined,
                bloodGroup: bloodGroup.trim() || undefined,
                allergies: allergies.trim() || undefined,
              }))}>Save Medical Profile</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {tab === 'transfers' ? (
        <Card>
          <CardHeader><CardTitle>Move Student to Another Section</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Pick label="New section" rows={setup.sections} value={targetSectionId} onChange={setTargetSectionId} />
            <Field label="Reason"><Input value={transferReason} onChange={(e) => setTransferReason(e.target.value)} /></Field>
            <div className="sm:col-span-2">
              <Button size="sm" disabled={saving || !selectedStudentId || !targetSectionId || !transferReason.trim()} onClick={() => void run('Student moved to the new section.', async () => {
                const scope = sectionScope(setup.sections.find((row) => Number(row.id) === targetSectionId));
                if (!scope) throw new Error('This section has no campus or academic year.');
                await eduApi.transferStudent(institutionId, selectedStudentId, { ...scope, reason: transferReason.trim() });
                setTransferReason(''); setTargetSectionId(0);
              })}>Submit Transfer</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {tab === 'promotions' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Bulk Student Import (JSON Array)</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <textarea rows={4} className="edu-mono w-full rounded-lg border border-[var(--border)] bg-[var(--card)] p-2.5 text-xs text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none focus:ring-1 focus:ring-[var(--primary)]" placeholder='[{"givenName":"Aarav","familyName":"Rao","admissionNumber":"ADM-901"}]' value={bulkJson} onChange={(e) => setBulkJson(e.target.value)} />
              <div className="max-w-sm"><Pick label="Campus for these students" rows={setup.branches} value={branchId} onChange={setChosenBranchId} /></div>
              <Button size="sm" disabled={saving || !bulkJson.trim() || !branchId} onClick={() => void run('Students imported. Admit them from the roster.', async () => {
                await eduApi.bulkImportStudents(institutionId, importRows(bulkJson, branchId));
                setBulkJson('');
              })}>Run Bulk Import</Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Promotion History ({promotions.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {promotions.length === 0 ? <p className="text-xs text-[var(--muted-foreground)]">No bulk promotions recorded yet.</p> : promotions.map((p, idx) => (
                <div key={String(p.id ?? idx)} className="flex items-center justify-between rounded-lg border border-[var(--border)] p-3">
                  <span>{textOf(p, 'academic_year', 'from_section_id')} → {textOf(p, 'to_section_id', 'status')}</span>
                  <StatusPill tone={statusTone(textOf(p, 'status'))}>{formatStatus(textOf(p, 'status'))}</StatusPill>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
