import { buildBackendUrl } from '../../../utils/apiConfig';
import { getCsrfHeaders } from '../../../utils/csrf';
import { createLogger } from '../../../utils/logger';

const logger = createLogger('additionalPaymentsService');

export type AdditionalPaymentStatus = 'NOT_PAID' | 'PROCESSING' | 'PAID' | 'WITHDRAWN';
export type AdditionalPaymentAttemptStatus = 'INITIATING' | 'ACTIVE' | 'UNKNOWN' | 'SUCCEEDED' | 'FAILED';
export type AdditionalPaymentMethod = 'CARD' | 'BACS';

export interface AdditionalPaymentItem {
  description: string;
  amount_pence: number;
}

export interface AdditionalPaymentAttempt {
  attempt_id: string;
  request_id: string;
  method: AdditionalPaymentMethod;
  status: AdditionalPaymentAttemptStatus;
  provider_payment_id?: string | null;
  provider_reference?: string | null;
  created_at: string;
  updated_at: string;
  next_url?: string | null;
}

export interface AdditionalPaymentRequest {
  request_id: string;
  application_id: string;
  description: string;
  amount_pence: number;
  items: AdditionalPaymentItem[];
  status: AdditionalPaymentStatus;
  invoice_number?: string | null;
  requested_at: string;
  updated_at: string;
  latest_attempt?: AdditionalPaymentAttempt | null;
  transaction_number?: string | null;
}

export interface AdditionalPaymentEvidenceFile {
  fileId: string;
  filename: string;
  fileSizeBytes: number;
  uploadedAtTimestamp: string;
}

export class AdditionalPaymentError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'AdditionalPaymentError';
    this.status = status;
  }
}

const basePath = (applicationId: string): string =>
  `/api/applications/${encodeURIComponent(applicationId)}/additional-payments`;

const requestPath = (applicationId: string, requestId: string): string =>
  `${basePath(applicationId)}/${encodeURIComponent(requestId)}`;

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method || 'GET').toUpperCase();
  const isMutating = method !== 'GET' && method !== 'HEAD';

  const response = await fetch(buildBackendUrl(path), {
    ...init,
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(isMutating ? getCsrfHeaders() : {}),
      ...(init.headers || {}),
    },
  });

  if (!response.ok) {
    let message = `Request failed (HTTP ${response.status})`;
    try {
      const body = await response.json();
      message = body?.error || body?.message || message;
      // eslint-disable-next-line no-empty
    } catch {
    }
    logger.error('additionalPaymentsService request failed', { path, status: response.status, message });
    throw new AdditionalPaymentError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as unknown as T;
  }

  return (await response.json()) as T;
}

export async function listAdditionalPayments(applicationId: string): Promise<AdditionalPaymentRequest[]> {
  return request<AdditionalPaymentRequest[]>(basePath(applicationId));
}

export async function getAdditionalPayment(
  applicationId: string,
  requestId: string
): Promise<AdditionalPaymentRequest> {
  return request<AdditionalPaymentRequest>(requestPath(applicationId, requestId));
}

export async function generateAdditionalInvoice(
  applicationId: string,
  requestId: string
): Promise<AdditionalPaymentRequest> {
  return request<AdditionalPaymentRequest>(`${requestPath(applicationId, requestId)}/invoice`, {
    method: 'POST',
  });
}

export async function createAdditionalPaymentAttempt(
  applicationId: string,
  requestId: string,
  method: AdditionalPaymentMethod
): Promise<AdditionalPaymentAttempt> {
  return request<AdditionalPaymentAttempt>(`${requestPath(applicationId, requestId)}/attempts`, {
    method: 'POST',
    body: JSON.stringify({ method }),
  });
}

export async function reconcileAdditionalPaymentAttempt(
  applicationId: string,
  requestId: string,
  attemptId: string
): Promise<AdditionalPaymentAttempt> {
  return request<AdditionalPaymentAttempt>(
    `${requestPath(applicationId, requestId)}/attempts/${encodeURIComponent(attemptId)}/reconcile`,
    { method: 'POST' }
  );
}

export async function confirmAdditionalBankTransfer(
  applicationId: string,
  requestId: string,
  attemptId: string,
  transactionNumber?: string
): Promise<AdditionalPaymentRequest> {
  return request<AdditionalPaymentRequest>(
    `${requestPath(applicationId, requestId)}/attempts/${encodeURIComponent(attemptId)}/confirm`,
    {
      method: 'POST',
      body: JSON.stringify(transactionNumber ? { transactionNumber } : {}),
    }
  );
}

export async function getAdditionalEvidence(
  applicationId: string,
  requestId: string
): Promise<AdditionalPaymentEvidenceFile[]> {
  return request<AdditionalPaymentEvidenceFile[]>(`${requestPath(applicationId, requestId)}/evidence`);
}

export async function removeAdditionalEvidence(
  applicationId: string,
  requestId: string,
  fileId: string
): Promise<void> {
  await request<void>(`${requestPath(applicationId, requestId)}/evidence/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
  });
}

export function getAdditionalEvidencePresignedUrlPath(applicationId: string, requestId: string): string {
  return `${requestPath(applicationId, requestId)}/evidence/presigned-url`;
}

export function getAdditionalEvidenceConfirmPath(applicationId: string, requestId: string): string {
  return `${requestPath(applicationId, requestId)}/evidence/confirm`;
}

export function downloadAdditionalEvidenceUrl(applicationId: string, requestId: string, fileId: string): string {
  return buildBackendUrl(`${requestPath(applicationId, requestId)}/evidence/${encodeURIComponent(fileId)}`);
}

export function validAdditionalAmount(pence: number | undefined | null): boolean {
  return typeof pence === 'number' && Number.isFinite(pence) && pence > 0;
}

export function additionalPaymentAmount(pence: number): string {
  const pounds = pence / 100;
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(pounds);
}

export function trustedCardUrl(url: string | null | undefined): string | null {
  if (!url) {
    return null;
  }
  try {
    const parsed = new URL(url);
    const isHttps = parsed.protocol === 'https:';
    const isGovUkPayHost =
      parsed.hostname === 'payments.service.gov.uk' || parsed.hostname.endsWith('.payments.service.gov.uk');
    if (isHttps && isGovUkPayHost) {
      return parsed.toString();
    }
    // eslint-disable-next-line no-empty
  } catch {
  }
  logger.error('Rejected untrusted card payment redirect URL', { url });
  return null;
}
