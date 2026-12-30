import React, { useEffect, useCallback, useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useApplication } from "../../../../hooks/useApplication";
import { applicationApiService } from "../../../../services/applicationApiService";
import { useAuthUserContext } from "../../../../context/AuthUserContext";
import type { AuthUser } from "../../../../types/auth";
import type { ApplicationParty } from "../../../../types/application";
import { useGetApplicationId } from "../../../../hooks/useGetApplicationId";
import { useRoleBasedNetworkOperators } from "../hooks/useRoleBasedNetworkOperators";
import { useAdditionalContacts } from "../hooks/useAdditionalContacts";
import { useNetworkOperatorForm } from "../hooks/useNetworkOperatorForm";
import { useApplicationSync } from "../hooks/useApplicationSync";
import { useCoordinatorOptions } from "../hooks/useCoordinatorOptions";
import { useRoleBasedLogic } from "../hooks/useRoleBasedLogic";
import { useNWLProgress } from "../../hooks/useNWLProgress";
import { createLogger } from "../../../../utils/logger";
import PageTitle from "../../../../components/PageTitle";
import Details from "../../../../components/Details";
import { useBreadcrumb } from "../../../../context/BreadcrumbContext";
import CoordinatorCombobox from "../components/CoordinatorCombobox";
import SaveForLaterButton from "../../components/SaveForLaterButton";
import { useSaveForLater } from "../../hooks/useSaveForLater";
import { NWL_SUBSECTIONS } from "../../TaskList/utils/nwlProgressUtils";
import "../../../../styles/ApplicantDetails.css";

const logger = createLogger('NetworkOperatorDetails');

const NWL_BASE_URL = "/nwl";

import {
  MAX_REFERENCE_LENGTH,
  BREADCRUMBS,
  FORM_ERRORS,
} from "../constants/networkOperatorDetails";

