import {
  additionalPaymentAmount,
  type AdditionalPaymentAttempt,
  type AdditionalPaymentRequest,
} from '../services/additionalPaymentsService';
import {
  ADDITIONAL_PAYMENT_COPY,
  ADDITIONAL_PAYMENT_STATUS_LABELS,
  ADDITIONAL_PAYMENT_STATUS_TAG_CLASS,
} from '../constants/additionalPayments';

export interface AdditionalPaymentCardRow {
  label: string;
  value: string;
  lines?: string[];
  tagClass?: string;
  invoiceNumber?: string;
}

function statusRow(request: AdditionalPaymentRequest): AdditionalPaymentCardRow {
  return {
    label: ADDITIONAL_PAYMENT_COPY.PAYMENT_STATUS_LABEL,
    value: ADDITIONAL_PAYMENT_STATUS_LABELS[request.status] ?? request.status,
    tagClass: ADDITIONAL_PAYMENT_STATUS_TAG_CLASS[request.status],
  };
}

function totalAmountRow(request: AdditionalPaymentRequest): AdditionalPaymentCardRow {
  return {
    label: ADDITIONAL_PAYMENT_COPY.SUMMARY_TOTAL_AMOUNT_LABEL,
    value: additionalPaymentAmount(request.amount_pence),
  };
}

function itemDescriptions(request: AdditionalPaymentRequest): string[] {
  const fromItems = request.items.map((item) => item.description.trim()).filter(Boolean);
  if (fromItems.length > 0) {
    return fromItems;
  }
  return request.description ? [request.description] : [];
}

function paymentReferenceRow(request: AdditionalPaymentRequest): AdditionalPaymentCardRow {
  const attempt = request.latest_attempt;
  if (attempt?.method === 'BACS') {
    return {
      label: ADDITIONAL_PAYMENT_COPY.TRANSACTION_NUMBER_ROW_LABEL,
      value: request.transaction_number?.trim() || ADDITIONAL_PAYMENT_COPY.NOT_PROVIDED,
    };
  }
  return {
    label: ADDITIONAL_PAYMENT_COPY.PAYMENT_REFERENCE_LABEL,
    value: attempt?.provider_reference || attempt?.provider_payment_id || '-',
  };
}

export function additionalPaymentCardRows(request: AdditionalPaymentRequest): AdditionalPaymentCardRow[] {
  if (request.status === 'NOT_PAID' || request.status === 'WITHDRAWN') {
    const descriptions = itemDescriptions(request);
    return [
      totalAmountRow(request),
      { label: ADDITIONAL_PAYMENT_COPY.DATE_REQUESTED_LABEL, value: formatAdditionalPaymentDate(request.requested_at) },
      {
        label: ADDITIONAL_PAYMENT_COPY.INVOICE_DESCRIPTION_LABEL,
        value: descriptions.join(', ') || '-',
        lines: descriptions.length > 1 ? descriptions : undefined,
      },
      statusRow(request),
    ];
  }
  return [
    paymentReferenceRow(request),
    {
      label: ADDITIONAL_PAYMENT_COPY.INVOICE_LABEL,
      value: request.invoice_number || '-',
      invoiceNumber: request.invoice_number || undefined,
    },
    totalAmountRow(request),
    statusRow(request),
  ];
}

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
