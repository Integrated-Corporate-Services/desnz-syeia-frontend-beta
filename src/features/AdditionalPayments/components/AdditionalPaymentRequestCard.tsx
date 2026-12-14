import React from 'react';
import { Link } from 'react-router-dom';
import {
  additionalInvoiceDownloadUrl,
  AdditionalPaymentRequest,
  validAdditionalAmount,
} from '../services/additionalPaymentsService';
import { additionalPaymentCardRows, AdditionalPaymentCardRow } from '../utils/additionalPaymentDisplay';
import { ADDITIONAL_PAYMENT_BUTTONS, ADDITIONAL_PAYMENT_COPY, ADDITIONAL_PAYMENT_PAGE_IDS } from '../constants/additionalPayments';
import PaymentSummaryRow from './PaymentSummaryRow';

interface AdditionalPaymentRequestCardProps {
  applicationId: string;
  basePath: string;
  request: AdditionalPaymentRequest;
}

function renderValue(applicationId: string, requestId: string, row: AdditionalPaymentCardRow): React.ReactNode {
  if (row.tagClass) {
    return <strong className={row.tagClass}>{row.value}</strong>;
  }
  if (row.invoiceNumber) {
    return (
      <a className="govuk-link" href={additionalInvoiceDownloadUrl(applicationId, requestId, ADDITIONAL_PAYMENT_PAGE_IDS.APPLICATION_SUMMARY)}>
        {row.invoiceNumber}
      </a>
    );
  }
  if (row.lines) {
    return (
      <ul className="govuk-list">
        {row.lines.map((line, index) => (
          <li key={`${line}-${index}`}>{line}</li>
        ))}
      </ul>
    );
  }
  return row.value;
}

const AdditionalPaymentRequestCard: React.FC<AdditionalPaymentRequestCardProps> = ({
  applicationId,
  basePath,
  request,
}) => {
  const canPay = request.status === 'NOT_PAID' && validAdditionalAmount(request.amount_pence);

  return (
    <>
      <div className="govuk-summary-card">
        <div className="govuk-summary-card__title-wrapper">
          <h2 className="govuk-summary-card__title">{ADDITIONAL_PAYMENT_COPY.SUMMARY_CARD_TITLE}</h2>
        </div>
        <div className="govuk-summary-card__content">
          <dl className="govuk-summary-list">
            {additionalPaymentCardRows(request).map((row) => (
              <PaymentSummaryRow key={row.label} label={row.label} value={renderValue(applicationId, request.request_id, row)} />
            ))}
          </dl>
        </div>
      </div>
      {canPay && (
        <div className="govuk-button-group">
          <Link className="govuk-button" to={`${basePath}/${request.request_id}`}>
            {ADDITIONAL_PAYMENT_BUTTONS.MAKE_ADDITIONAL_PAYMENT}
          </Link>
        </div>
      )}
    </>
  );
};

export default AdditionalPaymentRequestCard;
