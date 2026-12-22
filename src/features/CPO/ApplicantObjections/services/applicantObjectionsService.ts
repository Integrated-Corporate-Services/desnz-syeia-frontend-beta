import { buildBackendUrl } from '../../../../utils/apiConfig';
import { handleApiError } from '../../../../utils/apiErrorHandler';
import { OBJECTIONS_MESSAGES } from '../constants/applicantObjectionsContent';
import type { ApplicantObjection, ApplicantObjectionList, ObjectionsTab } from '../types/applicantObjections';

const endpoint = (applicationId: string, path = '') =>
  buildBackendUrl(`/api/cpo/${encodeURIComponent(applicationId)}/objections${path}`);

/** The API could not return the objections; `status` is the HTTP status, if there was a response. */
export class ObjectionsLoadError extends Error {
  constructor(public readonly status?: number) {
    super(
      status === 403 ? OBJECTIONS_MESSAGES.NO_PERMISSION
        : status === 404 ? OBJECTIONS_MESSAGES.NOT_FOUND
          : OBJECTIONS_MESSAGES.LOAD_FAILED
    );
    this.name = 'ObjectionsLoadError';
  }
}

const read = async <T>(url: string): Promise<T> => {
  const response = await fetch(url, { credentials: 'include' }).catch(() => null);
  if (!response) throw new ObjectionsLoadError();
  // A session that has ended cannot be fixed by trying again: sign the user out, as other API calls do.
  if (response.status === 401) await handleApiError(response);
  if (!response.ok) throw new ObjectionsLoadError(response.status);
  return response.json();
};

export const applicantObjectionsService = {
  list: (applicationId: string, tab: ObjectionsTab, page: number) =>
    read<ApplicantObjectionList>(`${endpoint(applicationId)}?status=${tab}&page=${page}`),

  get: (applicationId: string, reference: string) =>
    read<ApplicantObjection>(endpoint(applicationId, `/${encodeURIComponent(reference)}`)),

  documentDownloadUrl: (applicationId: string, reference: string, fileId: string) =>
    endpoint(applicationId, `/${encodeURIComponent(reference)}/documents/${encodeURIComponent(fileId)}/download`),
};
