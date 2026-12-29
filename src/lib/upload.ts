import { api } from './api';

export const DOCUMENT_TYPES = 'application/pdf,image/jpeg,image/png';

/** Uploads a file to the school's storage and returns its id. The server only accepts it later for the same place it was uploaded for. */
export async function uploadEducationFile(file: File, moduleId: string, communityId: number | null | undefined): Promise<string> {
  if (!communityId) throw new Error('Choose a community before uploading files.');
  const form = new FormData();
  form.append('file', file);
  form.append('request', new Blob([JSON.stringify({ module: 'EDUCATION', moduleId, communityId })], { type: 'application/json' }));
  const saved = await api.postForm<{ id?: string }>('/media/upload', form, { timeoutMs: 120_000 });
  if (!saved.id) throw new Error('The file was uploaded, but the server did not return its id.');
  return saved.id;
}
