import React, { useEffect, useState } from "react";
import { S37_BASE_URL } from '../../../constants/s37';
import { useLocation, useNavigate, Link, useParams } from "react-router-dom";
import { getConsultationPack } from "../../../services/consultationPackService";
import { sendNotificationEmail } from '../../../services/notifyService';
import SummaryCard from '../../../components/SummaryCard';
import { LPA_CONSULTATION_SECTIONS, normalizePackSections } from '../../../constants/consultationSections';
import { useAuthUser } from "../../../hooks/useAuthUser";
import PageTitle from "../../../components/PageTitle";
import { useBreadcrumb } from "../../../context/BreadcrumbContext";
import { applicationApiService } from "../../../services/applicationApiService";
import { getLpaDetails, LPADetails } from "../../../services/consultationLpaDetailsService";
import { getProposedDevelopment, ProposedDevelopmentData } from "../../../services/consultationProposedDevelopmentService";
import { downloadS3FileOnSameTab } from '../../../utils/s3DownloadUtil';
import { buildSectionRows, DocumentLink } from '../../../utils/consultationSectionRows';
import { getFormMetadata, FormMetadata } from "../../../services/consultationFormMetadataService";
import { getConsultationDetailsById } from "../../../services/consultationService";
import { isLpaJourney } from "../../../constants/consultationType";
import { clearDocumentsOfUnsharedSections } from '../../../utils/lpaDocumentSections';

const SUBJECT_PREFIX = 'Consultation request for overhead lines (Electricity Act 1989)';

