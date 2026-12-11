import React from 'react';
import { Link } from 'react-router-dom';
import {
  additionalInvoiceDownloadUrl,
  AdditionalPaymentAttempt,
  AdditionalPaymentRequest,
} from '../services/additionalPaymentsService';
import { additionalPaymentReceiptRows } from '../utils/additionalPaymentDisplay';
import { ADDITIONAL_PAYMENT_BUTTONS, ADDITIONAL_PAYMENT_PAGE_IDS, ADDITIONAL_PAYMENT_TITLES } from '../constants/additionalPayments';
import PaymentSummaryRow from './PaymentSummaryRow';

interface AdditionalPaymentReceiptProps {
  applicationId: string;
  request: AdditionalPaymentRequest;
  attempt: AdditionalPaymentAttempt | null;
  summaryPath: string;
}

const AdditionalPaymentReceipt: React.FC<AdditionalPaymentReceiptProps> = ({
  applicationId,
  request,
  attempt,
  summaryPath,
}) => {
  const isPaid = request.status === 'PAID';
  const rows = additionalPaymentReceiptRows(request, attempt);

  return (
    <>
      <div className="govuk-panel govuk-panel--confirmation">
        <h1 className="govuk-panel__title">{isPaid ? 'Payment received' : ADDITIONAL_PAYMENT_TITLES.PROCESSING_PAYMENT}</h1>
        <div className="govuk-panel__body">
          {isPaid ? 'Paid' : ADDITIONAL_PAYMENT_TITLES.PROCESSING_PAYMENT}
        </div>
      </div>

      <dl className="govuk-summary-list govuk-!-margin-top-6">
        {rows.map((row) => (
          <PaymentSummaryRow key={row.key} label={row.key} value={row.value} />
        ))}
        <PaymentSummaryRow
          label="Invoice"
          value={
            request.invoice_number ? (
              <a className="govuk-link" href={additionalInvoiceDownloadUrl(applicationId, request.request_id, ADDITIONAL_PAYMENT_PAGE_IDS.PAYMENT_CONFIRMATION)}>
                {request.invoice_number}
              </a>
            ) : (
              '-'
            )
          }
        />
      </dl>

      <p className="govuk-body">
        This additional payment is tracked separately from your main application status, which has not changed.
      </p>

      <div className="govuk-button-group">
        <Link className="govuk-button" to={summaryPath}>
          {ADDITIONAL_PAYMENT_BUTTONS.VIEW_APPLICATION_SUMMARY}
        </Link>
      </div>
    </>
  );
};

export default AdditionalPaymentReceipt;
