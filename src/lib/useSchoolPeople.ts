import { useEffect, useState } from 'react';
import type { EduRecord } from '@manacommunityapp/api-sdk';
import { eduApi } from './edu';
import { job, loadJobs } from './eduForms';

/** Students and staff that forms offer as choices. Only administrators may list staff, so others are not asked to. */
export function useSchoolPeople(institutionId: number | null, canManage: boolean) {
  const [students, setStudents] = useState<EduRecord[]>([]);
  const [members, setMembers] = useState<EduRecord[]>([]);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    if (!institutionId) return;
    let current = true;
    void loadJobs([
      job('students', eduApi.listResource(institutionId, 'students'), (rows) => { if (current) setStudents(rows); }, []),
      ...(canManage ? [job('staff', eduApi.listAccessMembers(institutionId), (rows) => { if (current) setMembers(rows); }, [])] : []),
    ]).then((text) => { if (current) setProblem(text); });
    return () => { current = false; };
  }, [institutionId, canManage]);

  return { students, members, problem };
}
