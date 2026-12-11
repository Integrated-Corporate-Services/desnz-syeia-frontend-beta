import React from 'react';
import { Link } from 'react-router-dom';
import {
  additionalInvoiceDownloadUrl,
  additionalPaymentAmount,
  AdditionalPaymentRequest,
} from '../services/additionalPaymentsService';
import {
  ADDITIONAL_PAYMENT_BUTTONS,
  ADDITIONAL_PAYMENT_COPY,
  ADDITIONAL_PAYMENT_PAGE_IDS,
  ADDITIONAL_PAYMENT_TITLES,
} from '../constants/additionalPayments';

interface AdditionalPaymentInvoiceProps {
  applicationId: string;
  request: AdditionalPaymentRequest;
  summaryPath: string;
  paymentMethodPath: string;
  busy: boolean;
  onGenerateInvoice: () => void;
}

const AdditionalPaymentInvoice: React.FC<AdditionalPaymentInvoiceProps> = ({
  applicationId,
  request,
  summaryPath,
  paymentMethodPath,
  busy,
  onGenerateInvoice,
}) => {
  const hasInvoice = Boolean(request.invoice_number);

  return (
    <>
      <h1 className="govuk-heading-xl">
        {hasInvoice ? ADDITIONAL_PAYMENT_TITLES.YOUR_INVOICE : ADDITIONAL_PAYMENT_TITLES.PAYMENT_REQUIRED}
      </h1>

      {hasInvoice && (
        <p className="govuk-body">
          Your invoice number is <strong>{request.invoice_number}</strong>.
        </p>
      )}

      <table className="govuk-table">
        <caption className="govuk-table__caption govuk-table__caption--m govuk-visually-hidden">
          Items for this additional payment request
        </caption>
        <thead className="govuk-table__head">
          <tr className="govuk-table__row">
            <th scope="col" className="govuk-table__header">Item</th>
            <th scope="col" className="govuk-table__header govuk-table__header--numeric">Amount</th>
          </tr>
        </thead>
        <tbody className="govuk-table__body">
          {request.items.map((item, index) => (
            <tr className="govuk-table__row" key={`${item.description}-${index}`}>
              <td className="govuk-table__cell">{item.description}</td>
              <td className="govuk-table__cell govuk-table__cell--numeric">
                {additionalPaymentAmount(item.amount_pence)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="govuk-table__row">
            <th scope="row" className="govuk-table__header">{ADDITIONAL_PAYMENT_COPY.TOTAL_AMOUNT_LABEL}</th>
            <td className="govuk-table__cell govuk-table__cell--numeric">
              <strong>{additionalPaymentAmount(request.amount_pence)}</strong>
            </td>
          </tr>
        </tfoot>
      </table>

      <div className="govuk-button-group">
        {hasInvoice ? (
          <>
            <a
              className="govuk-button govuk-button--secondary"
              href={additionalInvoiceDownloadUrl(applicationId, request.request_id, ADDITIONAL_PAYMENT_PAGE_IDS.YOUR_INVOICE)}
            >
              {ADDITIONAL_PAYMENT_BUTTONS.DOWNLOAD_INVOICE}
            </a>
            <Link className="govuk-button" to={paymentMethodPath}>
              {ADDITIONAL_PAYMENT_BUTTONS.CONTINUE_TO_PAYMENT}
            </Link>
          </>
        ) : (
          <button
            type="button"
            className="govuk-button"
            onClick={onGenerateInvoice}
            disabled={busy}
            aria-busy={busy}
          >
            {busy ? 'Generating...' : ADDITIONAL_PAYMENT_BUTTONS.GENERATE_INVOICE}
          </button>
        )}
        <Link className="govuk-button govuk-button--secondary" to={summaryPath}>
          {ADDITIONAL_PAYMENT_BUTTONS.BACK_TO_APPLICATION_SUMMARY}
        </Link>
      </div>
    </>
  );
};

export default AdditionalPaymentInvoice;
