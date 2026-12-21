export const ADDITIONAL_PAYMENT_TITLES = {
  PAYMENT_REQUIRED: 'Payment required',
  GENERATING_INVOICE: 'Generating invoice...',
  YOUR_INVOICE: 'Your invoice',
  CHOOSE_PAYMENT_METHOD: 'Choose payment method',
  BANK_TRANSFER: 'Pay by bank transfer',
  PROOF_OF_PAYMENT: 'Provide proof of payment',
  PROCESSING_PAYMENT: 'Processing additional payment',
  PAYMENT_RECEIVED: 'Payment received',
  PAYMENT_UNSUCCESSFUL: 'The payment was unsuccessful',
  UNAVAILABLE: 'Additional payment unavailable',
  WITHDRAWN: 'Additional payment request withdrawn',
} as const;

export const ADDITIONAL_PAYMENT_BUTTONS = {
  MAKE_ADDITIONAL_PAYMENT: 'Make additional payment',
  BACK_TO_APPLICATION_SUMMARY: 'Back to application summary',
  VIEW_APPLICATION_SUMMARY: 'View application summary',
  RETURN_TO_APPLICATION_SUMMARY: 'Return to application summary',
  GENERATE_INVOICE: 'Generate invoice',
  DOWNLOAD_INVOICE: 'Download invoice',
  CONTINUE_TO_PAYMENT: 'Continue to payment',
  PAY_BY_CARD: 'Pay by card',
  PAY_BY_BANK_TRANSFER: 'Pay by bank transfer',
  CONFIRM_PAYMENT: 'Confirm payment',
} as const;

export const ADDITIONAL_PAYMENT_COPY = {
  SUMMARY_CARD_TITLE: 'Additional payment request',
  BANK_TRANSFER_DETAILS_SUMMARY: 'I cannot pay by card and need another way to pay',
  PENDING_PREVIOUS_PAYMENT_BANNER:
    "We're checking your previous payment. This can take a few minutes - please do not start another payment.",
  NO_MONEY_TAKEN: 'No money has been taken from your account.',
  REQUEST_REMAINS_OPEN: 'This additional payment request remains open until payment is successfully completed.',
  TOTAL_AMOUNT_LABEL: 'Total amount payable',
  SUMMARY_TOTAL_AMOUNT_LABEL: 'Total amount',
  NOT_PROVIDED: 'Not provided',
  INVOICE_NUMBER_LABEL: 'Invoice number',
  PAYMENT_REFERENCE_LABEL: 'Payment reference number',
  TRANSACTION_NUMBER_ROW_LABEL: 'Transaction number',
  DATE_REQUESTED_LABEL: 'Date requested',
  INVOICE_DESCRIPTION_LABEL: 'Invoice description',
  PAYMENT_STATUS_LABEL: 'Payment status',
  INVOICE_LABEL: 'Invoice',
  UNAVAILABLE_BODY: 'There is no additional payment request to show for this application.',
  WITHDRAWN_BODY: 'This additional payment request has been withdrawn. You do not need to pay it.',
  BREADCRUMB_APPLICATIONS: 'Applications',
  BREADCRUMB_APPLICATION_FALLBACK: 'Application',
} as const;

export const ADDITIONAL_PAYMENT_STATUS_LABELS: Record<string, string> = {
  NOT_PAID: 'Not paid',
  PROCESSING_ADDITIONAL_PAYMENT: 'Processing additional payment',
  PAID: 'Paid',
  WITHDRAWN: 'Request withdrawn',
};

export const ADDITIONAL_PAYMENT_STATUS_TAG_CLASS: Record<string, string> = {
  NOT_PAID: 'govuk-tag govuk-tag--red',
  PROCESSING_ADDITIONAL_PAYMENT: 'govuk-tag govuk-tag--blue',
  PAID: 'govuk-tag govuk-tag--green',
  WITHDRAWN: 'govuk-tag govuk-tag--grey',
};

export const ADDITIONAL_PAYMENT_ERRORS = {
  GENERIC: 'Something went wrong. Please try again.',
  LOAD_FAILED: 'The additional payment request could not be loaded.',
  INVOICE_GENERATION_FAILED: 'The invoice could not be generated. Please try again.',
  PAYMENT_INITIATION_FAILED: 'Unable to start the card payment. Please try again.',
  CONFIRM_FAILED: 'The payment could not be confirmed. Please try again.',
  CARD_CHECK_DELAYED:
    'We could not confirm your card payment yet. Wait a few minutes, then refresh this page to check again.',
  AMOUNT_UNAVAILABLE: 'The payment amount is not available. Please return to the application summary and try again.',
  ALREADY_SETTLED: 'This additional payment request has already been settled and can no longer be paid.',  ATTEMPT_IN_PROGRESS: "We're checking a previous payment attempt. Please wait a moment and try again.",
  BANK_TRANSFER_IN_PROGRESS:
    'You have already chosen to pay by bank transfer. Provide proof of payment to complete this additional payment.',
} as const;

export const CARD_RECONCILE_MAX_TRIES = 5;
export const CARD_RECONCILE_RETRY_MS = 3000;

export const ADDITIONAL_PAYMENT_PAGE_IDS = {
  APPLICATION_SUMMARY: 'additional-payment.application-summary',
  PAYMENT_REQUIRED: 'additional-payment.payment-required',
  YOUR_INVOICE: 'additional-payment.your-invoice',
  CHOOSE_PAYMENT_METHOD: 'additional-payment.choose-payment-method',
  CARD_PAYMENT_RESULT: 'additional-payment.card-payment-result',
  PAY_BY_BANK_TRANSFER: 'additional-payment.pay-by-bank-transfer',
  PROVIDE_PROOF_OF_PAYMENT: 'additional-payment.provide-proof-of-payment',
  PAYMENT_CONFIRMATION: 'additional-payment.payment-confirmation',
} as const;

export type AdditionalPaymentPageId = (typeof ADDITIONAL_PAYMENT_PAGE_IDS)[keyof typeof ADDITIONAL_PAYMENT_PAGE_IDS];
