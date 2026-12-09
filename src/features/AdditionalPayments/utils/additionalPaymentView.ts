import type { AdditionalPaymentRequest } from '../services/additionalPaymentsService';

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
  if (request.status === 'PAID' || request.status === 'PROCESSING') {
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
  return step || 'invoice';
}
