import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { S37_BASE_URL } from '../../../constants/s37';
import { getConsultationDetailsById, saveRequestAlreadySent } from '../../../services/consultationService';
import { ConsultationType, isLpaJourney } from '../../../constants/consultationType';
import log from '../../../logger';
import PageTitle from '../../../components/PageTitle';
import { useBreadcrumb } from '../../../context/BreadcrumbContext';

const ConsultationInitialQuestion: React.FC = () => {
  const { applicationId, consultationId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(location.search);
  const consultationName = searchParams.get('consultationName') || 'Consultee';

  const [alreadySent, setAlreadySent] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isLpa, setIsLpa] = useState<boolean | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Fetch consultation details and redirect if not LPA
  useEffect(() => {
    const fetchConsultationDetails = async () => {
      if (!consultationId) {
        setIsLoading(false);
        return;
      }

      try {
        log.debug('[ConsultationInitialQuestion] Fetching consultation details', { consultationId });
        const consultationDetails = await getConsultationDetailsById(consultationId);
        
        // If consultation type is PUBLIC, redirect to PublicNoticesEvidence page
        if (consultationDetails?.consultationType === ConsultationType.PUBLIC) {
          log.info('[ConsultationInitialQuestion] Redirecting to public notices page for PUBLIC consultation');
          navigate(
            `${S37_BASE_URL}/${applicationId}/consultation/${consultationId}/public-notices?consultationName=${encodeURIComponent(consultationName)}`,
            { replace: true } // Replace history entry to fix browser back button navigation
          );
          return;
        }
        
        // Non-LPA consultees follow a shorter journey but still start with the "already sent" question
        setIsLpa(isLpaJourney(consultationDetails?.consultationType || ''));
        
        setAlreadySent(
          typeof consultationDetails?.requestAlreadySent === 'boolean'
            ? (consultationDetails.requestAlreadySent ? 'yes' : 'no')
            : ''
        );
        setIsLoading(false);
      } catch (error) {
        log.error('[ConsultationInitialQuestion] Error fetching consultation details:', error);
        setError('We could not load the consultation details. Refresh the page and try again.');
        setIsLoading(false);
      }
    };

    fetchConsultationDetails();
  }, [consultationId, applicationId, consultationName, navigate]);

  const handleSaveAndContinue = async () => {
    if (isSaving) return;
    if (isLpa === null) {
      setError('We could not load the consultation details. Refresh the page and try again.');
      return;
    }
    if (!alreadySent) {
      setError('Select yes if you have already sent a consultation request to this organisation');
      return;
    }

    setIsSaving(true);
    try {
      if (consultationId) {
        await saveRequestAlreadySent(consultationId, alreadySent === 'yes');
      }
    } catch (err) {
      log.error('[ConsultationInitialQuestion] Error saving answer:', err);
      setError('There was a problem saving your answer. Try again.');
      setIsSaving(false);
      return;
    }
    setIsSaving(false);

    if (alreadySent === 'yes') {
      // Navigate to provide evidence page (existing ConsultationRequestPage)
      navigate(`${S37_BASE_URL}/${applicationId}/consultation/${consultationId}/consultation-request?consultationName=${encodeURIComponent(consultationName)}`);
    } else {
      // "No": LPAs first confirm the applicant details; other consultees go straight to their contact details
      const nextPage = isLpa ? 'initial-consultation-question' : 'consultee-contact-details';
      navigate(`${S37_BASE_URL}/${applicationId}/consultation/${consultationId}/${nextPage}?consultationName=${encodeURIComponent(consultationName)}`);
    }
  };

  // const handleSaveForLater = () => {
  //   navigate(`${S37_BASE_URL}/${applicationId}/consultation-details`);
  // };

  useBreadcrumb(
    <nav className="govuk-breadcrumbs" aria-label="Breadcrumb">
      <ol className="govuk-breadcrumbs__list">
        <li className="govuk-breadcrumbs__list-item">
          <Link className="govuk-breadcrumbs__link" to={`${S37_BASE_URL}/${applicationId}/task-list`}>
            Task list
          </Link>
        </li>
        <li className="govuk-breadcrumbs__list-item">
          <Link className="govuk-breadcrumbs__link" to={`${S37_BASE_URL}/${applicationId}/consultation-details`}>
            Manage consultation
          </Link>
        </li>
        <li className="govuk-breadcrumbs__list-item" aria-current="page">
          Consultation request
        </li>
      </ol>
    </nav>
  );

  return (
    <>
      <PageTitle title="Consultation request" />
            <div className="govuk-width-container">
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
                      {isLoading ? (
              <div className="govuk-body">Loading...</div>
            ) : (
              <>
                {error && (
              <div className="govuk-error-summary govuk-!-width-two-thirds" aria-labelledby="error-summary-title" role="alert" data-module="govuk-error-summary">
                <h2 className="govuk-error-summary__title" id="error-summary-title">
                  There is a problem
                </h2>
                <div className="govuk-error-summary__body">
                  <ul className="govuk-list govuk-error-summary__list">
                    <li>
                      <a href="#already-sent">{error}</a>
                    </li>
                  </ul>
                </div>
              </div>
            )}

            <h1 className="govuk-heading-l">
              <span className="govuk-caption-xl govuk-!-margin-top-0">{consultationName}</span>
              Consultation request
            </h1>

            <form noValidate>
              <div className={`govuk-form-group ${error ? 'govuk-form-group--error' : ''}`}>
                <fieldset className="govuk-fieldset" >
                  <legend className="govuk-fieldset__legend govuk-fieldset__legend--m">
                    <h2 className="govuk-fieldset__heading">
                      Have you already sent a consultation request to this organisation?
                    </h2>
                  </legend>
                  {error && (
                    <p id="already-sent-error" className="govuk-error-message">
                      <span className="govuk-visually-hidden">Error:</span> {error}
                    </p>
                  )}
                  <div className="govuk-radios" data-module="govuk-radios">
                    <div className="govuk-radios__item">
                      <input
                        className="govuk-radios__input"
                        id="already-sent-yes"
                        name="already-sent"
                        type="radio"
                        value="yes"
                        checked={alreadySent === 'yes'}
                        disabled={isSaving}
                        onChange={(e) => {
                          setAlreadySent(e.target.value);
                          setError('');
                        }}
                      />
                      <label className="govuk-label govuk-radios__label" htmlFor="already-sent-yes">
                        Yes
                      </label>
                    </div>
                    <div className="govuk-radios__item">
                      <input
                        className="govuk-radios__input"
                        id="already-sent-no"
                        name="already-sent"
                        type="radio"
                        value="no"
                        checked={alreadySent === 'no'}
                        disabled={isSaving}
                        onChange={(e) => {
                          setAlreadySent(e.target.value);
                          setError('');
                        }}
                      />
                      <label className="govuk-label govuk-radios__label" htmlFor="already-sent-no">
                        No
                      </label>
                      <div className="govuk-hint govuk-radios__hint">
                        We will help you create the consultation request.
                      </div>
                    </div>
                  </div>
                </fieldset>
              </div>

              <div className="govuk-button-group">
                <button
                  type="button"
                  className="govuk-button"
                  data-module="govuk-button"
                  onClick={handleSaveAndContinue}
                  disabled={isSaving}
                  aria-disabled={isSaving}
                >
                  Save and continue
                </button>
                {/* <button
                  type="button"
                  className="govuk-button govuk-button--secondary"
                  data-module="govuk-button"
                  onClick={handleSaveForLater}
                >
                  Save for later
                </button> */}
              </div>
            </form>
            </>
            )}
                  </div>
      </div>
    </div>
    </>
  );
};

export default ConsultationInitialQuestion;