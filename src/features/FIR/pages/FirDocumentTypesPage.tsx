import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FirErrorSummary, FirRequestDetails } from '../components';
import { CPO_FIR_CATEGORY_GROUPS, NWL_FIR_CATEGORY_GROUPS, S37_FIR_CATEGORY_GROUPS, FIR_CATEGORY_LABELS, FIR_MESSAGES } from '../constants/fir.constants';
import { useFirRequest, useFirRoute } from '../hooks';
import { saveFurtherInformationUploadChoice } from '../services';
import { useBreadcrumb } from '../../../context/BreadcrumbContext';

export const FirDocumentTypesPage: React.FC = () => {
  const { applicationId, requestId, requestPath, location } = useFirRoute();
  const { request, error, setError } = useFirRequest(applicationId, requestId);
  const navigate = useNavigate();
  // Ticks are held locally and only persisted on "Save and continue"
  const [selected, setSelected] = React.useState<string[]>([]);

  // Restore the types saved on the request so Back shows what the applicant ticked
  React.useEffect(() => {
    setSelected(request?.selectedDocumentCategories ?? []);
  }, [request]);

  useBreadcrumb(
    <Link className="govuk-back-link" to={`${requestPath}/${requestId}/upload-decision`}>Back</Link>
  );

  if (!applicationId || !requestId) return null;

  const isNwl = location.pathname.startsWith('/nwl/');
  const isCpo = location.pathname.startsWith('/cpo/');

  // S37 offers all its types; NWL and CPO are narrowed to what the case officer requested.
  // Salesforce-raised NWL and CPO requests carry no requested categories, so they offer every type for that application.
  const narrowToRequested = (groups: typeof NWL_FIR_CATEGORY_GROUPS) =>
    groups
      .map((group) => ({
        ...group,
        categories: group.categories.filter((category) => request?.requestedDocumentCategories.includes(category)),
      }))
      .filter((group) => group.categories.length > 0);
  const hasRequestedCategories = (request?.requestedDocumentCategories.length ?? 0) > 0;
  const categoryGroups = isNwl
    ? hasRequestedCategories ? narrowToRequested(NWL_FIR_CATEGORY_GROUPS) : NWL_FIR_CATEGORY_GROUPS
    : isCpo
      ? hasRequestedCategories ? narrowToRequested(CPO_FIR_CATEGORY_GROUPS) : CPO_FIR_CATEGORY_GROUPS
      : S37_FIR_CATEGORY_GROUPS;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected.length) {
      setError(FIR_MESSAGES.DOCUMENT_TYPE_REQUIRED);
      return;
    }
    try {
      await saveFurtherInformationUploadChoice(applicationId, requestId, true, selected);
    } catch {
      setError(FIR_MESSAGES.UPLOAD_CHOICE_FAILED);
      return;
    }
    navigate(`${requestPath}/${requestId}/provide-documents`);
  };

  return (
    <div className="govuk-grid-row">
      <div className="govuk-grid-column-three-quarters">
      <FirErrorSummary error={error} />
      {request && (
        <form onSubmit={submit} noValidate>
          <fieldset className="govuk-fieldset">
            <legend className="govuk-fieldset__legend govuk-fieldset__legend--l">
              <span className="govuk-caption-l">{request.desnzRef}</span>
              <h1 className="govuk-fieldset__heading">Select the type of documents you will provide</h1>
            </legend>
            <p className="govuk-hint">You can select more than one type of document.</p>
            {categoryGroups.map((group) => (
              <div className="govuk-checkboxes govuk-!-margin-bottom-5" key={group.heading || 's37'}>
                {!isCpo && group.heading && <h2 className="govuk-heading-m">{group.heading}</h2>}
                {group.categories.map((category) => (
                  <div className="govuk-checkboxes__item" key={category}>
                    <input className="govuk-checkboxes__input" id={category} type="checkbox" checked={selected.includes(category)} onChange={() => setSelected(selected.includes(category) ? selected.filter((item) => item !== category) : [...selected, category])} />
                    <label className="govuk-label govuk-checkboxes__label" htmlFor={category}>{FIR_CATEGORY_LABELS[category] || category}</label>
                  </div>
                ))}
              </div>
            ))}
          </fieldset>
          <button className="govuk-button govuk-!-margin-top-5" type="submit">Save and continue</button>
        </form>
      )}
      {request && <FirRequestDetails request={request} />}
            </div>
          </div>
  );
};
