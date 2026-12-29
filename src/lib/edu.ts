import { createEducationApi, type EduRecord } from '@manacommunityapp/api-sdk';
import { api } from './api';

export const eduApi = createEducationApi(api);
export { textOf, numOf, errorText } from './eduHelpers';

// Not in the shared client yet.
const feeStructure = (institutionId: number, structureId: number) => `/education/institutions/${institutionId}/finance/fee-structures/${structureId}`;

export const listFeeLines = (institutionId: number, structureId: number) => api.get<EduRecord[]>(`${feeStructure(institutionId, structureId)}/lines`);
export const addFeeLine = (institutionId: number, structureId: number, line: EduRecord) => api.post<EduRecord>(`${feeStructure(institutionId, structureId)}/lines`, line);
export const listInstallments = (institutionId: number, structureId: number) => api.get<EduRecord[]>(`${feeStructure(institutionId, structureId)}/installments`);
export const setInstallments = (institutionId: number, structureId: number, plan: EduRecord[]) => api.put<EduRecord>(`${feeStructure(institutionId, structureId)}/installments`, plan);
export const createEmployer = (institutionId: number, employer: EduRecord) => api.post<EduRecord>(`/education/institutions/${institutionId}/placement/employers`, employer);
