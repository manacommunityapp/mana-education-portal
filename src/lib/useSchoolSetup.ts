import { useCallback, useEffect, useState } from 'react';
import type { EduRecord } from '@manacommunityapp/api-sdk';
import { eduApi } from './edu';
import { loadProblems } from './eduForms';

export type SchoolSetup = {
  branches: EduRecord[];
  years: EduRecord[];
  classes: EduRecord[];
  sections: EduRecord[];
  courses: EduRecord[];
  allocations: EduRecord[];
  problem: string;
};

const EMPTY: SchoolSetup = { branches: [], years: [], classes: [], sections: [], courses: [], allocations: [], problem: '' };
const RESOURCES = ['branches', 'academic-years', 'classes', 'sections', 'courses', 'teacher-allocations'] as const;
const LABELS = ['campuses', 'academic years', 'classes', 'sections', 'courses', 'teacher assignments'];

/** The parts of the school that forms offer as choices. */
export function useSchoolSetup(institutionId: number | null): SchoolSetup & { reload(): Promise<void> } {
  const [setup, setSetup] = useState<SchoolSetup>(EMPTY);

  const reload = useCallback(async () => {
    if (!institutionId) {
      setSetup(EMPTY);
      return;
    }
    const results = await Promise.allSettled(RESOURCES.map((resource) => eduApi.listResource(institutionId, resource)));
    const [branches, years, classes, sections, courses, allocations] = results.map((r) => (r.status === 'fulfilled' ? r.value : []));
    setSetup({ branches, years, classes, sections, courses, allocations, problem: loadProblems(results, LABELS) });
  }, [institutionId]);

  useEffect(() => { void reload(); }, [reload]);

  return { ...setup, reload };
}
