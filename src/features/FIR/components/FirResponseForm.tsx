import React, { useRef, useState } from 'react';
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
  const [uploadErrors, setUploadErrors] = useState<Record<string, string[]>>({});
  const [comment, setComment] = useState('');
  const [documents, setDocuments] = useState<ApplicationDocument[]>([]);
  const [uploadedFilesByCategory, setUploadedFilesByCategory] = useState<Record<string, UploadedFile[]>>({});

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
  const fieldErrors: FirFieldError[] = selectedCategories.flatMap((category) =>
    (uploadErrors[category] || []).map((message) => ({ href: `#${uploadSectionId(category)}`, message })),
  );

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    // A rejected file is still on screen - make the applicant deal with it before submitting.
    if (fieldErrors.length > 0) {
      window.scrollTo(0, 0);
      return;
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
      setUploadErrors((current) => ({ ...current, ...scanErrorsByCategory }));
      window.scrollTo(0, 0);
      return;
    }

    const uploadedDocuments = [
      ...documents,
      ...uploadResults.flatMap((result) => result?.applicationDocuments || []),
    ];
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
            const categoryErrors = uploadErrors[category] || [];
            return (
            <div
              className={`govuk-!-margin-bottom-6${categoryErrors.length > 0 ? ' govuk-form-group--error' : ''}`}
              id={uploadSectionId(category)}
              key={category}
            >
              <div className="govuk-section-break govuk-section-break--visible govuk-!-margin-bottom-4" aria-hidden="true" />
              <h2 className="govuk-heading-m govuk-!-margin-bottom-2">Upload {FIR_CATEGORY_LABELS[category] || category}</h2>
              {categoryErrors.map((message, index) => (
                <p className="govuk-error-message" id={`${uploadSectionId(category)}-error-${index}`} key={index}>
                  <span className="govuk-visually-hidden">Error:</span> {message}
                </p>
              ))}
              <details
                className="govuk-details"
                data-module="govuk-details"
                open={(uploadedFilesByCategory[category]?.length ?? 0) > 0 || categoryErrors.length > 0}
              >
                <summary className="govuk-details__summary">
                  <span className="govuk-details__summary-text">View or add documents</span>
                </summary>
                <div className="govuk-details__text">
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
                    }}
                    onDeleteFile={(fileId) => handleDeleteFile(category, fileId)}
                    onValidationErrors={(errors) => {
                      setUploadErrors((current) => {
                        if (errors.length === 0 && !current[category]) return current;
                        const next = { ...current };
                        if (errors.length > 0) next[category] = errors;
                        else delete next[category];
                        return next;
                      });
                    }}
                  />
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