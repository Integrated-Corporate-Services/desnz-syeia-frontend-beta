import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import PageTitle from '../../../../components/PageTitle';
import { useBreadcrumb } from '../../../../context/BreadcrumbContext';
import { useCpoApplicationId } from '../../CheckAndSubmitApplication/hooks/useCpoApplicationId';
import ObjectionSummaryCard from '../../PublicObjection/components/ObjectionSummaryCard';
import { AddressLines } from '../../PublicObjection/components/ObjectionAnswerValues';
import { OBJECTOR_TYPE_LABELS } from '../../PublicObjection/constants/objectionContent';
import ObjectionStatusTag from '../components/ObjectionStatusTag';
import { NO_VALUE, objectionDateText, objectionsUrl, SUBMISSION_TYPE_LABELS } from '../constants/applicantObjectionsContent';
import { applicantObjectionsService } from '../services/applicantObjectionsService';
import type { ApplicantObjection } from '../types/applicantObjections';

const SectionBreak = () => <hr className="govuk-section-break govuk-section-break--l govuk-section-break--visible" />;

/** SYEIA-3001: one objection to the CPO, with its status, withdrawal, contact details and documents. */
const CpoObjectionPage: React.FC = () => {
  const applicationId = useCpoApplicationId();
  const { objectionReference = '' } = useParams();
  const location = useLocation();
  const [objection, setObjection] = useState<ApplicantObjection | null>(null);
  const [error, setError] = useState('');

  // AC10: back to the tab and page the objection was opened from.
  const from = (location.state as { from?: string } | null)?.from;
  useBreadcrumb(<Link className="govuk-back-link" to={from || objectionsUrl(applicationId)}>Back</Link>);

  useEffect(() => {
    let active = true;
    // Never show the last objection under another reference while this one loads or if it fails.
    setObjection(null);
    setError('');
    applicantObjectionsService.get(applicationId, objectionReference)
      .then((result) => { if (active) setObjection(result); })
      .catch((err: Error) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [applicationId, objectionReference]);

  const heading = `Objection ${objection?.reference ?? objectionReference}`;
  const withdrawn = objection?.status === 'withdrawn';
  const organisation = objection?.objectorType === 'organisation';

  return <>
    <PageTitle title={heading} />
    <div className="govuk-width-container"><div className="govuk-grid-row"><div className="govuk-grid-column-two-thirds">
      <h1 className="govuk-heading-l">{heading}</h1>
      {error && <p className="govuk-body" role="alert">{error}</p>}
      {!objection && !error && <p className="govuk-body" role="status">Loading the objection...</p>}
      {objection && <>
        <h2 className="govuk-heading-m">Status</h2>
        <ObjectionSummaryCard title="Overview" rows={[
          { label: 'Status', value: <ObjectionStatusTag status={objection.status} /> },
          { label: 'Submission type', value: SUBMISSION_TYPE_LABELS[objection.submissionType] },
          { label: 'Objection date', value: objectionDateText(objection.objectionDate) },
          { label: 'Withdrawal date', value: objectionDateText(objection.withdrawalDate) },
        ]} />
        <SectionBreak />
        {withdrawn && <>
          <h2 className="govuk-heading-m">Withdrawal</h2>
          <ObjectionSummaryCard title="Withdrawal details" rows={[
            { label: 'Withdrawal confirmation', value: 'Yes' },
            { label: 'Reason given', value: objection.withdrawalReason || NO_VALUE },
          ]} />
          <SectionBreak />
        </>}
        <h2 className="govuk-heading-m">Objection details</h2>
        <ObjectionSummaryCard title="Contact details" rows={[
          { label: 'Full name', value: objection.fullName },
          { label: 'Email address', value: objection.email || NO_VALUE },
          { label: 'Postal address', value: <AddressLines address={objection.address} /> },
          { label: 'Objector type', value: OBJECTOR_TYPE_LABELS[objection.objectorType] },
          ...(organisation ? [{ label: 'Organisation name', value: objection.organisationName || NO_VALUE }] : []),
        ]} />
        <ObjectionSummaryCard title="The objection" rows={[
          // An organisation objects in its own name, which is shown in the contact details instead.
          ...(organisation ? [] : [{ label: 'Objector', value: objection.objectorName }]),
          { label: 'Objection summary', value: objection.objectionDetails || NO_VALUE },
          {
            label: 'Documents',
            value: objection.documents.length ? (
              <ul className="govuk-list">
                {objection.documents.map((document) => (
                  <li key={document.fileId}>
                    {document.downloadable ? (
                      <a className="govuk-link" href={applicantObjectionsService.documentDownloadUrl(applicationId, objection.reference, document.fileId)}
                        target="_blank" rel="noopener noreferrer">
                        {document.fileName}<span className="govuk-visually-hidden"> (opens in a new tab)</span>
                      </a>
                    ) : document.fileName}
                  </li>
                ))}
              </ul>
            ) : NO_VALUE,
          },
        ]} />
      </>}
    </div></div></div>
  </>;
};

export default CpoObjectionPage;
