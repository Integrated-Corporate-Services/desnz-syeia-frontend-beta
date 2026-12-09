import {
  additionalPaymentAmount,
  type AdditionalPaymentAttempt,
  type AdditionalPaymentRequest,
} from '../services/additionalPaymentsService';

export function formatAdditionalPaymentDate(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return '-';
  }
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(isoDate));
  } catch {
    return '-';
  }
}

export interface AdditionalPaymentReceiptRow {
  key: string;
  value: string;
}

export function additionalPaymentReceiptRows(
  request: AdditionalPaymentRequest | null,
  attempt: AdditionalPaymentAttempt | null | undefined
): AdditionalPaymentReceiptRow[] {
  if (!request) {
    return [];
  }

  const isBacs = attempt?.method === 'BACS';
  const rows: AdditionalPaymentReceiptRow[] = [
    {
      key: isBacs ? 'Transaction number' : 'Payment reference number',
      value: isBacs
        ? request.transaction_number?.trim() || 'Not provided'
        : attempt?.provider_reference || attempt?.provider_payment_id || '-',
    },
    { key: 'Total amount', value: additionalPaymentAmount(request.amount_pence) },
  ];

  return rows;
}
