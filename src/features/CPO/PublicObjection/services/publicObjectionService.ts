import { buildBackendUrl } from '../../../../utils/apiConfig';
import { generateCorrelationId } from '../../../../utils/correlationId';
import { fetchCsrfToken, getCsrfHeaders } from '../../../../utils/csrf';
import { DOCUMENT_MAX_BYTES, OBJECTION_MESSAGES } from '../constants/objectionContent';
import type {
  ObjectionAction,
  ObjectionFieldError,
  ObjectionJourney,
  ObjectionSubmission,
  ObjectorType,
  WithdrawableObjections,
} from '../types/objectionJourney';

/** The API rejected one or more answers; each error names the field it belongs to. */
export class ObjectionFieldErrors extends Error {
  constructor(public readonly errors: ObjectionFieldError[]) {
    super(errors[0]?.message ?? 'Validation failed');
    this.name = 'ObjectionFieldErrors';
  }
}

/** The API is rate limiting this client; repeating the request straight away will not help. */
export class ObjectionRateLimited extends Error {
  constructor() {
    super(OBJECTION_MESSAGES.TOO_MANY_REQUESTS);
    this.name = 'ObjectionRateLimited';
  }
}

/** The session has no journey (it expired or was never started). */
export class ObjectionJourneyMissing extends Error {
  constructor() {
    super('No objection journey');
    this.name = 'ObjectionJourneyMissing';
  }
}

const BASE_PATH = '/api/cpo/public-objection';
const endpoint = (path = '') => buildBackendUrl(`${BASE_PATH}/journey${path}`);

const readJourney = async <T = ObjectionJourney>(response: Response): Promise<T> => {
  if (response.ok) return response.json();
  const body = await response.json().catch(() => ({}));
  if (response.status === 400 && Array.isArray(body.errors)) throw new ObjectionFieldErrors(body.errors);
  if (response.status === 404) throw new ObjectionJourneyMissing();
  if (response.status === 429) throw new ObjectionRateLimited();
  throw new Error(OBJECTION_MESSAGES.SERVICE_ERROR);
};

const csrf = async () => {
  let csrfHeaders = getCsrfHeaders();
  if (!csrfHeaders['X-CSRF-Token']) {
    await fetchCsrfToken();
    csrfHeaders = getCsrfHeaders();
  }
  return csrfHeaders;
};

// fetch rejects (for example "Failed to fetch") when no answer comes back: every page shows the service error instead.
const call = async (url: string, init: RequestInit) => {
  try {
    return await fetch(url, init);
  } catch {
    throw new Error(OBJECTION_MESSAGES.SERVICE_ERROR);
  }
};

const read = async <T = ObjectionJourney>(url: string) =>
  readJourney<T>(await call(url, { credentials: 'include', headers: { 'X-Correlation-ID': generateCorrelationId() } }));

/**
 * Sends a change with the CSRF token. These public endpoints only answer 403 for a rejected token, so after a 403
 * the token is fetched again and the request is retried once.
 */
const withCsrf = async (request: (csrfHeaders: Record<string, string>) => Promise<Response>) => {
  const response = await request(await csrf());
  if (response.status !== 403) return response;
  await fetchCsrfToken();
  return request(getCsrfHeaders());
};

const send = async <T = ObjectionJourney>(method: 'POST' | 'PUT' | 'DELETE', path: string, body: Record<string, unknown> = {}) =>
  readJourney<T>(await withCsrf((csrfHeaders) => call(endpoint(path), {
    method,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', 'X-Correlation-ID': generateCorrelationId(), ...csrfHeaders },
    body: JSON.stringify(body),
  })));

// The file is the request body; its name travels in a header so the backend can stream it straight to storage.
const sendFile = async (file: File) =>
  readJourney(await withCsrf((csrfHeaders) => call(endpoint('/documents/upload'), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name),
      'X-Correlation-ID': generateCorrelationId(),
      ...csrfHeaders,
    },
    body: file,
  })));

export const publicObjectionService = {
  get: () => read(endpoint()),
  start: (reference: string) => send('POST', '', { reference }),
  chooseAction: (action: ObjectionAction | null) => send('PUT', '/action', { action }),
  saveFullName: (fullName: string) => send('PUT', '/full-name', { fullName }),
  saveEmail: (email: string) => send('PUT', '/email', { email }),
  verifySecurityCode: (securityCode: string) => send('POST', '/security-code', { securityCode }),
  resendSecurityCode: () => send('POST', '/security-code/resend'),
  searchAddress: (postcode: string, property: string) => send('POST', '/address/search', { postcode, property }),
  selectAddress: (addressId: string) => send('PUT', '/address/select', { addressId }),
  saveAddress: (address: { addressLine1: string; addressLine2: string; town: string; county: string; postcode: string }) =>
    send('PUT', '/address', address),
  chooseObjectorType: (objectorType: ObjectorType | null, objectorOrganisationName?: string) =>
    send('PUT', '/objector-type', { objectorType, ...(objectorOrganisationName !== undefined ? { objectorOrganisationName } : {}) }),
  saveObjectionDetails: (objectionDetails: string) => send('PUT', '/objection', { objectionDetails }),
  uploadDocument: async (file: File) => {
    if (file.size > DOCUMENT_MAX_BYTES) {
      throw new ObjectionFieldErrors([{ field: 'document', message: OBJECTION_MESSAGES.DOCUMENT_TOO_LARGE }]);
    }
    return sendFile(file);
  },
  removeDocument: (fileId: string) => send('DELETE', `/documents/${encodeURIComponent(fileId)}`),
  /** Download of a document uploaded in this journey; the backend only serves files of this session's journey. */
  documentDownloadUrl: (fileId: string) => endpoint(`/documents/${encodeURIComponent(fileId)}/download`),
  saveObjectorNames: (objectorNames: string[]) => send('PUT', '/objector-names', { objectorNames }),
  /** `revision` is the journey the user checked, so the backend can refuse answers changed since then. */
  submit: (revision: string) => send<ObjectionSubmission>('POST', '/submit', { revision }),
  getSubmission: () => read<ObjectionSubmission>(buildBackendUrl(`${BASE_PATH}/submitted`)),
  getWithdrawable: () => read<WithdrawableObjections>(endpoint('/withdrawable')),
  selectForWithdrawal: (objectionIds: string[], reason: string) =>
    send<{ selected: string[]; reason: string }>('PUT', '/withdraw-selection', { objectionIds, reason }),
  /** `objectionIds` are the objections the confirm page showed; the backend withdraws only if they are still the selection. */
  withdraw: (confirmed: boolean, objectionIds: string[]) => send<ObjectionSubmission>('POST', '/withdraw', { confirmed, objectionIds }),
  getWithdrawn: () => read<ObjectionSubmission>(buildBackendUrl(`${BASE_PATH}/withdrawn`)),
};
