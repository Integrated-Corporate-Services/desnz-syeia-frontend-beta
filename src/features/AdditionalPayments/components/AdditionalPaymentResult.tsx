import React from 'react';
import { Link } from 'react-router-dom';
import { ADDITIONAL_PAYMENT_BUTTONS, ADDITIONAL_PAYMENT_COPY, ADDITIONAL_PAYMENT_TITLES } from '../constants/additionalPayments';

interface AdditionalPaymentResultProps {
  summaryPath: string;
  busy: boolean;
  onRetry: () => void;
}

const AdditionalPaymentResult: React.FC<AdditionalPaymentResultProps> = ({ summaryPath, busy, onRetry }) => (
  <>
    <h1 className="govuk-heading-xl">{ADDITIONAL_PAYMENT_TITLES.PAYMENT_UNSUCCESSFUL}</h1>

    <div
      className="govuk-notification-banner"
      role="region"
      aria-labelledby="additional-payment-result-title"
      data-module="govuk-notification-banner"
    >
      <div className="govuk-notification-banner__header">
        <h2 className="govuk-notification-banner__title" id="additional-payment-result-title">
          Important
        </h2>
      </div>
      <div className="govuk-notification-banner__content">
        <p className="govuk-notification-banner__heading">{ADDITIONAL_PAYMENT_COPY.NO_MONEY_TAKEN}</p>
        <p className="govuk-body">{ADDITIONAL_PAYMENT_COPY.REQUEST_REMAINS_OPEN}</p>
      </div>
    </div>

    <div className="govuk-button-group govuk-!-margin-top-4">
      <button type="button" className="govuk-button" onClick={onRetry} disabled={busy} aria-busy={busy}>
        {busy ? 'Processing...' : ADDITIONAL_PAYMENT_BUTTONS.PAY_BY_CARD}
      </button>
      <Link className="govuk-button govuk-button--secondary" to={summaryPath}>
        {ADDITIONAL_PAYMENT_BUTTONS.RETURN_TO_APPLICATION_SUMMARY}
      </Link>
    </div>
  </>
);

export default AdditionalPaymentResult;
