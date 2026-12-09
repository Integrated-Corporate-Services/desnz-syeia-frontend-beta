import React from 'react';
import { Link } from 'react-router-dom';
import { additionalPaymentAmount, AdditionalPaymentRequest } from '../services/additionalPaymentsService';
import { ADDITIONAL_PAYMENT_BUTTONS, ADDITIONAL_PAYMENT_TITLES } from '../constants/additionalPayments';

interface AdditionalPaymentBankTransferProps {
  request: AdditionalPaymentRequest;
  proofPath: string;
}

const AdditionalPaymentBankTransfer: React.FC<AdditionalPaymentBankTransferProps> = ({ request, proofPath }) => (
  <>
    <h1 className="govuk-heading-xl">{ADDITIONAL_PAYMENT_TITLES.BANK_TRANSFER}</h1>

    <p className="govuk-body">
      Pay <strong>{additionalPaymentAmount(request.amount_pence)}</strong> using the following bank details.
    </p>

    <dl className="govuk-summary-list">
      <div className="govuk-summary-list__row">
        <dt className="govuk-summary-list__key">Account name</dt>
        <dd className="govuk-summary-list__value">Department for Energy Security and Net Zero</dd>
      </div>
      <div className="govuk-summary-list__row">
        <dt className="govuk-summary-list__key">Sort code</dt>
        <dd className="govuk-summary-list__value">60-70-80</dd>
      </div>
      <div className="govuk-summary-list__row">
        <dt className="govuk-summary-list__key">Account number</dt>
        <dd className="govuk-summary-list__value">10027182</dd>
      </div>
      <div className="govuk-summary-list__row">
        <dt className="govuk-summary-list__key">Payment reference</dt>
        <dd className="govuk-summary-list__value">{request.request_id}</dd>
      </div>
    </dl>

    <div className="govuk-button-group">
      <Link className="govuk-button" to={proofPath}>
        {ADDITIONAL_PAYMENT_BUTTONS.SAVE_AND_CONTINUE}
      </Link>
    </div>
  </>
);

export default AdditionalPaymentBankTransfer;
