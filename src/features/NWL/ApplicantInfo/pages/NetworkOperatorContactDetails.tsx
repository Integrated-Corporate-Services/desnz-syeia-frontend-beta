import React, { useState, useEffect, useCallback } from "react";
import { Link, useLocation } from "react-router-dom";
import { useGetApplicationId } from "../../../../hooks/useGetApplicationId";
import { useApplication } from "../../../../hooks/useApplication";
import { useContactConfirmation } from "../hooks/useContactConfirmation";
import {
  saveContactConfirmation,
  useContactDetailsSubmit,
} from "../hooks/useContactDetailsSubmit";
import { formatContactDetails } from "../utils/contactDetailsFormatter";
import { ContactDetailsSummary } from "../components/ContactDetailsSummary";
import { ContactConfirmationRadios } from "../components/ContactConfirmationRadios";
import { BREADCRUMBS, LABELS } from "../constants/contactDetailsConstants";
import PageTitle from "../../../../components/PageTitle";
import { useBreadcrumb } from "../../../../context/BreadcrumbContext";
import SaveForLaterButton from "../../components/SaveForLaterButton";
import { useSaveForLater } from "../../hooks/useSaveForLater";
import { NWL_SUBSECTIONS } from "../../TaskList/utils/nwlProgressUtils";

const NWL_BASE_URL = "/nwl";

const NetworkOperatorContactDetails: React.FC = () => {
  const [error, setErrorState] = useState<string>("");
  const [errorTick, setErrorTick] = useState(0);
  const setError = useCallback((message: string) => {
    setErrorState(message);
    if (message) setErrorTick((t) => t + 1);
  }, []);
  const errorSummaryRef = React.useRef<HTMLDivElement>(null);
  const location = useLocation();

  const { application, fetchApplication } = useApplication();
  const appId = useGetApplicationId();
  const party = application?.application_party;

  useBreadcrumb(
    <nav className="govuk-breadcrumbs" aria-label="Breadcrumb">
      <ol className="govuk-breadcrumbs__list">
        <li className="govuk-breadcrumbs__list-item" aria-current="false">
          <Link
            className="govuk-breadcrumbs__link"
            to={`${NWL_BASE_URL}/${appId}/task-list`}
          >
            {BREADCRUMBS.TASK_LIST}
          </Link>
        </li>
        <li className="govuk-breadcrumbs__list-item" aria-current="true">
          {BREADCRUMBS.CHECK_CONTACT_DETAILS}
        </li>
      </ol>
    </nav>
  );

  const [hasLoaded, setHasLoaded] = useState(false);

  // Fetch application data on mount and when navigating to this page
  useEffect(() => {
    if (appId) {
      Promise.resolve(fetchApplication(appId))
        .catch(() => undefined) // useApplication records the error
        .finally(() => setHasLoaded(true));
    }
  }, [appId, fetchApplication, location.key]);

  const { contactIsConfirmed, setContactIsConfirmed } =
    useContactConfirmation(application);

  const saveForLater = useSaveForLater({
    subsection: NWL_SUBSECTIONS.CHECK_APPLICANT_CONTACT_DETAILS,
    values: { contactIsConfirmed },
    ready: hasLoaded,
    beforeSave: async () => {
      if (!application?.application_id || contactIsConfirmed === null) return;
      await saveContactConfirmation(application, party, contactIsConfirmed);
    },
  });

  const { handleSubmit } = useContactDetailsSubmit({
    application,
    party,
    appId,
    contactIsConfirmed,
    setError,
  });

  // Format contact details for display
  const contactDetails = formatContactDetails(party);

  useEffect(() => {
    if (error) {
      errorSummaryRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errorTick]);

return (
    <>
      <PageTitle title="Check applicant contact details" />
      <div className="govuk-grid-row">
      <div className="govuk-grid-column-two-thirds">
        <h1 className="govuk-heading-xl">{LABELS.PAGE_TITLE}</h1>

        {error && (
          <div
            ref={errorSummaryRef}
            className="govuk-error-summary"
            data-module="govuk-error-summary"
            tabIndex={-1}
            aria-labelledby="contact-details-error-summary-title"
          >
            <h2 className="govuk-error-summary__title" id="contact-details-error-summary-title">There is a problem</h2>
            <div className="govuk-error-summary__body">
              <ul className="govuk-list govuk-error-summary__list">
                <li><a href="#contactIsConfirmed-yes">{error}</a></li>
              </ul>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <ContactDetailsSummary contactDetails={contactDetails} />

          <ContactConfirmationRadios
            contactIsConfirmed={contactIsConfirmed}
            setContactIsConfirmed={setContactIsConfirmed}
            setError={setError}
          />

          <div className="govuk-button-group govuk-!-static-margin-top-6">
            <button
              type="submit"
              className="govuk-button"
              data-module="govuk-button"
            >
              {LABELS.CONTINUE}
            </button>
            <SaveForLaterButton saveForLater={saveForLater} />
          </div>
        </form>
      </div>
    </div>
    </>
  );
};

export default NetworkOperatorContactDetails;