const NetworkOperatorDetails: React.FC = () => {
  const { user } = useAuthUserContext();
  const navigate = useNavigate();
  const location = useLocation();
  const appId = useGetApplicationId();
  const errorSummaryRef = React.useRef<HTMLDivElement>(null);
  const [submitFailTick, setSubmitFailTick] = useState(0);

  const stateOrgId = location.state?.organisationId;
  const stateOrgName = location.state?.organisationName;

  const { application, setApplication, fetchApplication, createNewApplication } = useApplication();
  const applicationParty = application?.application_party;

  useBreadcrumb(
    <nav className="govuk-breadcrumbs" aria-label="Breadcrumb">
      <ol className="govuk-breadcrumbs__list">
        <li className="govuk-breadcrumbs__list-item" aria-current="false">
          <Link
            className="govuk-breadcrumbs__link"
            to={`${NWL_BASE_URL}/${
              application?.application_id || ""
            }/task-list`}
          >
            {BREADCRUMBS.TASK_LIST}
          </Link>
        </li>
        <li className="govuk-breadcrumbs__list-item" aria-current="true">
          {BREADCRUMBS.NETWORK_OPERATOR}
        </li>
      </ol>
    </nav>
  );

  const {
    networkOperatorRef,
    setNetworkOperatorRef,
    selectedOrgName,
    setSelectedOrgName,
    selectedOrganisation,
    setSelectedOrganisation,
    errors,
    setErrors,
    showErrorSummary,
    setShowErrorSummary,
    validateForm,
    handleOperatorChange: handleOperatorChangeBase,
  } = useNetworkOperatorForm();

  const {
    additionalContacts,
    emailAddress,
    emailInputError,
    setEmailAddress,
    handleAddContact,
    handleDeleteContact,
    setAdditionalContacts,
    clearEmailInputError,
    contactStatus,
  } = useAdditionalContacts();

  const organisationId =
    application?.application_party?.organisation_id || stateOrgId;
  const organisationName =
    application?.application_party?.organisation_name || stateOrgName || "";

  const { coordinators, loading: coordinatorsLoading } = useRoleBasedNetworkOperators();
  const [hasLoaded, setHasLoaded] = useState(false);
  const { updateProgress } = useNWLProgress(appId || undefined);

  const options = useCoordinatorOptions({
    coordinators,
    organisationId,
    organisationName,
  });

  const { filteredOptions } = useRoleBasedLogic({
    coordinators,
    options,
    setSelectedOrgName,
    setSelectedOrganisation,
    additionalContacts,
    setAdditionalContacts,
  });

  useEffect(() => {
    if (showErrorSummary || emailInputError) {
      errorSummaryRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitFailTick, emailInputError]);

  useEffect(() => {
    if (appId) {
      fetchApplication(appId).then(() => {
        if (stateOrgId && stateOrgName && application?.application_id) {
          setApplication({
            ...application,
            application_id: application.application_id,
            application_party: {
              ...application?.application_party,
              organisation_id: stateOrgId,
              organisation_name: stateOrgName,
              party_type:
                application?.application_party?.party_type ||
                "Network Operator",
              line1: application?.application_party?.line1 || "",
              is_primary: true,
            },
          });
        }
      }).finally(() => setHasLoaded(true));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appId]);


  useApplicationSync({
    application,
    options: filteredOptions,
    onReferenceSync: setNetworkOperatorRef,
    onCoordinatorSync: (name, org) => {
      setSelectedOrgName(name);
      setSelectedOrganisation(org);
    },
    onContactsSync: setAdditionalContacts,
  });

  const saveForLater = useSaveForLater({
    subsection: NWL_SUBSECTIONS.APPLICANT_DETAILS,
    values: { selectedOrgName, networkOperatorRef, additionalContacts, emailAddress },
    ready: hasLoaded && !coordinatorsLoading,
    beforeSave: async () => {
      if (!application?.application_id) return;
      const organisation_id =
        selectedOrganisation?.organisation_id ?? applicationParty?.organisation_id ?? undefined;
      if (!organisation_id) return;

      const result = await applicationApiService.saveNetworkOperator({
        application_id: appId,
        operator_ref: networkOperatorRef,
        organisation_id,
        person_id: selectedOrganisation?.person_id ?? applicationParty?.contact_person_id ?? undefined,
        contact_id: selectedOrganisation?.contact_id ?? applicationParty?.contact_id ?? undefined,
        role: "APPLICANT",
        is_primary: true,
        contact_isconfirmed: applicationParty?.contact_isconfirmed,
        type: application.type,
        // Part-typed email addresses are left out so they do not block the save
        additional_contact:
          additionalContacts
            .map((email) => email.trim())
            .filter((email) => /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(email))
            .join(",") || null,
      });
      if (!result?.application) throw new Error("Applicant details were not saved");
    },
  });

  const handleOperatorChange = useCallback(
    (selectedName: string) => {
      handleOperatorChangeBase(selectedName, filteredOptions);
    },
    [handleOperatorChangeBase, filteredOptions]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      setSubmitFailTick((t) => t + 1);
      return;
    }

    try {
      let app = application;
      const created_by = (user as AuthUser)?.user_id || "";
      const additionalContactString =
        additionalContacts
          .map((email) => email.trim())
          .filter((email) => email.length > 0)
          .join(",") || null;

      if (!app) {
        const newAppData = {
          type: "NWL",
          operator_ref: networkOperatorRef,
          status: "DRAFT",
          created_by: created_by,
        };
        app = await createNewApplication(newAppData);
        
        if (app?.application_id) {
          navigate(
            `${NWL_BASE_URL}/${app.application_id}/network-operator-contact-details`,
            { replace: true }
          );
        }
      } else {
        const saveData = {
          application_id: appId,
          operator_ref: networkOperatorRef,
          organisation_id: selectedOrganisation?.organisation_id,
          person_id: selectedOrganisation?.person_id,
          contact_id: selectedOrganisation?.contact_id,
          role: "APPLICANT", 
          is_primary: true,
          contact_isconfirmed: applicationParty?.contact_isconfirmed,
          type: application?.type,
          additional_contact: additionalContactString,
        };

        const result = await applicationApiService.saveNetworkOperator(saveData);

        const targetAppId = result?.application?.application_id || app.application_id;
        if (targetAppId) {
          await updateProgress('Applicant details', 'Completed');
        }


        if (result?.application?.application_id) {
          navigate(
            `${NWL_BASE_URL}/${result.application.application_id}/network-operator-contact-details`,
            { replace: true }
          );
        } else {
          navigate(
            `${NWL_BASE_URL}/${app.application_id}/network-operator-contact-details`,
            { replace: true }
          );
        }
      }
    } catch (error) {
      logger.error('Failed to save network operator:', error);
    }
  };

  return (
    <>
      <PageTitle title="Applicant details" />
            <div className="govuk-width-container">
              <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <h1 className="govuk-heading-l">Applicant details</h1>
            {(showErrorSummary || emailInputError) && (
              <div
                ref={errorSummaryRef}
                className="govuk-error-summary"
                data-module="govuk-error-summary"
                tabIndex={-1}
                role="alert"
                aria-labelledby="applicant-details-error-summary-title"
              >
                <h2 className="govuk-error-summary__title" id="applicant-details-error-summary-title">
                  There is a problem
                </h2>
                <div className="govuk-error-summary__body">
                  <ul className="govuk-list govuk-error-summary__list">
                    {errors.map((err, idx) => (
                      <li key={idx}>
                        <a href={`#${err.includes('contact name') ? 'location' : 'networkOperatorRef'}`}>{err}</a>
                      </li>
                    ))}
                    {emailInputError && (
                      <li>
                        <a href="#emailAddress">{emailInputError}</a>
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            )}
            <form onSubmit={handleSubmit} noValidate>
              <div
                className={`govuk-form-group${
                  errors.includes(FORM_ERRORS.MISSING_OPERATOR)
                    ? " govuk-form-group--error"
                    : ""
                }`}
              >
                <label
                  className="govuk-label govuk-label--s"
                  htmlFor="location"
                  id="location-label"
                >
                  Applicant contact name
                </label>
                <div id="location-hint" className="govuk-hint">
                  This person will be the designated contact for this application and all official correspondence will be addressed to them.
                </div>
                {errors.includes(FORM_ERRORS.MISSING_OPERATOR) && (
                  <p id="location-error" className="govuk-error-message">
                    <span className="govuk-visually-hidden">Error:</span>
                    {FORM_ERRORS.MISSING_OPERATOR}
                  </p>
                )}
                <CoordinatorCombobox
                  id="location"
                  labelId="location-label"
                  describedBy={`location-hint${
                    errors.includes(FORM_ERRORS.MISSING_OPERATOR)
                      ? " location-error"
                      : ""}`}
                  value={selectedOrgName}
                  options={filteredOptions.flatMap((option, index) =>
                    option.person_name
                      ? [{
                          id: `${option.organisation_id || "no-org"}-${option.person_name}-${index}`,
                          label: option.person_name,
                          value: option.person_name,
                        }]
                      : [],
                  )}
                  onChange={handleOperatorChange}
                  error={errors.includes(FORM_ERRORS.MISSING_OPERATOR)}
                />
              </div>
              <div
                className="govuk-visually-hidden"
                role="status"
                aria-live="polite"
                aria-atomic="true"
              >
                {contactStatus}
              </div>
              {additionalContacts.length > 0 && (
                <ul className="govuk-list">
                  {additionalContacts.map((email, idx) => (
                    <li
                      key={idx}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        borderBottom: "1px solid #eee",
                        padding: "4px 0",
                      }}
                    >
                      <span>{email}</span>
                      <button
                        type="button"
                        className="govuk-link govuk-link--no-visited-state additional-contact__delete-link"
                        onClick={() => handleDeleteContact(email)}
                        aria-label={`Delete contact ${email}`}
                      >
                        Delete contact
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {/* Additional contacts */}
              <h2 className="govuk-heading-s govuk-!-margin-bottom-2">
                Additional contacts
              </h2>
              <div id="additional-contacts-hint" className="govuk-hint">
                You can add email addresses for anyone who should receive updates for this application.
              </div>
              <div className={`govuk-form-group${
                emailInputError ? " govuk-form-group--error" : ""
              }`}>
                <label
                  className="govuk-label govuk-label--s govuk-!-margin-bottom-2"
                  htmlFor="emailAddress"
                >
                  Email address (optional)
                </label>
                {emailInputError && (
                  <p id="emailAddress-error" className="govuk-error-message">
                    <span className="govuk-visually-hidden">Error:</span>
                    {emailInputError}
                  </p>
                )}
                <input
                  className={`govuk-input${
                    emailInputError ? " govuk-input--error" : ""
                  }`}
                  id="emailAddress"
                  name="emailAddress"
                  type="email"
                  value={emailAddress}
                  onChange={(e) => {
                    setEmailAddress(e.target.value);
                    if (emailInputError) clearEmailInputError();
                  }}
                  autoComplete="email"
                  aria-describedby={`additional-contacts-hint${
                    emailInputError ? " emailAddress-error" : ""
                  }`}
                  aria-invalid={!!emailInputError}
                />
              </div>
              <button
                type="button"
                className="govuk-button govuk-button--secondary"
                onClick={handleAddContact}
                style={{ marginBottom: "1rem" }}
              >
                Add another
              </button>

              {/* Applicant reference details */}
              <div
                className={`govuk-form-group${
                  errors.includes(FORM_ERRORS.MISSING_REFERENCE) ||
                  errors.includes(FORM_ERRORS.INVALID_REFERENCE)
                    ? " govuk-form-group--error"
                    : ""
                }`}
              >
                <label
                  className="govuk-label govuk-label--s govuk-!-margin-bottom-2"
                  htmlFor="networkOperatorRef"
                >
                  Applicant's reference (optional)
                </label>
                {(errors.includes(FORM_ERRORS.MISSING_REFERENCE) ||
                  errors.includes(FORM_ERRORS.INVALID_REFERENCE)) && (
                  <p id="networkOperatorRef-error" className="govuk-error-message">
                    <span className="govuk-visually-hidden">Error:</span>
                    {errors.find(
                      (e) =>
                        e === FORM_ERRORS.MISSING_REFERENCE ||
                        e === FORM_ERRORS.INVALID_REFERENCE,
                    )}
                  </p>
                )}
                <input
                  className={`govuk-input${
                    errors.includes(FORM_ERRORS.MISSING_REFERENCE) ||
                    errors.includes(FORM_ERRORS.INVALID_REFERENCE)
                      ? " govuk-input--error"
                      : ""
                  }`}
                  id="networkOperatorRef"
                  name="networkOperatorRef"
                  type="text"
                  maxLength={MAX_REFERENCE_LENGTH}
                  value={networkOperatorRef}
                  onChange={(e) => {
                    setNetworkOperatorRef(e.target.value);
                    // Clear errors when user starts typing
                    if (errors.length > 0) {
                      const filteredErrors = errors.filter(
                        (error) => 
                          error !== FORM_ERRORS.MISSING_REFERENCE &&
                          error !== FORM_ERRORS.INVALID_REFERENCE
                      );
                      if (filteredErrors.length !== errors.length) {
                        setErrors(filteredErrors);
                        if (filteredErrors.length === 0) {
                          setShowErrorSummary(false);
                        }
                      }
                    }
                  }}
                  aria-describedby={`${
                    errors.includes(FORM_ERRORS.MISSING_REFERENCE) ||
                    errors.includes(FORM_ERRORS.INVALID_REFERENCE)
                      ? "networkOperatorRef-error"
                      : ""
                  }`}
                  aria-invalid={errors.includes(FORM_ERRORS.MISSING_REFERENCE) || errors.includes(FORM_ERRORS.INVALID_REFERENCE)}
                />
              </div>

              <Details id="applicant-not-listed" summary="What to do when an applicant is not listed">
                <p>
                  You must contact the team coordinator in your organisation
                  that you want to create an application for to provide you
                  with access to their organisation.
                </p>
                <p>
                  If you do not know who the team coordinator is then contact
                  the service desk for advice at{" "}
                  <a
                    className="govuk-link"
                    href="mailto:xxx@desnz.com"
                  >
                    xxx@desnz.com
                  </a>
                </p>
              </Details>

              {/* Call to action buttons */}
              <div className="govuk-button-group govuk-!-static-margin-top-6">
                <button
                  type="submit"
                  className="govuk-button"
                  data-module="govuk-button"
                >
                  Continue
                </button>
                <SaveForLaterButton saveForLater={saveForLater} />
              </div>
            </form>
          </div>
        </div>
          </div>
    </>
  );
};

export default NetworkOperatorDetails;
