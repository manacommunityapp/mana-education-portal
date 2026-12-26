import { createEducationApi } from '@manacommunityapp/api-sdk';
import { api } from './api';

export const eduApi = createEducationApi(api);
export { textOf, numOf, errorText } from './eduHelpers';
