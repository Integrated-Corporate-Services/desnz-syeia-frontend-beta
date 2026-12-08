import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import FileUpload, { FileUploadHandle } from '../../../components/FileUpload';
import type { ApplicationDocument, UploadedFile } from '../../../types/fileUpload';
import { FIR_CATEGORY_LABELS, FIR_MESSAGES } from '../constants/fir.constants';
import { useFirRequest, useFirRoute } from '../hooks';
import { firUploadEndpoints, submitFurtherInformationResponse } from '../services';
import { FirErrorSummary, type FirFieldError } from './FirErrorSummary';
import { FirRequestDetails } from './FirRequestDetails';
import { useBreadcrumb } from '../../../context/BreadcrumbContext';

interface FirResponseFormProps {
  acceptsDocuments: boolean;
}

export const FirResponseForm: React.FC<FirResponseFormProps> = ({ acceptsDocuments }) => {
  const { applicationId, requestId, requestPath } = useFirRoute();
  const { request, error, setError } = useFirRequest(applicationId, requestId);
  const navigate = useNavigate();
  const selectedCategories = request?.selectedDocumentCategories ?? [];
  const uploadRefs = useRef<Record<string, FileUploadHandle | null>>({});
  // FileUpload reports rejected files (wrong type, too large, password protected, infected) via
  // onValidationErrors and renders nothing itself, so they must be held in state to be shown.
  // They stay until the applicant chooses another file in that section.
  const [fileErrors, setFileErrors] = useState<Record<string, string[]>>({});
  // Worked out again on every submit: a section with no document, or a virus scan still running.
  const [submitErrors, setSubmitErrors] = useState<Record<string, string[]>>({});
  const [comment, setComment] = useState('');
  const [documents, setDocuments] = useState<ApplicationDocument[]>([]);
  const [uploadedFilesByCategory, setUploadedFilesByCategory] = useState<Record<string, UploadedFile[]>>({});

  // Files uploaded earlier but not submitted (the applicant went back, refreshed or left the page) are
  // kept by the backend for the ticked sections, so show them again instead of losing track of them.
  const loadedDraftsFor = useRef<string | null>(null);
  useEffect(() => {
    if (!request || loadedDraftsFor.current === request.furtherInformationRequestId) return;
    loadedDraftsFor.current = request.furtherInformationRequestId;
    const selected = new Set(request.selectedDocumentCategories ?? []);
    const drafts = (request.draftDocuments ?? []).filter((draft) => selected.has(draft.applicationDocument.category));
    if (drafts.length === 0) return;
    setDocuments(drafts.map((draft) => draft.applicationDocument));
    setUploadedFilesByCategory(
      drafts.reduce<Record<string, UploadedFile[]>>((byCategory, draft) => {
        (byCategory[draft.applicationDocument.category] ??= []).push(draft.uploadedFile);
        return byCategory;
      }, {}),
    );
  }, [request]);

  const backPath = acceptsDocuments
    ? `${requestPath}/${requestId}/document-types`
    : `${requestPath}/${requestId}/upload-decision`;

  useBreadcrumb(<Link className="govuk-back-link" to={backPath}>Back</Link>);

  if (!applicationId || !requestId) return null;

  const handleDeleteFile = (category: string, fileId: string) => {
    setUploadedFilesByCategory((current) => ({
      ...current,
      [category]: (current[category] || []).filter((file) => file.id !== fileId),
    }));
    setDocuments((current) => current.filter((document) => document.fileId !== fileId));
  };

  const uploadSectionId = (category: string) => `fir-upload-${category}`;
  const categoryLabel = (category: string) => FIR_CATEGORY_LABELS[category] || category;
  const errorsFor = (category: string) => [...(fileErrors[category] || []), ...(submitErrors[category] || [])];
  const fieldErrors: FirFieldError[] = selectedCategories.flatMap((category) =>
    errorsFor(category).map((message) => ({ href: `#${uploadSectionId(category)}`, message })),
  );
  const clearSubmitError = (category: string) =>
    setSubmitErrors((current) => {
      if (!current[category]) return current;
      const next = { ...current };
      delete next[category];
      return next;
    });
  const showSectionErrors = (errors: Record<string, string[]>) => {
    setSubmitErrors(errors);
    window.scrollTo(0, 0);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSubmitErrors({});

    // As on the NWL / S37 upload pages, a message about a file that was rejected and discarded on selection
    // (wrong type, too large, password protected) does not block submitting the files that were accepted.
    // Files that are still on screen and not usable (infected / failed scan) are reported by triggerUpload
    // below, and a section left without any document is caught by the per-section check.
    if (acceptsDocuments) {
      const scanning = selectedCategories.filter((category) => uploadRefs.current[category]?.isBusy());
      if (scanning.length > 0) {
        showSectionErrors(Object.fromEntries(scanning.map((category) => [category, [FIR_MESSAGES.SCAN_IN_PROGRESS]])));
        return;
      }
    }

    const uploadResults = acceptsDocuments
      ? await Promise.all(selectedCategories.map((category) => uploadRefs.current[category]?.triggerUpload()))
      : [];
    const scanErrorsByCategory = Object.fromEntries(
      selectedCategories
        .map((category, index) => [category, uploadResults[index]?.scanErrors || []] as const)
        .filter(([, messages]) => messages.length > 0),
    );
    if (Object.keys(scanErrorsByCategory).length > 0) {
      showSectionErrors(scanErrorsByCategory);
      return;
    }

    const uploadedDocuments = [
      ...documents,
      ...uploadResults.flatMap((result) => result?.applicationDocuments || []),
    ];

    // Every document type the applicant said they would provide needs at least one document.
    if (acceptsDocuments) {
      const missing = selectedCategories.filter((category) => !uploadedDocuments.some((document) => document.category === category));
      if (missing.length > 0) {
        showSectionErrors(Object.fromEntries(missing.map((category) => [category, [FIR_MESSAGES.SECTION_DOCUMENT_REQUIRED(categoryLabel(category))]])));
        return;
      }
    }

    if (!comment.trim() && uploadedDocuments.length === 0) {
      setError(FIR_MESSAGES.RESPONSE_REQUIRED);
      return;
    }

    try {
      await submitFurtherInformationResponse(applicationId, requestId, {
        responseText: comment,
        documentCategories: selectedCategories,
        documentLinks: uploadedDocuments.map((document) => ({
          documentId: document.documentId,
          documentCategory: document.category,
        })),
      });
      navigate(`${requestPath}/${requestId}/submitted`);
    } catch {
      setError(FIR_MESSAGES.RESPONSE_FAILED);
    }
  };

  return (
    <div className="govuk-grid-row">
      <div className="govuk-grid-column-three-quarters">
      {request && <span className="govuk-caption-l">{request.desnzRef}</span>}
      <h1 className="govuk-heading-l">Provide the information requested</h1>
      <FirErrorSummary error={error} fieldErrors={fieldErrors} />
      {request && (
        <form onSubmit={submit} noValidate>
          {acceptsDocuments && selectedCategories.map((category) => {
            const categoryErrors = errorsFor(category);
            return (
            <div className="govuk-!-margin-bottom-6" key={category}>
              <div className="govuk-section-break govuk-section-break--visible govuk-!-margin-bottom-4" aria-hidden="true" />
              <h2 className="govuk-heading-m govuk-!-margin-bottom-2">Upload {categoryLabel(category)}</h2>
              <details
                className="govuk-details"
                data-module="govuk-details"
                open={(uploadedFilesByCategory[category]?.length ?? 0) > 0 || categoryErrors.length > 0}
              >
                <summary className="govuk-details__summary">
                  <span className="govuk-details__summary-text">View or add documents</span>
                </summary>
                <div className="govuk-details__text">
                  {/* Same error markup as the NWL / S37 document upload pages */}
                  <div
                    className={`govuk-form-group${categoryErrors.length > 0 ? ' govuk-form-group--error' : ''}`}
                    id={uploadSectionId(category)}
                    // Target of the error summary links: focusable so following a link moves keyboard focus here
                    tabIndex={-1}
                  >
                  {categoryErrors.map((message, index) => (
                    <p className="govuk-error-message" id={`${uploadSectionId(category)}-error-${index}`} key={index}>
                      <span className="govuk-visually-hidden">Error:</span> {message}
                    </p>
                  ))}
                  <FileUpload
                    ref={(instance) => { uploadRefs.current[category] = instance; }}
                    title="Upload documents"
                    applicationId={applicationId}
                    category={category}
                    prefix={`${applicationId}/FURTHER_INFORMATION_REQUESTED/${requestId}/${category}`}
                    uploadEndpoints={firUploadEndpoints(applicationId, requestId)}
                    uploadImmediately
                    uploadedFiles={uploadedFilesByCategory[category] || []}
                    applicationDocuments={documents}
                    onUploaded={(newFiles, newDocuments) => {
                      setUploadedFilesByCategory((current) => ({
                        ...current,
                        [category]: [...(current[category] || []), ...newFiles],
                      }));
                      setDocuments((current) => [...current, ...newDocuments]);
                      // The upload has finished (accepted or rejected), so "scan in progress" / "upload a
                      // document" no longer applies; a rejection is shown through onValidationErrors.
                      clearSubmitError(category);
                    }}
                    onDeleteFile={(fileId) => handleDeleteFile(category, fileId)}
                    onValidationErrors={(errors) => {
                      setFileErrors((current) => {
                        if (errors.length === 0 && !current[category]) return current;
                        const next = { ...current };
                        if (errors.length > 0) next[category] = errors;
                        else delete next[category];
                        return next;
                      });
                    }}
                  />
                  </div>
                </div>
              </details>
            </div>
            );
          })}
          {acceptsDocuments && selectedCategories.length > 0 && (
            <div className="govuk-section-break govuk-section-break--visible govuk-!-margin-bottom-6" aria-hidden="true" />
          )}
          <div className="govuk-form-group">
            {acceptsDocuments ? (
              <>
                <h2 className="govuk-heading-m govuk-!-margin-bottom-2">Additional information (optional)</h2>
                <p className="govuk-hint govuk-!-margin-bottom-4">You can provide additional information not included in your uploaded documents.</p>
                <textarea
                  className="govuk-textarea"
                  id="additional-information"
                  rows={5}
                  maxLength={4000}
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                />
              </>
            ) : (
              <>
                <p className="govuk-body">You must provide the requested information here if you have not uploaded any documents.</p>
                <textarea
                  className="govuk-textarea"
                  id="additional-information"
                  rows={5}
                  maxLength={4000}
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                />
              </>
            )}
            <p id="additional-information-hint" className="govuk-hint" aria-live="polite">
              You can enter up to {(4000 - comment.length).toLocaleString()} characters.
            </p>
          </div>
          <button className="govuk-button" type="submit">Submit</button>
        </form>
      )}
      {request && <FirRequestDetails request={request} />}
            </div>
          </div>
  );
};