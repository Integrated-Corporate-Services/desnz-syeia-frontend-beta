import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import ObjectionPage from '../components/ObjectionPage';
import WithdrawalReasonInput from '../components/WithdrawalReasonInput';
import { OBJECTION_ROUTES } from '../constants/objectionRoutes';
import { OBJECTION_FIELD_IDS } from '../constants/objectionContent';
import { useObjectionForm } from '../hooks/useObjectionForm';
import { useWithdrawableObjections } from '../hooks/useWithdrawableObjections';
import { publicObjectionService } from '../services/publicObjectionService';

const HEADING = 'Select all objections to be withdrawn';
const NONE_HEADING = 'There are no objections to withdraw';
const REASON_LABEL = 'Enter a reason for withdrawal (optional)';
const SINGLE_HEADING = 'Enter a reason for withdrawal (optional)';
const SELECTION_ID = OBJECTION_FIELD_IDS.withdrawSelection;
const REASON_ID = OBJECTION_FIELD_IDS.withdrawalReason;

/**
 * SYEIA-2958: choose the objections to withdraw and give one optional reason for all of them.
 * With only one objection there is nothing to choose, so the page just asks for the reason (Figma "Withdraw").
 */
const WithdrawSelectPage: React.FC = () => {
  const { journey, saving, errors, errorFor, clearError, act, navigate } = useObjectionForm();
  const { withdrawable, loadError } = useWithdrawableObjections();
  // Until the user changes them, show the choice and reason saved on an earlier visit.
  const [picked, setPicked] = useState<string[] | null>(null);
  const [typedReason, setTypedReason] = useState<string | null>(null);
  const objections = withdrawable?.objections ?? [];
  const single = objections.length === 1 ? objections[0] : undefined;
  const selected = single ? [single.objectionId] : picked ?? withdrawable?.selected ?? [];
  const reason = typedReason ?? withdrawable?.reason ?? '';
  const selectionError = errorFor(SELECTION_ID);
  const heading = single ? SINGLE_HEADING : HEADING;

  const toggle = (objectionId: string) =>
    setPicked(selected.includes(objectionId) ? selected.filter((id) => id !== objectionId) : [...selected, objectionId]);

  const changeReason = (value: string) => {
    setTypedReason(value);
    clearError(REASON_ID);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (await act(() => publicObjectionService.selectForWithdrawal(selected, reason))) navigate(OBJECTION_ROUTES.WITHDRAW_CONFIRM);
  };

  if (loadError) return <p className="govuk-body">{loadError}</p>;
  if (!journey && errors.length) {
    // The journey could not be loaded: show why rather than an empty page.
    return (
      <ObjectionPage title={HEADING} backTo={OBJECTION_ROUTES.EMAIL} errors={errors}>
        <h1 className="govuk-heading-l">{HEADING}</h1>
      </ObjectionPage>
    );
  }
  if (!journey || !withdrawable) return null;
  const caption = `Order ${journey.reference}`;

  if (!objections.length) {
    return (
      <ObjectionPage title={NONE_HEADING} backTo={OBJECTION_ROUTES.EMAIL} errors={[]}>
        <span className="govuk-caption-l">{caption}</span>
        <h1 className="govuk-heading-l">{NONE_HEADING}</h1>
        <p className="govuk-body">
          We could not find any objections to this CPO submitted using {journey.email}, or they have already been withdrawn.
        </p>
        <p className="govuk-body">
          <Link className="govuk-link" to={OBJECTION_ROUTES.START}>Submit or withdraw another objection to a CPO</Link>
        </p>
      </ObjectionPage>
    );
  }

  return (
    <ObjectionPage title={heading} backTo={OBJECTION_ROUTES.EMAIL} errors={errors}>
      <form onSubmit={submit} noValidate>
        {single ? (
          <>
            <span className="govuk-caption-l">{caption}</span>
            <h1 className="govuk-heading-l">{heading}</h1>
            <p className="govuk-body">You will be able to review the objection before confirming withdrawal.</p>
            <div className="govuk-inset-text">
              {single.objectionReference}: {single.objectorName}
            </div>
            <WithdrawalReasonInput label={heading} headingShown value={reason} onChange={changeReason} error={errorFor(REASON_ID)} />
          </>
        ) : (
          <>
            <div className={`govuk-form-group${selectionError ? ' govuk-form-group--error' : ''}`}>
              <fieldset className="govuk-fieldset" aria-describedby={`${SELECTION_ID}-hint${selectionError ? ` ${SELECTION_ID}-error` : ''}`}>
                <legend className="govuk-fieldset__legend govuk-fieldset__legend--l">
                  <span className="govuk-caption-l">{caption}</span>
                  <h1 className="govuk-fieldset__heading">{HEADING}</h1>
                </legend>
                <div className="govuk-hint" id={`${SELECTION_ID}-hint`}>
                  You will be able to review all objections you select before confirming withdrawal.
                </div>
                {selectionError && (
                  <p className="govuk-error-message" id={`${SELECTION_ID}-error`}>
                    <span className="govuk-visually-hidden">Error:</span> {selectionError}
                  </p>
                )}
                <div className="govuk-checkboxes" data-module="govuk-checkboxes">
                  {objections.map((objection, index) => {
                    const id = index === 0 ? SELECTION_ID : `${SELECTION_ID}-${index}`;
                    return (
                      <div className="govuk-checkboxes__item" key={objection.objectionId}>
                        <input
                          className="govuk-checkboxes__input"
                          id={id}
                          name={SELECTION_ID}
                          type="checkbox"
                          value={objection.objectionId}
                          checked={selected.includes(objection.objectionId)}
                          onChange={() => { toggle(objection.objectionId); clearError(SELECTION_ID); }}
                        />
                        <label className="govuk-label govuk-checkboxes__label" htmlFor={id}>
                          {objection.objectionReference}: {objection.objectorName}
                        </label>
                      </div>
                    );
                  })}
                </div>
              </fieldset>
            </div>
            <WithdrawalReasonInput label={REASON_LABEL} value={reason} onChange={changeReason} error={errorFor(REASON_ID)} />
          </>
        )}
        <button className="govuk-button" type="submit" disabled={saving}>Continue</button>
      </form>
    </ObjectionPage>
  );
};

export default WithdrawSelectPage;
