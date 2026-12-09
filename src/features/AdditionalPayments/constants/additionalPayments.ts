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
  WITHDRAWN: 'Additional payment withdrawn',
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
  SAVE_AND_CONTINUE: 'Save and continue',
  CONFIRM_PAYMENT: 'Confirm payment',
} as const;

export const ADDITIONAL_PAYMENT_COPY = {
  SUMMARY_CARD_TITLE: 'Additional payment request',
  BANK_TRANSFER_DETAILS_SUMMARY: 'I cannot pay by card and need another way to pay',
  PENDING_PREVIOUS_PAYMENT_BANNER:
    "We're checking your previous payment. This can take a few minutes - please do not start another payment.",
  NO_MONEY_TAKEN: 'No money has been taken from your account.',
  REQUEST_REMAINS_OPEN: 'This additional payment request remains open until payment is successfully completed.',
  TRANSACTION_NUMBER_LABEL: 'Transaction number (optional)',
  TRANSACTION_NUMBER_INVALID: 'Transaction number must contain only letters, numbers, and hyphens',
  FILE_SCAN_IN_PROGRESS: 'File scan is in progress. Wait for the scan to finish before continuing.',
  UPLOAD_LABEL: 'Upload a document showing full details of the bank transfer (optional)',
  TOTAL_AMOUNT_LABEL: 'Total amount payable',
  INVOICE_NUMBER_LABEL: 'Invoice number',
  PAYMENT_REFERENCE_LABEL: 'Payment reference number',
  TRANSACTION_NUMBER_ROW_LABEL: 'Transaction number',
  DATE_REQUESTED_LABEL: 'Date requested',
  INVOICE_DESCRIPTION_LABEL: 'Invoice description',
  PAYMENT_STATUS_LABEL: 'Payment status',
  INVOICE_LABEL: 'Invoice',
  UNAVAILABLE_BODY: 'There is no additional payment request to show for this application.',
  WITHDRAWN_BODY: 'This additional payment request has been withdrawn and no payment is required.',
} as const;

export const ADDITIONAL_PAYMENT_STATUS_LABELS: Record<string, string> = {
  NOT_PAID: 'Not paid',
  PROCESSING: 'Processing additional payment',
  PAID: 'Paid',
  WITHDRAWN: 'Withdrawn',
};

export const ADDITIONAL_PAYMENT_STATUS_TAG_CLASS: Record<string, string> = {
  NOT_PAID: 'govuk-tag govuk-tag--red',
  PROCESSING: 'govuk-tag govuk-tag--blue',
  PAID: 'govuk-tag govuk-tag--green',
  WITHDRAWN: 'govuk-tag govuk-tag--grey',
};

export const ADDITIONAL_PAYMENT_ERRORS = {
  GENERIC: 'Something went wrong. Please try again.',
  LOAD_FAILED: 'The additional payment request could not be loaded.',
  INVOICE_GENERATION_FAILED: 'The invoice could not be generated. Please try again.',
  PAYMENT_INITIATION_FAILED: 'Unable to start the card payment. Please try again.',
  CONFIRM_FAILED: 'The payment could not be confirmed. Please try again.',
  AMOUNT_UNAVAILABLE: 'The payment amount is not available. Please return to the application summary and try again.',
  ALREADY_SETTLED: 'This additional payment request has already been settled and can no longer be paid.',
  ATTEMPT_IN_PROGRESS: "We're checking a previous payment attempt. Please wait a moment and try again.",
} as const;
