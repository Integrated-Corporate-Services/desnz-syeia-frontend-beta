import type { AdditionalPaymentAttempt, AdditionalPaymentRequest } from '../services/additionalPaymentsService';
import { ADDITIONAL_PAYMENT_PAGE_IDS, type AdditionalPaymentPageId } from '../constants/additionalPayments';

export type AdditionalPaymentStep =
  | ''
  | '/invoice'
  | '/payment-method'
  | '/bank-transfer'
  | '/proof'
  | '/result'
  | '/processing';

export type AdditionalPaymentView =
  | 'loading'
  | 'unavailable'
  | 'withdrawn'
  | 'receipt'
  | 'generating'
  | 'invoice'
  | AdditionalPaymentStep;

export const OPEN_ATTEMPT_STATUSES = ['INITIATING', 'ACTIVE', 'UNKNOWN'];

export function isOpenAttempt(attempt: AdditionalPaymentAttempt | null | undefined): boolean {
  return Boolean(attempt && OPEN_ATTEMPT_STATUSES.includes(attempt.status));
}

export function getOpenBankTransferAttempt(
  request: AdditionalPaymentRequest | null | undefined
): AdditionalPaymentAttempt | null {
  const attempt = request?.latest_attempt ?? null;
  return attempt && attempt.method === 'BACS' && isOpenAttempt(attempt) ? attempt : null;
}

export function hasOutstandingCardAttempt(request: AdditionalPaymentRequest | null | undefined): boolean {
  const attempt = request?.latest_attempt ?? null;
  return Boolean(attempt && attempt.method !== 'BACS' && attempt.status !== 'FAILED');
}

export function getReconcilableCardAttempt(
  request: AdditionalPaymentRequest | null | undefined
): AdditionalPaymentAttempt | null {
  const attempt = request?.latest_attempt ?? null;
  return attempt && attempt.method === 'CARD' && isOpenAttempt(attempt) && attempt.provider_payment_id
    ? attempt
    : null;
}

export interface AdditionalPaymentPendingInput {
  request: AdditionalPaymentRequest | null;
  step: AdditionalPaymentStep;
}

export function isAdditionalPaymentPending({ request, step }: AdditionalPaymentPendingInput): boolean {
  if (request?.status !== 'NOT_PAID') {
    return false;
  }
  if (getOpenBankTransferAttempt(request)) {
    return false;
  }
  const latestStatus = request.latest_attempt?.status;
  return (
    hasOutstandingCardAttempt(request) ||
    (step === '/result' && latestStatus !== 'FAILED') ||
    step === '/processing'
  );
}

const BANK_TRANSFER_STEPS: AdditionalPaymentStep[] = ['/bank-transfer', '/proof', '/invoice'];

export interface AdditionalPaymentViewInput {
  loading: boolean;
  request: AdditionalPaymentRequest | null;
  pending: boolean;
  generating: boolean;
  step: AdditionalPaymentStep;
}

export function getAdditionalPaymentView({
  loading,
  request,
  pending,
  generating,
  step,
}: AdditionalPaymentViewInput): AdditionalPaymentView {
  if (loading) {
    return 'loading';
  }
  if (!request) {
    return 'unavailable';
  }
  if (request.status === 'WITHDRAWN') {
    return 'withdrawn';
  }
  if (request.status === 'PAID' || request.status === 'PROCESSING_ADDITIONAL_PAYMENT') {
    return 'receipt';
  }
  if (pending) {
    return '/payment-method';
  }
  if (generating) {
    return 'generating';
  }
  if (!request.invoice_number) {
    return 'invoice';
  }
  const hasOpenBankTransfer = Boolean(getOpenBankTransferAttempt(request));
  if (hasOpenBankTransfer && !BANK_TRANSFER_STEPS.includes(step)) {
    return '/bank-transfer';
  }
  if (!hasOpenBankTransfer && (step === '/bank-transfer' || step === '/proof')) {
    return '/payment-method';
  }
  return step || 'invoice';
}

const STEP_PAGE_IDS: Partial<Record<AdditionalPaymentStep, AdditionalPaymentPageId>> = {
  '/payment-method': ADDITIONAL_PAYMENT_PAGE_IDS.CHOOSE_PAYMENT_METHOD,
  '/bank-transfer': ADDITIONAL_PAYMENT_PAGE_IDS.PAY_BY_BANK_TRANSFER,
  '/proof': ADDITIONAL_PAYMENT_PAGE_IDS.PROVIDE_PROOF_OF_PAYMENT,
  '/result': ADDITIONAL_PAYMENT_PAGE_IDS.CARD_PAYMENT_RESULT,
  '/processing': ADDITIONAL_PAYMENT_PAGE_IDS.PAYMENT_CONFIRMATION,
};

export function additionalPaymentPageId(
  view: AdditionalPaymentView,
  step: AdditionalPaymentStep,
  hasInvoice: boolean
): AdditionalPaymentPageId {
  if (view === 'receipt') return ADDITIONAL_PAYMENT_PAGE_IDS.PAYMENT_CONFIRMATION;
  if (view === 'generating') return ADDITIONAL_PAYMENT_PAGE_IDS.PAYMENT_REQUIRED;
  const shown: AdditionalPaymentStep =
    view === 'loading' || view === 'unavailable' || view === 'withdrawn' || view === 'invoice' ? step : view;
  const page = STEP_PAGE_IDS[view === 'invoice' ? '' : shown];
  if (page) return page;
  return hasInvoice ? ADDITIONAL_PAYMENT_PAGE_IDS.YOUR_INVOICE : ADDITIONAL_PAYMENT_PAGE_IDS.PAYMENT_REQUIRED;
}
