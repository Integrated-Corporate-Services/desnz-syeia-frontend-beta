import React, { useEffect, useState } from 'react';
import RevealAnnouncement from '../../../../components/commonFormFields/RevealAnnouncement';
import ObjectionPage from '../components/ObjectionPage';
import { OBJECTION_ROUTES } from '../constants/objectionRoutes';
import { OBJECTOR_TYPE_LABELS } from '../constants/objectionContent';
import { useObjectionForm } from '../hooks/useObjectionForm';
import { publicObjectionService } from '../services/publicObjectionService';
import type { ObjectorType } from '../types/objectionJourney';

const HEADING = 'Who are you submitting this objection for?';
const ORGANISATION_CONDITIONAL_ID = 'conditional-objector-type-organisation';
// The same announcement as the shared RadioGroup reveal.
const REVEAL_MESSAGE = 'More information is needed. A new question is shown below.';

const OPTIONS: { value: ObjectorType; id: string; label: string; hint: string }[] = [
  { value: 'myself', id: 'objector-type', label: OBJECTOR_TYPE_LABELS.myself, hint: 'You are submitting your own objection' },
  { value: 'organisation', id: 'objector-type-organisation', label: OBJECTOR_TYPE_LABELS.organisation, hint: 'You are authorised to submit the objection on behalf of a private company' },
  {
    value: 'representative',
    id: 'objector-type-representative',
    label: OBJECTOR_TYPE_LABELS.representative,
    hint: 'You are submitting an objection on behalf of someone else. For example, you are acting as a legal representative, agent or are submitting on behalf of a family member or other organisation.',
  },
];

/** SYEIA-2931: who the objection is for; decides whether objector names are asked for. */
const WhoIsObjectingPage: React.FC = () => {
  const { journey, saving, errors, errorFor, clearError, save, navigate, changing, withChange, backTo } = useObjectionForm();
  const [objectorType, setObjectorType] = useState<ObjectorType | null>(null);
  const [organisationName, setOrganisationName] = useState('');
  const error = errorFor('objector-type');
  const organisationNameError = errorFor('objector-organisation-name');

  useEffect(() => {
    if (journey?.objectorType) setObjectorType(journey.objectorType);
    if (journey?.objectorOrganisationName) setOrganisationName(journey.objectorOrganisationName);
  }, [journey?.objectorType, journey?.objectorOrganisationName]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const saved = await save(() => publicObjectionService.chooseObjectorType(
      objectorType,
      objectorType === 'organisation' ? organisationName : undefined
    ));
    if (!saved) return;
    if (!changing) navigate(OBJECTION_ROUTES.OBJECTION);
    // Changing to a representative from check your answers still needs the objector names (an organisation is the objector).
    else if (saved.objectorType === 'representative' && !saved.objectorNames.length) navigate(withChange(OBJECTION_ROUTES.OBJECTOR_NAMES));
    else navigate(OBJECTION_ROUTES.CHECK_ANSWERS);
  };

  return (
    <ObjectionPage title={HEADING} backTo={backTo(OBJECTION_ROUTES.ADDRESS)} errors={errors}>
      {journey && (
        <form onSubmit={submit} noValidate>
          <div className={`govuk-form-group${error ? ' govuk-form-group--error' : ''}`}>
            <fieldset className="govuk-fieldset" aria-describedby={error ? 'objector-type-error' : undefined}>
              <legend className="govuk-fieldset__legend govuk-fieldset__legend--l">
                <span className="govuk-caption-l">Order {journey.reference}</span>
                <h1 className="govuk-fieldset__heading">{HEADING}</h1>
              </legend>
              {error && <p className="govuk-error-message" id="objector-type-error"><span className="govuk-visually-hidden">Error:</span> {error}</p>}
              <div className="govuk-radios" data-module="govuk-radios">
                {OPTIONS.map((option) => (
                  <React.Fragment key={option.value}>
                  <div className="govuk-radios__item">
                    <input
                      className="govuk-radios__input"
                      id={option.id}
                      name="objector-type"
                      type="radio"
                      value={option.value}
                      aria-describedby={`${option.id}-hint`}
                      aria-controls={option.value === 'organisation' ? ORGANISATION_CONDITIONAL_ID : undefined}
                      checked={objectorType === option.value}
                      onChange={() => {
                        setObjectorType(option.value);
                        clearError('objector-type');
                        // The organisation name input is only shown for the organisation option, so its error goes with it.
                        if (option.value !== 'organisation') clearError('objector-organisation-name');
                      }}
                    />
                    <label className="govuk-label govuk-radios__label" htmlFor={option.id}>{option.label}</label>
                    <div className="govuk-hint govuk-radios__hint" id={`${option.id}-hint`}>{option.hint}</div>
                  </div>
                  {option.value === 'organisation' && objectorType === 'organisation' && (
                    <div className="govuk-radios__conditional" id={ORGANISATION_CONDITIONAL_ID}>
                      <div className={`govuk-form-group${organisationNameError ? ' govuk-form-group--error' : ''}`}>
                        <label className="govuk-label" htmlFor="objector-organisation-name">Enter the organisation name</label>
                        {organisationNameError && (
                          <p className="govuk-error-message" id="objector-organisation-name-error">
                            <span className="govuk-visually-hidden">Error:</span> {organisationNameError}
                          </p>
                        )}
                        <input
                          className={`govuk-input govuk-!-width-one-third${organisationNameError ? ' govuk-input--error' : ''}`}
                          id="objector-organisation-name"
                          name="objectorOrganisationName"
                          type="text"
                          autoComplete="organization"
                          aria-describedby={organisationNameError ? 'objector-organisation-name-error' : undefined}
                          value={organisationName}
                          onChange={(event) => { setOrganisationName(event.target.value); clearError('objector-organisation-name'); }}
                        />
                      </div>
                    </div>
                  )}
                  </React.Fragment>
                ))}
              </div>
              {/* Outside the conditional block: the live region must exist before the organisation question appears. */}
              <RevealAnnouncement shown={objectorType === 'organisation'} message={REVEAL_MESSAGE} />
            </fieldset>
          </div>
          {objectorType === 'representative' && (
            <div className="govuk-warning-text">
              <span className="govuk-warning-text__icon" aria-hidden="true">!</span>
              <strong className="govuk-warning-text__text">
                <span className="govuk-warning-text__assistive">Warning</span>
                You must have the agreement of a person or organisation to submit an objection on their behalf.
              </strong>
            </div>
          )}
          <button className="govuk-button" type="submit" disabled={saving}>Continue</button>
        </form>
      )}
    </ObjectionPage>
  );
};

export default WhoIsObjectingPage;
