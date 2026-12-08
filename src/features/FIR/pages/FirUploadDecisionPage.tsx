import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FirErrorSummary, FirRequestDetails } from '../components';
import { FIR_MESSAGES } from '../constants/fir.constants';
import { useFirRequest, useFirRoute } from '../hooks';
import { saveFurtherInformationUploadChoice } from '../services';
import { useBreadcrumb } from '../../../context/BreadcrumbContext';

export const FirUploadDecisionPage: React.FC = () => {
  const { applicationId, requestId, requestPath, originPath } = useFirRoute();
  const { request, error, setError } = useFirRequest(applicationId, requestId);
  const navigate = useNavigate();
  const [choice, setChoice] = useState<'yes' | 'no' | ''>('');

  // Restore the answer saved on the request so Back shows what the applicant chose
  useEffect(() => {
    if (request?.uploadsDocuments == null) return;
    setChoice(request.uploadsDocuments ? 'yes' : 'no');
  }, [request]);

  useBreadcrumb(<Link className="govuk-back-link" to={originPath}>Back</Link>);

  if (!applicationId || !requestId) return null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!choice) {
      setError(FIR_MESSAGES.UPLOAD_CHOICE_REQUIRED);
      return;
    }
    try {
      await saveFurtherInformationUploadChoice(applicationId, requestId, choice === 'yes');
    } catch {
      setError(FIR_MESSAGES.UPLOAD_CHOICE_FAILED);
      return;
    }
    navigate(choice === 'yes'
      ? `${requestPath}/${requestId}/document-types`
      : `${requestPath}/${requestId}/provide-information`);
  };

  return (
    <div className="govuk-grid-row">
      <div className="govuk-grid-column-three-quarters">
      <FirErrorSummary error={error} />
      <form onSubmit={submit} noValidate>
        <fieldset className="govuk-fieldset">
          <legend className="govuk-fieldset__legend govuk-fieldset__legend--l">
            {request && <span className="govuk-caption-l">{request.desnzRef}</span>}
            <h1 className="govuk-fieldset__heading">Are you uploading documents as part of this request?</h1>
          </legend>
          <p className="govuk-hint">If you do not upload any documents, you will be able to provide the requested information as text on the next page.</p>
          <div className="govuk-radios">
            <div className="govuk-radios__item">
              <input className="govuk-radios__input" id="documents-yes" type="radio" name="documents" checked={choice === 'yes'} onChange={() => setChoice('yes')} />
              <label className="govuk-label govuk-radios__label" htmlFor="documents-yes">Yes</label>
            </div>
            <div className="govuk-radios__item">
              <input className="govuk-radios__input" id="documents-no" type="radio" name="documents" checked={choice === 'no'} onChange={() => setChoice('no')} />
              <label className="govuk-label govuk-radios__label" htmlFor="documents-no">No</label>
            </div>
          </div>
        </fieldset>
        <button className="govuk-button govuk-!-margin-top-5" type="submit">Save and continue</button>
      </form>
      {request && <FirRequestDetails request={request} />}
            </div>
          </div>
  );
};
