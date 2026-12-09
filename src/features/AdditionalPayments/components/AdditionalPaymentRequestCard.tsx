import React from 'react';
import { Link } from 'react-router-dom';
import { buildInvoiceDownloadUrl } from '../../../hooks/useInvoiceStatus';
import { additionalPaymentAmount, AdditionalPaymentRequest, validAdditionalAmount } from '../services/additionalPaymentsService';
import { formatAdditionalPaymentDate } from '../utils/additionalPaymentDisplay';
import {
  ADDITIONAL_PAYMENT_BUTTONS,
  ADDITIONAL_PAYMENT_COPY,
  ADDITIONAL_PAYMENT_STATUS_LABELS,
  ADDITIONAL_PAYMENT_STATUS_TAG_CLASS,
} from '../constants/additionalPayments';
import PaymentSummaryRow from './PaymentSummaryRow';

interface AdditionalPaymentRequestCardProps {
  applicationId: string;
  basePath: string;
  request: AdditionalPaymentRequest;
}

const AdditionalPaymentRequestCard: React.FC<AdditionalPaymentRequestCardProps> = ({
  applicationId,
  basePath,
  request,
}) => {
  const isBacs = Boolean(request.transaction_number);
  const canPay = request.status === 'NOT_PAID' && validAdditionalAmount(request.amount_pence);

  return (
    <div className="govuk-summary-card govuk-!-margin-top-0">
      <div className="govuk-summary-card__title-wrapper">
        <h2 className="govuk-summary-card__title">{ADDITIONAL_PAYMENT_COPY.SUMMARY_CARD_TITLE}</h2>
      </div>
      <div className="govuk-summary-card__content">
        <dl className="govuk-summary-list">
          {request.status !== 'NOT_PAID' && (
            <PaymentSummaryRow
              label={isBacs ? ADDITIONAL_PAYMENT_COPY.TRANSACTION_NUMBER_ROW_LABEL : ADDITIONAL_PAYMENT_COPY.PAYMENT_REFERENCE_LABEL}
              value={
                isBacs
                  ? request.transaction_number?.trim() || 'Not provided'
                  : request.latest_attempt?.provider_reference || request.latest_attempt?.provider_payment_id || '-'
              }
            />
          )}
          <PaymentSummaryRow label={ADDITIONAL_PAYMENT_COPY.DATE_REQUESTED_LABEL} value={formatAdditionalPaymentDate(request.requested_at)} />
          <PaymentSummaryRow label={ADDITIONAL_PAYMENT_COPY.INVOICE_DESCRIPTION_LABEL} value={request.description || '-'} />
          <PaymentSummaryRow
            label={ADDITIONAL_PAYMENT_COPY.INVOICE_LABEL}
            value={
              request.invoice_number ? (
                <a className="govuk-link" href={buildInvoiceDownloadUrl(applicationId, request.invoice_number)}>
                  {request.invoice_number}
                </a>
              ) : (
                '-'
              )
            }
          />
          <PaymentSummaryRow label={ADDITIONAL_PAYMENT_COPY.TOTAL_AMOUNT_LABEL} value={additionalPaymentAmount(request.amount_pence)} />
          <PaymentSummaryRow
            label={ADDITIONAL_PAYMENT_COPY.PAYMENT_STATUS_LABEL}
            value={
              <strong className={ADDITIONAL_PAYMENT_STATUS_TAG_CLASS[request.status]}>
                {ADDITIONAL_PAYMENT_STATUS_LABELS[request.status]}
              </strong>
            }
          />
        </dl>
      </div>
      {canPay && (
        <div className="govuk-button-group govuk-!-margin-top-4 govuk-!-margin-left-4">
          <Link className="govuk-button" to={`${basePath}/${request.request_id}`}>
            {ADDITIONAL_PAYMENT_BUTTONS.MAKE_ADDITIONAL_PAYMENT}
          </Link>
        </div>
      )}
    </div>
  );
};

export default AdditionalPaymentRequestCard;
