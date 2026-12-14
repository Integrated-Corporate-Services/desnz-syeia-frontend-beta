import React from 'react';
import { BANK_DETAILS, PAYMENT_INFO_MESSAGES, PAYMENT_PAGE_TITLES } from '../../../constants/payment';

export const CONFIRM_BANK_TRANSFER_FIELD_ID = 'confirm-bank-transfer';

interface BankTransferInstructionsAction {
  label: string;
  onClick: () => void;
}

interface BankTransferInstructionsProps {
  paymentReference: string;
  confirmed: boolean;
  onConfirmedChange: (confirmed: boolean) => void;
  error?: string;
  onContinue: () => void;
  secondaryAction: BankTransferInstructionsAction;
}

const BankTransferInstructions: React.FC<BankTransferInstructionsProps> = ({
  paymentReference,
  confirmed,
  onConfirmedChange,
  error,
  onContinue,
  secondaryAction,
}) => (
  <>
    <h1 className="govuk-heading-xl">{PAYMENT_PAGE_TITLES.BANK_TRANSFER_PAYMENT}</h1>

    <p className="govuk-body">{PAYMENT_INFO_MESSAGES.BANK_TRANSFER_INFO}</p>

    <p className="govuk-body">You must make your payment using these banking details:</p>

    <ul className="govuk-list">
      <li>
        <strong>Account name:</strong> {BANK_DETAILS.ACCOUNT_NAME}
      </li>
      <li>
        <strong>Sort Code:</strong> {BANK_DETAILS.SORT_CODE}
      </li>
      <li>
        <strong>Account Number:</strong> {BANK_DETAILS.ACCOUNT_NUMBER}
      </li>
      <li>
        <strong>Payment reference:</strong> {paymentReference || 'Loading...'}
      </li>
    </ul>

    <div className="govuk-inset-text">{PAYMENT_INFO_MESSAGES.PAYMENT_REFERENCE_INFO}</div>

    <div className={`govuk-form-group ${error ? 'govuk-form-group--error' : ''}`}>
      {error && (
        <p id={`${CONFIRM_BANK_TRANSFER_FIELD_ID}-error`} className="govuk-error-message">
          <span className="govuk-visually-hidden">Error:</span> {error}
        </p>
      )}
      <div className="govuk-checkboxes" data-module="govuk-checkboxes">
        <div className="govuk-checkboxes__item">
          <input
            className="govuk-checkboxes__input"
            id={CONFIRM_BANK_TRANSFER_FIELD_ID}
            name={CONFIRM_BANK_TRANSFER_FIELD_ID}
            type="checkbox"
            checked={confirmed}
            onChange={(e) => onConfirmedChange(e.target.checked)}
            aria-describedby={error ? `${CONFIRM_BANK_TRANSFER_FIELD_ID}-error` : undefined}
          />
          <label className="govuk-label govuk-checkboxes__label" htmlFor={CONFIRM_BANK_TRANSFER_FIELD_ID}>
            I confirm I want to pay by bank transfer
          </label>
        </div>
      </div>
    </div>

    <div className="govuk-button-group">
      <button type="button" className="govuk-button" data-module="govuk-button" onClick={onContinue}>
        Save and continue
      </button>
      <button
        type="button"
        className="govuk-button govuk-button--secondary"
        data-module="govuk-button"
        onClick={secondaryAction.onClick}
      >
        {secondaryAction.label}
      </button>
    </div>
  </>
);

export default BankTransferInstructions;
