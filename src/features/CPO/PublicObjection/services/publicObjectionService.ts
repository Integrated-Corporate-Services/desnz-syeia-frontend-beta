import { buildBackendUrl } from '../../../../utils/apiConfig';
import { generateCorrelationId } from '../../../../utils/correlationId';
import { fetchCsrfToken, getCsrfHeaders } from '../../../../utils/csrf';
import { DOCUMENT_MAX_BYTES, OBJECTION_MESSAGES } from '../constants/objectionContent';
import type {
  ObjectionAction,
  ObjectionFieldError,
  ObjectionJourney,
  ObjectionJourneyResponse,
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

const send = async <T = ObjectionJourney>(method: 'POST' | 'PATCH' | 'DELETE', path: string, body: Record<string, unknown> = {}) =>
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

/** GET /journey also carries the last submit and withdrawal; a response without a revision has no journey in progress. */
const readResponse = () => read<ObjectionJourneyResponse>(endpoint());

const requireJourney = (response: ObjectionJourneyResponse): ObjectionJourney => {
  if (!response.revision) throw new ObjectionJourneyMissing();
  return response as ObjectionJourney;
};

const requireOutcome = (outcome: ObjectionSubmission | null | undefined): ObjectionSubmission => {
  if (!outcome) throw new ObjectionJourneyMissing();
  return outcome;
};

/** Saves the answers in the body (PATCH /journey); the journey comes back with a new revision. */
const saveAnswers = (answers: Record<string, unknown>) => send('PATCH', '', answers);

const requireWithdrawable = (journey: ObjectionJourney): WithdrawableObjections => {
  if (!journey.withdrawable) throw new ObjectionJourneyMissing();
  return journey.withdrawable;
};

export const publicObjectionService = {
  get: async () => requireJourney(await readResponse()),
  start: (reference: string) => send('POST', '', { reference }),
  chooseAction: (action: ObjectionAction | null) => saveAnswers({ action }),
  saveFullName: (fullName: string) => saveAnswers({ fullName }),
  saveEmail: (email: string) => send('POST', '/security-code', { email }),
  verifySecurityCode: (securityCode: string) => send('POST', '/security-code/verify', { securityCode }),
  resendSecurityCode: () => send('POST', '/security-code'),
  searchAddress: (postcode: string, property: string) => send('POST', '/address/search', { postcode, property }),
  selectAddress: (addressId: string) => saveAnswers({ addressId }),
  saveAddress: (address: { addressLine1: string; addressLine2: string; town: string; county: string; postcode: string }) =>
    saveAnswers({ address }),
  chooseObjectorType: (objectorType: ObjectorType | null, objectorOrganisationName?: string) =>
    saveAnswers({ objectorType, ...(objectorOrganisationName !== undefined ? { objectorOrganisationName } : {}) }),
  saveObjectionDetails: (objectionDetails: string) => saveAnswers({ objectionDetails }),
  uploadDocument: async (file: File) => {
    if (file.size > DOCUMENT_MAX_BYTES) {
      throw new ObjectionFieldErrors([{ field: 'document', message: OBJECTION_MESSAGES.DOCUMENT_TOO_LARGE }]);
    }
    return sendFile(file);
  },
  removeDocument: (fileId: string) => send('DELETE', `/documents/${encodeURIComponent(fileId)}`),
  /** Download of a document uploaded in this journey; the backend only serves files of this session's journey. */
  documentDownloadUrl: (fileId: string) => endpoint(`/documents/${encodeURIComponent(fileId)}/download`),
  saveObjectorNames: (objectorNames: string[]) => saveAnswers({ objectorNames }),
  /** `revision` is the journey the user checked, so the backend can refuse answers changed since then. */
  submit: (revision: string) => send<ObjectionSubmission>('POST', '/submit', { revision }),
  getSubmission: async () => requireOutcome((await readResponse()).submitted),
  getWithdrawable: async () => requireWithdrawable(requireJourney(await readResponse())),
  selectForWithdrawal: async (objectionIds: string[], reason: string) =>
    requireWithdrawable(await saveAnswers({ withdrawal: { objectionIds, reason } })),
  /** `objectionIds` are the objections the confirm page showed; the backend withdraws only if they are still the selection. */
  withdraw: (confirmed: boolean, objectionIds: string[]) => send<ObjectionSubmission>('POST', '/withdraw', { confirmed, objectionIds }),
  getWithdrawn: async () => requireOutcome((await readResponse()).withdrawn),
};
