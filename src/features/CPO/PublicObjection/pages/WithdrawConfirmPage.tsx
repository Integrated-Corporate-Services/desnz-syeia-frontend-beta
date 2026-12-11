import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ObjectionPage from '../components/ObjectionPage';
import CpoOrderSummaryCard from '../components/CpoOrderSummaryCard';
import WithdrawableObjectionSummaryCard from '../components/WithdrawableObjectionSummaryCard';
import WithdrawalReasonSummaryCard from '../components/WithdrawalReasonSummaryCard';
import { OBJECTION_ROUTES } from '../constants/objectionRoutes';
import { OBJECTION_FIELD_IDS, OBJECTION_GUIDANCE_URL } from '../constants/objectionContent';
import { useObjectionForm } from '../hooks/useObjectionForm';
import { useWithdrawableObjections } from '../hooks/useWithdrawableObjections';
import { publicObjectionService } from '../services/publicObjectionService';

const SINGLE_HEADING = 'Confirm you want to withdraw this objection';
const MULTIPLE_HEADING = 'Confirm you want to withdraw these objections';
const CONFIRM_LABEL = 'I confirm I want to withdraw the objections shown above and understand this action cannot be undone.';
const CONFIRMED_ID = OBJECTION_FIELD_IDS.withdrawConfirmed;

/** SYEIA-2959 (and SYEIA-2946 for one objection): check the objections and reason, then confirm the withdrawal. */
const WithdrawConfirmPage: React.FC = () => {
  const { journey, setJourney, saving, errors, errorFor, clearError, act, navigate } = useObjectionForm();
  const { withdrawable, setWithdrawable, loadError } = useWithdrawableObjections();
  const [confirmed, setConfirmed] = useState(false);
  const confirmError = errorFor(CONFIRMED_ID);

  const available = withdrawable?.objections ?? [];
  const selected = withdrawable?.selected ?? [];
  const reason = withdrawable?.reason ?? '';
  const objections = available.filter((objection) => selected.includes(objection.objectionId));
  const heading = objections.length > 1 ? MULTIPLE_HEADING : SINGLE_HEADING;

  useEffect(() => {
    // Nothing chosen yet, or the choice is no longer withdrawable: choose again.
    if (withdrawable && !objections.length) navigate(OBJECTION_ROUTES.WITHDRAW, { replace: true });
  }, [withdrawable, objections.length, navigate]);

  // AC5: Remove saves the smaller selection, keeping the reason, and the card disappears.
  const remove = async (objectionId: string) => {
    const remaining = selected.filter((id) => id !== objectionId);
    if (withdrawable && await act(() => publicObjectionService.selectForWithdrawal(remaining, reason))) {
      setWithdrawable({ ...withdrawable, selected: remaining });
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const shown = objections.map((objection) => objection.objectionId);
    if (await act(() => publicObjectionService.withdraw(confirmed, shown, reason))) {
      navigate(OBJECTION_ROUTES.WITHDRAWN);
      return;
    }
    // Refused because another tab changed the objections or reason: show the saved ones, with their CPO, to be confirmed
    // again. Another tab that moved the journey to a different CPO sends the user back to choose its objections.
    publicObjectionService.get().then((latestJourney) => {
      if (latestJourney.reference !== journey?.reference) {
        navigate(OBJECTION_ROUTES.WITHDRAW, { replace: true });
        return;
      }
      const latest = latestJourney.withdrawable;
      if (!latest) return;
      const latestShown = latest.objections
        .filter((objection) => latest.selected.includes(objection.objectionId))
        .map((objection) => objection.objectionId);
      const unchanged = latest.reason === reason && latestShown.length === shown.length && latestShown.every((id) => shown.includes(id));
      if (unchanged) return;
      setJourney(latestJourney);
      setWithdrawable(latest);
      setConfirmed(false);
    }).catch(() => undefined);
  };

  if (loadError) return <p className="govuk-body">{loadError}</p>;
  if (!journey && errors.length) {
    // The journey could not be loaded: show why rather than an empty page.
    return (
      <ObjectionPage title={heading} backTo={OBJECTION_ROUTES.WITHDRAW} errors={errors}>
        <h1 className="govuk-heading-l">{heading}</h1>
      </ObjectionPage>
    );
  }
  if (!journey || !objections.length) return null;

  return (
    <ObjectionPage title={heading} backTo={OBJECTION_ROUTES.WITHDRAW} errors={errors}>
      <span className="govuk-caption-l">Order {journey.reference}</span>
      <h1 className="govuk-heading-l">{heading}</h1>
      <CpoOrderSummaryCard title={journey.title} />
      {objections.map((objection) => (
        <WithdrawableObjectionSummaryCard
          key={objection.objectionId}
          objection={objection}
          onRemove={objections.length > 1 ? () => remove(objection.objectionId) : undefined}
          removeDisabled={saving}
        />
      ))}
      {objections.length === 1 && available.length > 1 && (
        <Link className="govuk-button govuk-button--secondary" data-module="govuk-button" role="button" to={OBJECTION_ROUTES.WITHDRAW}>
          Select another objection
        </Link>
      )}
      <WithdrawalReasonSummaryCard reason={reason} />
      <form onSubmit={submit} noValidate>
        <p className="govuk-body">
          <a className="govuk-link" href={OBJECTION_GUIDANCE_URL} target="_blank" rel="noreferrer noopener">
            Read the guidance on objecting to a CPO (opens in a new tab)
          </a>{' '}
          to learn more about the process.
        </p>
        <div className={`govuk-form-group${confirmError ? ' govuk-form-group--error' : ''}`}>
          {confirmError && (
            <p className="govuk-error-message" id={`${CONFIRMED_ID}-error`}>
              <span className="govuk-visually-hidden">Error:</span> {confirmError}
            </p>
          )}
          <div className="govuk-checkboxes" data-module="govuk-checkboxes">
            <div className="govuk-checkboxes__item">
              <input
                className="govuk-checkboxes__input"
                id={CONFIRMED_ID}
                name={CONFIRMED_ID}
                type="checkbox"
                aria-describedby={confirmError ? `${CONFIRMED_ID}-error` : undefined}
                checked={confirmed}
                onChange={(event) => { setConfirmed(event.target.checked); clearError(CONFIRMED_ID); }}
              />
              <label className="govuk-label govuk-checkboxes__label" htmlFor={CONFIRMED_ID}>{CONFIRM_LABEL}</label>
            </div>
          </div>
        </div>
        <button className="govuk-button" type="submit" disabled={saving}>Withdraw</button>
      </form>
    </ObjectionPage>
  );
};

export default WithdrawConfirmPage;
