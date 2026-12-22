import { buildBackendUrl } from '../../../utils/apiConfig';
import { getCsrfHeaders } from '../../../utils/csrf';
import { createLogger } from '../../../utils/logger';
import type { ApplicationDocument, UploadedFile } from '../../../types/fileUpload';

const logger = createLogger('additionalPaymentsService');

export type AdditionalPaymentStatus = 'NOT_PAID' | 'PROCESSING_ADDITIONAL_PAYMENT' | 'PAID' | 'WITHDRAWN';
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
  desnz_ref?: string | null;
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

export const PAGE_ID_HEADER = 'X-Page-Id';

const requestPath = (applicationId: string, requestId: string): string =>
  `${basePath(applicationId)}/${encodeURIComponent(requestId)}`;

async function request<T>(path: string, init: RequestInit = {}, pageId?: string): Promise<T> {
  const method = (init.method || 'GET').toUpperCase();
  const isMutating = method !== 'GET' && method !== 'HEAD';

  const response = await fetch(buildBackendUrl(path), {
    ...init,
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(isMutating ? getCsrfHeaders() : {}),
      ...(pageId ? { [PAGE_ID_HEADER]: pageId } : {}),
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

/* eslint-disable @typescript-eslint/no-explicit-any */
function normalizeAttempt(raw: any, requestId: string): AdditionalPaymentAttempt {
  return {
    attempt_id: raw.attempt_id ?? raw.attemptId,
    request_id: raw.request_id ?? requestId,
    method: raw.method,
    status: raw.status,
    provider_payment_id: raw.provider_payment_id ?? raw.reference ?? null,
    provider_reference: raw.provider_reference ?? raw.reference ?? null,
    created_at: raw.created_at ?? raw.createdAt,
    updated_at: raw.updated_at ?? raw.updatedAt,
    next_url: raw.next_url ?? raw.nextUrl ?? null,
  };
}

function normalizeRequest(raw: any): AdditionalPaymentRequest {
  const requestId: string = raw.request_id ?? raw.requestId;
  const items: AdditionalPaymentItem[] = (Array.isArray(raw.items) ? raw.items : []).map((item: any) => ({
    description: item.description ?? '',
    amount_pence: item.amount_pence ?? item.amountPence ?? 0,
  }));
  const attempts: AdditionalPaymentAttempt[] = (Array.isArray(raw.attempts) ? raw.attempts : []).map(
    (attempt: any) => normalizeAttempt(attempt, requestId)
  );
  const latest = raw.latest_attempt ? normalizeAttempt(raw.latest_attempt, requestId) : latestAttempt(attempts);

  return {
    request_id: requestId,
    application_id: raw.application_id ?? raw.applicationId,
    description: raw.description ?? items[0]?.description ?? '',
    amount_pence: raw.amount_pence ?? raw.amountPence,
    items,
    status: raw.status,
    invoice_number: raw.invoice_number ?? raw.invoiceNumber ?? null,
    requested_at: raw.requested_at ?? raw.requestedAt,
    updated_at: raw.updated_at ?? raw.updatedAt,
    latest_attempt: latest,
    transaction_number:
      raw.transaction_number ?? (latest?.method === 'BACS' ? latest.provider_reference ?? null : null),
    desnz_ref: raw.desnz_ref ?? raw.desnzRef ?? null,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const attemptTime = (attempt: AdditionalPaymentAttempt): number => {
  const time = Date.parse(attempt.created_at);
  return Number.isNaN(time) ? 0 : time;
};

export function latestAttempt(attempts: AdditionalPaymentAttempt[]): AdditionalPaymentAttempt | null {
  return attempts.reduce<AdditionalPaymentAttempt | null>(
    (latest, attempt) => (!latest || attemptTime(attempt) > attemptTime(latest) ? attempt : latest),
    null
  );
}

export async function listAdditionalPayments(applicationId: string, pageId?: string): Promise<AdditionalPaymentRequest[]> {
  const body = await request<unknown>(basePath(applicationId), {}, pageId);
  const list = Array.isArray(body) ? body : (body as { requests?: unknown } | null)?.requests;
  return Array.isArray(list) ? list.map(normalizeRequest) : [];
}

export async function getAdditionalPayment(
  applicationId: string,
  requestId: string,
  pageId?: string
): Promise<AdditionalPaymentRequest> {
  return normalizeRequest(await request<unknown>(requestPath(applicationId, requestId), {}, pageId));
}

export async function generateAdditionalInvoice(
  applicationId: string,
  requestId: string,
  pageId?: string
): Promise<AdditionalPaymentRequest> {
  await request<unknown>(`${requestPath(applicationId, requestId)}/invoice`, { method: 'POST' }, pageId);
  return getAdditionalPayment(applicationId, requestId, pageId);
}

export async function createAdditionalPaymentAttempt(
  applicationId: string,
  requestId: string,
  method: AdditionalPaymentMethod,
  pageId?: string
): Promise<AdditionalPaymentAttempt> {
  const raw = await request<unknown>(
    `${requestPath(applicationId, requestId)}/attempts`,
    { method: 'POST', body: JSON.stringify({ method }) },
    pageId
  );
  return normalizeAttempt(raw, requestId);
}

export async function reconcileAdditionalPaymentAttempt(
  applicationId: string,
  requestId: string,
  attemptId: string,
  pageId?: string
): Promise<AdditionalPaymentAttempt> {
  const raw = await request<unknown>(
    `${requestPath(applicationId, requestId)}/attempts/${encodeURIComponent(attemptId)}/reconcile`,
    { method: 'POST' },
    pageId
  );
  return normalizeAttempt(raw, requestId);
}

export async function confirmAdditionalBankTransfer(
  applicationId: string,
  requestId: string,
  attemptId: string,
  transactionNumber?: string,
  pageId?: string
): Promise<AdditionalPaymentRequest> {
  const raw = await request<unknown>(
    `${requestPath(applicationId, requestId)}/attempts/${encodeURIComponent(attemptId)}/confirm`,
    {
      method: 'POST',
      body: JSON.stringify(transactionNumber ? { transactionNumber } : {}),
    },
    pageId
  );
  return normalizeRequest(raw);
}

export function additionalInvoiceDownloadUrl(applicationId: string, requestId: string, pageId: string): string {
  return buildBackendUrl(`${requestPath(applicationId, requestId)}/invoice/download?pageId=${encodeURIComponent(pageId)}`);
}

export interface AdditionalEvidence {
  uploadedFiles: UploadedFile[];
  applicationDocuments: ApplicationDocument[];
}

export async function getAdditionalEvidence(
  applicationId: string,
  requestId: string,
  pageId?: string
): Promise<AdditionalEvidence> {
  const raw = await request<Partial<AdditionalEvidence>>(`${requestPath(applicationId, requestId)}/evidence`, {}, pageId);
  return {
    uploadedFiles: Array.isArray(raw?.uploadedFiles) ? raw.uploadedFiles : [],
    applicationDocuments: Array.isArray(raw?.applicationDocuments) ? raw.applicationDocuments : [],
  };
}

export function getAdditionalEvidencePresignedUrlPath(applicationId: string, requestId: string): string {
  return `${requestPath(applicationId, requestId)}/evidence/presigned-url`;
}

export function getAdditionalEvidenceConfirmPath(applicationId: string, requestId: string): string {
  return `${requestPath(applicationId, requestId)}/evidence/confirm`;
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
