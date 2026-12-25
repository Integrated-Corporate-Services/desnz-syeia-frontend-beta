import React, { useEffect, useLayoutEffect, useState } from "react";
import { useParams, useSearchParams, Link, useNavigate } from "react-router-dom";
import { useAuthUser } from "../../../hooks/useAuthUser";
import { S37_BASE_URL } from "../../../constants/s37";
import { getConsultationDetailsById, saveConsultationMessage } from "../../../services/consultationService";
import { getLpaDetails } from "../../../services/consultationLpaDetailsService";
import PageTitle from "../../../components/PageTitle";
import { useBreadcrumb } from "../../../context/BreadcrumbContext";
import { applicationApiService } from "../../../services/applicationApiService";

const SUBJECT_PREFIX = "Consultation request for overhead lines (Electricity Act 1989)";
const MAX_MESSAGE_LENGTH = 4000;
const buildDefaultMessage = (replyEmail: string) =>
  "An application has been sent to the Secretary of State under section 37 of the Electricity Act 1989 seeking consent to install or keep installed an electric line above ground.\n\n" +
  "Your views are requested to inform a decision as to whether to grant this consent. Application details, including associated documents, are available to download using the link in this email.\n\n" ;
const EmailTemplate: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { applicationId, consultationId } = useParams();
  const orgname = searchParams.get("orgname") || "";
  const { user } = useAuthUser();
  const userId = user?.email || "";
  const navigate = useNavigate();

  const [message, setMessage] = useState("");
  const [hasSavedMessage, setHasSavedMessage] = useState(false);
  const [detailsLoaded, setDetailsLoaded] = useState(false);
  const [consulteeEmailAddress, setConsulteeEmailAddress] = useState("");
  const [consulteeName, setConsulteeName] = useState(orgname);
  const [applicantReference, setApplicantReference] = useState("");
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consulteeEmailError, setConsulteeEmailError] = useState<string | null>(null);

  const subject = `${SUBJECT_PREFIX}${applicantReference ? `: ${applicantReference}` : ""}`;

  useBreadcrumb(
    <nav className="govuk-breadcrumbs" aria-label="Breadcrumb">
      <ol className="govuk-breadcrumbs__list">
        <li className="govuk-breadcrumbs__list-item">
          <Link className="govuk-breadcrumbs__link" to={`${S37_BASE_URL}/${applicationId}/task-list`}>Task list</Link>
        </li>
        <li className="govuk-breadcrumbs__list-item">
          <Link className="govuk-breadcrumbs__link" to={`${S37_BASE_URL}/${applicationId}/consultation-details`}>Manage consultation</Link>
        </li>
        <li className="govuk-breadcrumbs__list-item" aria-current="page">Create email to consultee</li>
      </ol>
    </nav>
  );

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    async function fetchConsultationDetails() {
      if (!consultationId) return;
      setLoading(true);
      setError(null);
      try {
        const data = await getConsultationDetailsById(consultationId);
        if (data.consulteeEmailMessage) {
          setMessage(data.consulteeEmailMessage);
          setHasSavedMessage(true);
        }
        if (data.consulteeOrganisationName && !orgname) setConsulteeName(data.consulteeOrganisationName);

        // The consultee email comes from the consultee contact details page
        let email = "";
        if (applicationId) {
          try {
            const contact = await getLpaDetails(applicationId, consultationId);
            email = contact?.lpaContactEmail || "";
          } catch {
            email = "";
          }
        }
        setConsulteeEmailAddress(email || data.consulteeEmailAddress || "");
      } catch (err: any) {
        setError(err.message);
      } finally {
        setDetailsLoaded(true);
        setLoading(false);
      }
    }
    fetchConsultationDetails();
  }, [consultationId, applicationId, orgname]);

  useEffect(() => {
    if (detailsLoaded && !hasSavedMessage) setMessage(buildDefaultMessage(userId));
  }, [detailsLoaded, hasSavedMessage, userId]);

  useEffect(() => {
    async function fetchReference() {
      if (!applicationId) return;
      try {
        const application = await applicationApiService.getApplicationById(applicationId);
        setApplicantReference(application?.operator_ref || "");
      } catch {
        setApplicantReference("");
      }
    }
    fetchReference();
  }, [applicationId]);

  // Expand textarea to fit content on initial load and when message changes
  useLayoutEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [message, loading, detailsLoaded]);

  // GOV.UK email validation regex
  const govUkEmailRegex = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

  const handleSaveMessage = async (e: React.FormEvent, action: "save" | "continue") => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setConsulteeEmailError(null);
    // Email validation for Save and continue
    if (action === "continue") {
      if (!consulteeEmailAddress.trim()) {
        setConsulteeEmailError("Enter a consultee email address on the contact details page");
        setLoading(false);
        return;
      }
      if (!govUkEmailRegex.test(consulteeEmailAddress.trim())) {
        setConsulteeEmailError("Enter an email address in the correct format, like name@example.com");
        setLoading(false);
        return;
      }
    }
    try {
      await saveConsultationMessage(consultationId!, message.trim(), consulteeEmailAddress.trim());
      if (action === "save") {
        navigate(`${S37_BASE_URL}/${applicationId}/consultation-details`);
      } else if (action === "continue") {
        navigate(`${S37_BASE_URL}/${applicationId}/consultation/${consultationId}/send-application-to-consultee`);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <PageTitle title="Create email to consultee" />
            <div className="govuk-width-container">
            <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <h1 className="govuk-heading-l">
            <span className="govuk-caption-xl govuk-!-margin-top-0">{consulteeName}</span>
            Create email to consultee
          </h1>
          <p className="govuk-body">Review the details you're about to send.</p>
          {(consulteeEmailError || error) && (
            <div className="govuk-error-summary" role="alert" tabIndex={-1} data-module="govuk-error-summary">
              <h2 className="govuk-error-summary__title">There is a problem</h2>
              <div className="govuk-error-summary__body">
                <ul className="govuk-list govuk-error-summary__list">
                  {consulteeEmailError && (
                    <li><a href="#consultee-email">{consulteeEmailError}</a></li>
                  )}
                  {error && <li>{error}</li>}
                </ul>
              </div>
            </div>
          )}
          <form noValidate>
            <dl className="govuk-summary-list govuk-!-margin-bottom-2">
              <div className="govuk-summary-list__row govuk-summary-list__row--no-actions">
                <dt className="govuk-summary-list__key">Applicant email address</dt>
                <dd className="govuk-summary-list__value" style={{ whiteSpace: "nowrap" }}>{userId}</dd>
              </div>
              <div className="govuk-summary-list__row" id="consultee-email">
                <dt className="govuk-summary-list__key">Consultee email address</dt>
                <dd className="govuk-summary-list__value" style={{ whiteSpace: "nowrap" }}>{consulteeEmailAddress}</dd>
                <dd className="govuk-summary-list__actions">
                  <Link
                    className="govuk-link"
                    to={`${S37_BASE_URL}/${applicationId}/consultation/${consultationId}/consultee-contact-details?consultationName=${encodeURIComponent(consulteeName)}`}
                  >
                    Change<span className="govuk-visually-hidden"> consultee email address</span>
                  </Link>
                </dd>
              </div>
              <div className="govuk-summary-list__row govuk-summary-list__row--no-actions">
                <dt className="govuk-summary-list__key">Subject</dt>
                <dd className="govuk-summary-list__value">{subject}</dd>
              </div>
            </dl>
            <p className="govuk-hint govuk-!-font-size-16">
              The applicant email address comes from your account and cannot be changed here.
            </p>

            <div className="govuk-form-group govuk-!-margin-top-6">
              <h2 className="govuk-heading-m">
                <label htmlFor="message">Message</label>
              </h2>
              <textarea
                ref={textareaRef}
                className="govuk-textarea"
                id="message"
                name="message"
                rows={6}
                maxLength={MAX_MESSAGE_LENGTH}
                aria-describedby="message-hint"
                style={{ width: '100%', resize: 'vertical', minHeight: '120px', overflow: 'hidden' }}
                value={message}
                onChange={e => setMessage(e.target.value)}
                onInput={e => {
                  const textarea = e.target as HTMLTextAreaElement;
                  textarea.style.height = 'auto';
                  textarea.style.height = textarea.scrollHeight + 'px';
                }}
                disabled={loading}
              />
              <div id="message-hint" className="govuk-hint">You can enter up to 4,000 characters</div>
            </div>
            <div className="govuk-button-group govuk-!-margin-top-6">
              <button
                type="button"
                className="govuk-button"
                onClick={e => handleSaveMessage(e, "continue")}
                disabled={loading}
              >
                Save and continue
              </button>
              {/* <button
                type="button"
                className="govuk-button govuk-button--secondary"
                onClick={e => handleSaveMessage(e, "save")}
                disabled={loading}
              >
                Save for later
              </button> */}
            </div>
          </form>
        </div>
      </div>
          </div>
    </>
  );
};

export default EmailTemplate;
