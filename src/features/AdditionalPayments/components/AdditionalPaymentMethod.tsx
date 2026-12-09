import React from 'react';
import { Link } from 'react-router-dom';
import Details from '../../../components/Details';
import { additionalPaymentAmount, AdditionalPaymentRequest } from '../services/additionalPaymentsService';
import { ADDITIONAL_PAYMENT_BUTTONS, ADDITIONAL_PAYMENT_COPY, ADDITIONAL_PAYMENT_TITLES } from '../constants/additionalPayments';

interface AdditionalPaymentMethodProps {
  request: AdditionalPaymentRequest;
  summaryPath: string;
  bankTransferPath: string;
  busy: boolean;
  disabled: boolean;
  onPayByCard: () => void;
  onSelectBankTransfer: () => void;
}

const AdditionalPaymentMethod: React.FC<AdditionalPaymentMethodProps> = ({
  request,
  summaryPath,
  busy,
  disabled,
  onPayByCard,
  onSelectBankTransfer,
}) => (
  <>
    <h1 className="govuk-heading-xl">{ADDITIONAL_PAYMENT_TITLES.CHOOSE_PAYMENT_METHOD}</h1>

    <p className="govuk-body">
      You must pay <strong>{additionalPaymentAmount(request.amount_pence)}</strong> to settle this additional
      payment request.
    </p>

    <p className="govuk-body">
      Paying by card is the quickest way to settle this additional payment. You will be redirected to a secure
      payment gateway to complete the payment.
    </p>

    <div className="govuk-button-group govuk-!-margin-top-6">
      <button
        type="button"
        className="govuk-button"
        onClick={onPayByCard}
        disabled={disabled || busy}
        aria-busy={busy}
      >
        {busy ? 'Processing...' : ADDITIONAL_PAYMENT_BUTTONS.PAY_BY_CARD}
      </button>
      <Link className="govuk-button govuk-button--secondary" to={summaryPath}>
        {ADDITIONAL_PAYMENT_BUTTONS.BACK_TO_APPLICATION_SUMMARY}
      </Link>
    </div>

    <Details id="additional-payment-bank-transfer-details" summary={ADDITIONAL_PAYMENT_COPY.BANK_TRANSFER_DETAILS_SUMMARY}>
      <p className="govuk-body">
        If you cannot pay by card, you can pay this additional payment request by bank transfer (BACS) instead.
      </p>
      <p className="govuk-body">
        Your additional payment status will show as &apos;{ADDITIONAL_PAYMENT_TITLES.PROCESSING_PAYMENT}&apos;
        until we have reconciled your payment. This will not affect your main application status.
      </p>
      <button
        type="button"
        className="govuk-button govuk-button--secondary"
        onClick={onSelectBankTransfer}
        disabled={disabled || busy}
        aria-busy={busy}
      >
        {ADDITIONAL_PAYMENT_BUTTONS.PAY_BY_BANK_TRANSFER}
      </button>
    </Details>
  </>
);

export default AdditionalPaymentMethod;