const SendApplicationToConsultee: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const searchParams = new URLSearchParams(location.search);
  const consultationId = params.consultationId || searchParams.get("consultationId") || "";
  const applicationId = params.applicationId || searchParams.get("applicationId") || "";

  const [orgEmail, setOrgEmail] = useState("");
  const [packSections, setPackSections] = useState<any[]>([]);
  const [packDocuments, setPackDocuments] = useState<any[]>([]);
  const [uploadedFiles, setPackUploadedFiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendSuccess, setSendSuccess] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [emailMessage, setEmailMessage] = useState("");
  const [applicantReference, setApplicantReference] = useState("");
  const [lpaOrgName, setLpaOrgName] = useState("");
  const [lpaDetails, setLpaDetails] = useState<LPADetails | null>(null);
  const [proposedDevelopment, setProposedDevelopment] = useState<ProposedDevelopmentData | null>(null);
  const [formMetadata, setFormMetadata] = useState<FormMetadata | null>(null);
  const [review, setReview] = useState<any>(null);
  const [isLpa, setIsLpa] = useState(true);
  const [application, setApplication] = useState<any>(null);
  const emailSubject = `${SUBJECT_PREFIX}${applicantReference ? `: ${applicantReference}` : ''}`;
  const { user } = useAuthUser();
  const userId = user?.email || "";

  useBreadcrumb(
    <nav className="govuk-breadcrumbs" aria-label="Breadcrumb">
      <ol className="govuk-breadcrumbs__list">
        <li className="govuk-breadcrumbs__list-item">
          <Link className="govuk-breadcrumbs__link" to={`${S37_BASE_URL}/${applicationId}/task-list`}>Task list</Link>
        </li>
        <li className="govuk-breadcrumbs__list-item">
          <Link className="govuk-breadcrumbs__link" to={`${S37_BASE_URL}/${applicationId}/consultation-details`}>Manage consultation</Link>
        </li>
        <li className="govuk-breadcrumbs__list-item" aria-current="page">Summary of consultation request</li>
      </ol>
    </nav>
  );

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      setError(null);
      try {
        const data = await getConsultationPack(consultationId, applicationId);
        setOrgEmail(data?.consultation?.consultee_email_address || "");
        setPackSections(normalizePackSections((data?.packSections || []).filter((s: any) => s.include)));
        setPackDocuments((data?.packDocuments || []).filter((d: any) => d.include));
        setPackUploadedFiles(data?.uploadedFiles || []);
        setEmailMessage(data?.consultation?.consultee_email_message || "");
        const application = await applicationApiService.getApplicationById(applicationId).catch(() => null);
        setApplication(application);
        const consultationDetails = await getConsultationDetailsById(consultationId);
        setIsLpa(isLpaJourney(consultationDetails?.consultationType || ''));
        setApplicantReference(application?.operator_ref || "");
        setLpaOrgName(data?.consultation?.org_name || searchParams.get("consultationName") || "");
        const [lpaResult, proposedResult, metadataResult] = await Promise.all([
          getLpaDetails(applicationId, consultationId).catch(() => null),
          getProposedDevelopment(applicationId, consultationId).catch(() => null),
          getFormMetadata(applicationId, consultationId).catch(() => null),
        ]);
        setReview(await applicationApiService.getApplicationReview(applicationId));
        setLpaDetails(lpaResult);
        setProposedDevelopment(proposedResult);
        setFormMetadata(metadataResult);
      } catch (err: any) {
        setError(err.message || "Failed to load consultation details");
      } finally {
        setLoading(false);
      }
    }
    if (consultationId && applicationId) fetchData();
  }, [consultationId, applicationId]);

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setSendError(null);
    setSendSuccess(false);
    try {
         await sendNotificationEmail({
        to: orgEmail,
        subject: emailSubject,
        message: emailMessage,
        consultationId,
        applicationId,
        sections: packSections,
        // Selections left over from a section that is no longer shared must not be sent
        documents: clearDocumentsOfUnsharedSections(packDocuments, packSections).filter((d: any) => d.include),
        uploadedFiles,
      });
      const sentParams = new URLSearchParams({
        consultationId,
        consultationName: lpaOrgName || searchParams.get("consultationName") || "",
        isLpa: String(isLpa),
      });
      navigate(`${S37_BASE_URL}/${applicationId}/consultation-request-sent?${sentParams.toString()}`);
    } catch (err: any) {
      // Check for 400 error and specific message in err.error property
      const errorMsg = err?.response?.data?.error || err?.response?.data?.message || err?.error || err?.message;
      if (errorMsg === 'Request failed with status code 500') {
        setSendError('Consultee email address is invalid');
      } else {
        setSendError(errorMsg || 'Failed to send email');
      }
    } finally {
      setSending(false);
    }
  };

  const handleDocumentClick = async (doc: DocumentLink) => {
    if (!doc.key && !doc.documentId) return;
    try {
      await downloadS3FileOnSameTab(doc.key || '', doc.fileId, applicationId, doc.documentId);
    } catch (err) {
      setSendError('Failed to download the document. Try again.');
    }
  };

  const handleSaveForLater = () => {
    navigate(`${S37_BASE_URL}/${applicationId}/consultation-details`);
  };

  if (loading) return <div>Loading...</div>;
  if (error) return <div className="govuk-error-message">{error}</div>;

  // Prepare summary card sections
  const consultationBase = `${S37_BASE_URL}/${applicationId}/consultation/${consultationId}`;
  const nameParam = `consultationName=${encodeURIComponent(searchParams.get("consultationName") || lpaOrgName)}`;
  const consulteeContactSection = {
    title: 'Consultee contact details',
    items: [
      { label: 'Contact name', value: lpaDetails?.lpaContactName || '' },
      { label: 'Contact email', value: lpaDetails?.lpaContactEmail || '' },
      { label: 'Contact phone', value: lpaDetails?.lpaContactPhone || '' },
    ],
    changeUrl: `${consultationBase}/consultee-contact-details?${nameParam}`,
  };
  const proposedDevelopmentSection = {
    title: 'Proposed development details',
    items: [
      { label: 'Description of the proposed development', value: proposedDevelopment?.projectDescription || '' },
      { label: 'Description of any representation or objections received by the applicant', value: proposedDevelopment?.representationsObjections || '' },
      { label: "Details of the applicant's compliance with their duty", value: proposedDevelopment?.complianceDetails || '' },
    ],
    changeUrl: `${consultationBase}/proposed-development?${nameParam}`,
  };
  const party = application?.application_party || {};
  const applicantItems = [
    { label: 'Applicant contact name', value: formMetadata?.applicantContactName || party.contact_person_name || party.person_name || '' },
    { label: 'Applicant name', value: formMetadata?.applicantOrganisationName || party.organisation_name || application?.created_by_organisation || '' },
    { label: 'Applicant reference', value: formMetadata?.applicantReference || application?.operator_ref || '' },
  ];
  const sectionOrder = (key: string) => {
    const index = LPA_CONSULTATION_SECTIONS.indexOf(key);
    return index === -1 ? LPA_CONSULTATION_SECTIONS.length : index;
  };
  const sectionRows = buildSectionRows(
    review,
    packDocuments.map((doc: any) => ({
      title: doc.documentTitle || doc.document_title || '',
      category: doc.documentCategory || doc.document_category || '',
      documentId: doc.documentId || doc.document_id,
    })).filter((doc: any) => doc.title)
  );
  const selectedSectionCards = [...packSections]
    .sort((a: any, b: any) => sectionOrder(a.sectionKey) - sectionOrder(b.sectionKey))
    .map((section: any) => ({
      title: section.sectionKey,
      items: section.sectionKey === 'Applicant details' ? applicantItems : sectionRows[section.sectionKey] || [],
    }));  const uploadedSection = {
    title: 'Uploaded for this consultation',
    items: uploadedFiles.length > 0
      ? [{
          label: 'Documents',
          value: uploadedFiles.map((file: any) => file.filename).filter(Boolean).join('\n'),
          docs: uploadedFiles
            .filter((file: any) => file.filename)
            .map((file: any) => ({
              title: file.filename,
              key: file.s3_key || file.s3Key || file.file_id || file.id,
              fileId: file.file_id || file.id,
            })),
        }]
      : [],
  };  const consulteeid = searchParams.get("consulteeid") || "";
  const orgname = searchParams.get("orgname") || "";
  const queryParams = `?consulteeid=${encodeURIComponent(consulteeid)}&orgname=${encodeURIComponent(orgname)}`;
  const emailDetailsSection = {
    title: 'Email details',
    items: [
      { label: 'Applicant email address', value: userId },
      { label: 'Consultee email address', value: orgEmail },
      { label: 'Subject', value: emailSubject },
      { label: 'Message', value: emailMessage },
    ],
    changeUrl: `${S37_BASE_URL}/${applicationId}/consultation/${consultationId}/email-consultee${queryParams}`,
  };

  return (
    <>
      <PageTitle title="Summary of consultation request information" />
      <div className="govuk-width-container">
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            {lpaOrgName && <span className="govuk-caption-xl govuk-!-margin-top-0">{lpaOrgName}</span>}
            <h1 className="govuk-heading-l">Summary of consultation request information</h1>

            {isLpa && <h2 className="govuk-heading-s">LPA consultation form for electric overhead lines - Part 1</h2>}
            <SummaryCard sections={isLpa ? [consulteeContactSection, proposedDevelopmentSection] : [consulteeContactSection]} />

            <div className="govuk-!-margin-bottom-4" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <h2 className="govuk-heading-m govuk-!-margin-bottom-0">Sections selected</h2>
              <Link to={`${consultationBase}/lpa-share-sections?${nameParam}`} className="govuk-link">Change</Link>
            </div>
            <SummaryCard sections={selectedSectionCards} onDocumentClick={handleDocumentClick} />

            {uploadedFiles.length > 0 && (
              <>
                <div className="govuk-!-margin-bottom-4" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <h2 className="govuk-heading-m govuk-!-margin-bottom-0">Project documents uploaded</h2>
                  <Link to={`${consultationBase}/lpa-additional-documents?${nameParam}`} className="govuk-link">Change</Link>
                </div>
                <SummaryCard sections={[uploadedSection]} onDocumentClick={handleDocumentClick} />
              </>
            )}

            <div className="govuk-!-margin-bottom-4" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <h2 className="govuk-heading-m govuk-!-margin-bottom-0">Consultation request email</h2>
              <Link to={emailDetailsSection.changeUrl} className="govuk-link">Change</Link>
            </div>
            <SummaryCard sections={[{ title: emailDetailsSection.title, items: emailDetailsSection.items }]} />

            <form className="govuk-!-margin-bottom-8" onSubmit={handleSendRequest} noValidate>
              {sendError && <div className="govuk-error-message">{sendError}</div>}
              {sendSuccess && <div className="govuk-notification-banner govuk-notification-banner--success"><div className="govuk-notification-banner__content">Email sent successfully!</div></div>}
              <div className="govuk-checkboxes govuk-!-margin-bottom-6">
                <div className="govuk-checkboxes__item">
                  <input className="govuk-checkboxes__input" id="confirm-send" type="checkbox" onChange={e => setIsConfirmed(e.target.checked)} />
                  <label className="govuk-label govuk-checkboxes__label" htmlFor="confirm-send">
                    Confirm that you want to send this request.
                  </label>
                </div>
              </div>
              <div className="govuk-button-group govuk-!-margin-bottom-6">
                <button type="submit" className="govuk-button" disabled={sending || !isConfirmed}>
                  {sending ? 'Sending...' : 'Save and continue'}
                </button>
                {/* <button type="button" className="govuk-button govuk-button--secondary" onClick={handleSaveForLater}>Save for later</button> */}
              </div>
            </form>
          </div>
        </div>
      </div>
    </>
  );
};
export default SendApplicationToConsultee;
