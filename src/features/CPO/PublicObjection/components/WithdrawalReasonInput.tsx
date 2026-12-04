import React from 'react';
import { characterCountMessage, OBJECTION_FIELD_IDS, WITHDRAWAL_REASON_MAX_LENGTH } from '../constants/objectionContent';

interface WithdrawalReasonInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** With one objection the label is the page heading, with the order caption above it. */
  caption?: string;
  /** The page already shows the heading, so the label is hidden but still read by screen readers. */
  headingShown?: boolean;
}

const ID = OBJECTION_FIELD_IDS.withdrawalReason;

/** SYEIA-2958 AC3, AC6: optional reason for withdrawal, up to 200 characters, with a GOV.UK character count. */
const WithdrawalReasonInput: React.FC<WithdrawalReasonInputProps> = ({ label, value, onChange, error, caption, headingShown }) => {
  const overLimit = value.length > WITHDRAWAL_REASON_MAX_LENGTH;
  const labelElement = (
    <label className={`govuk-label${caption ? ' govuk-label--l' : ''}${headingShown ? ' govuk-visually-hidden' : ''}`} htmlFor={ID}>{label}</label>
  );

  return (
    <div className={`govuk-form-group govuk-character-count${error ? ' govuk-form-group--error' : ''}`}>
      {caption && <span className="govuk-caption-l">{caption}</span>}
      {caption ? <h1 className="govuk-label-wrapper">{labelElement}</h1> : labelElement}
      {error && (
        <p className="govuk-error-message" id={`${ID}-error`}>
          <span className="govuk-visually-hidden">Error:</span> {error}
        </p>
      )}
      <textarea
        className={`govuk-textarea${error || overLimit ? ' govuk-textarea--error' : ''}`}
        id={ID}
        name={ID}
        rows={5}
        aria-describedby={`${ID}-count${error ? ` ${ID}-error` : ''}`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <div
        id={`${ID}-count`}
        className={`govuk-character-count__message${overLimit ? ' govuk-error-message' : ' govuk-hint'}`}
        aria-live="polite"
      >
        {characterCountMessage(value.length, WITHDRAWAL_REASON_MAX_LENGTH)}
      </div>
    </div>
  );
};

export default WithdrawalReasonInput;
