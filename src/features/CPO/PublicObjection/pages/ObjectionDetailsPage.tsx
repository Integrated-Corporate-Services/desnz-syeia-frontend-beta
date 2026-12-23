import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import FileUpload, { type FileUploadHandle } from '../../../../components/FileUpload';
import type { ApplicationDocument, UploadedFile } from '../../../../types/fileUpload';
import ObjectionPage from '../components/ObjectionPage';
import { OBJECTION_ROUTES } from '../constants/objectionRoutes';
import {
  characterCountMessage,
  OBJECTION_DETAILS_MAX_LENGTH,
  OBJECTION_DOCUMENTS_CATEGORY,
  OBJECTION_DOCUMENTS_LABEL,
  OBJECTION_PROCEDURE_GUIDANCE_URL,
  OBJECTION_MAX_DOCUMENTS,
  OBJECTION_MESSAGES,
} from '../constants/objectionContent';
import { useObjectionForm } from '../hooks/useObjectionForm';
import { useDocumentScanPolling } from '../hooks/useDocumentScanPolling';
import { publicObjectionService } from '../services/publicObjectionService';
import type { ObjectionDocument, ObjectionJourney } from '../types/objectionJourney';

const HEADING = 'Provide the objection';
// The input ID of the shared FileUpload, so the error summary links to it.
const FILE_INPUT_ID = 'file-upload-input';

// The journey's documents in the shapes the shared FileUpload lists; a rejected file goes in its failed-scan list.
const toUploadedFile = (document: ObjectionDocument): UploadedFile => ({
  id: document.fileId,
  storageProvider: 'aws_s3',
  s3Key: '',
  bucketName: '',
  virtualFolder: '',
  filename: document.fileName,
  fileContentType: '',
  fileSizeBytes: 0,
  uploadedAtTimestamp: '',
  scanStatus: document.status === 'checking' ? 'PENDING' : 'COMPLETED',
  scanResult: { checking: null, ready: 'CLEAN', rejected: 'INFECTED' }[document.status] as UploadedFile['scanResult'],
  virusName: null,
});

const toApplicationDocument = (document: ObjectionDocument): ApplicationDocument => ({
  documentId: document.fileId,
  applicationId: '',
  fileId: document.fileId,
  category: OBJECTION_DOCUMENTS_CATEGORY,
  addedBy: '',
  addedAt: '',
});

/** SYEIA-2932: the objection text and supporting documents. */
const ObjectionDetailsPage: React.FC = () => {
  const { journey, setJourney, saving, errors, errorFor, clearError, save, showFailure, navigate, changing, withChange, backTo } = useObjectionForm();
  const [objectionDetails, setObjectionDetails] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const fileUploadRef = useRef<FileUploadHandle>(null);
  const detailsError = errorFor('objection-details');
  const documents = journey?.documents;
  const uploadedFiles = useMemo(() => (documents ?? []).map(toUploadedFile), [documents]);
  const applicationDocuments = useMemo(() => (documents ?? []).map(toApplicationDocument), [documents]);
  // Kept apart from the text errors, so clearing a text error does not make the upload errors look new (and move focus).
  const fileSummaryErrors = useMemo(() => fileErrors.map((message) => ({ fieldId: FILE_INPUT_ID, message })), [fileErrors]);
  const summaryErrors = useMemo(() => [...errors, ...fileSummaryErrors], [errors, fileSummaryErrors]);

  useEffect(() => {
    if (journey && !loaded) {
      setObjectionDetails(journey.objectionDetails);
      setLoaded(true);
    }
  }, [journey, loaded]);

  const updateJourney = useCallback((updated: ObjectionJourney) => setJourney(updated), [setJourney]);
  useDocumentScanPolling(journey, updateJourney, showFailure);

  // Each scan poll sends a rejected file's message again: keep the same list, so the summary does not take focus.
  const showFileErrors = useCallback((messages: string[]) => {
    setFileErrors((current) =>
      current.length === messages.length && current.every((message, index) => message === messages[index]) ? current : messages
    );
  }, []);

  // An upload batch has ended, even after a failed scan check: read the journey again so every stored file is listed.
  const refreshDocuments = () => {
    publicObjectionService.get().then(setJourney).catch(showFailure);
  };

  const fileActions = useMemo(() => ({
    download: (file: UploadedFile) => { window.location.href = publicObjectionService.documentDownloadUrl(file.id); },
    // A failed delete rejects, so FileUpload keeps the file listed with its Delete link (the error is in the summary).
    delete: async (fileId: string) => {
      if (!(await save(() => publicObjectionService.removeDocument(fileId)))) throw new Error('Document not deleted');
    },
  }), [save]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    // A file still uploading or being scanned is not on the journey yet, so check your answers would leave it out.
    if (fileUploadRef.current?.isBusy()) {
      setFileErrors([OBJECTION_MESSAGES.UPLOAD_IN_PROGRESS]);
      return;
    }
    const saved = await save(() => publicObjectionService.saveObjectionDetails(objectionDetails));
    if (!saved) return;
    // Organisations and representatives name every objector next (SYEIA-2937).
    const namesNeeded = saved.objectorType === 'representative';
    if (namesNeeded && (!changing || !saved.objectorNames.length)) navigate(withChange(OBJECTION_ROUTES.OBJECTOR_NAMES));
    else navigate(OBJECTION_ROUTES.CHECK_ANSWERS);
  };

  const countMessage = characterCountMessage(objectionDetails.length);
  const overLimit = objectionDetails.length > OBJECTION_DETAILS_MAX_LENGTH;

  return (
    <ObjectionPage title={HEADING} backTo={backTo(OBJECTION_ROUTES.WHO_IS_OBJECTING)} errors={summaryErrors}>
      {journey && loaded && (
        <>
          <span className="govuk-caption-l">Order {journey.reference}</span>
          <h1 className="govuk-heading-l">{HEADING}</h1>
          <p className="govuk-body">
            Provide as much detail as possible. You can upload one or more documents if you don’t have enough space in the text box.
          </p>
          <p className="govuk-body">
            <a className="govuk-link govuk-link--no-visited-state" href={OBJECTION_PROCEDURE_GUIDANCE_URL} target="_blank" rel="noreferrer noopener">
              Read the guidance on objecting to a CPO (opens in a new tab)
            </a>{' '}
            to learn more about the process.
          </p>
          <form onSubmit={submit} noValidate>
            <div className={`govuk-form-group govuk-character-count${detailsError ? ' govuk-form-group--error' : ''}`}>
              <label className="govuk-label govuk-label--s govuk-!-margin-bottom-3" htmlFor="objection-details">Enter the objection</label>
              <div className="govuk-hint" id="objection-details-hint">
                Enter a summary of the objection if you are uploading the full objection in a document
              </div>
              {detailsError && (
                <p className="govuk-error-message" id="objection-details-error">
                  <span className="govuk-visually-hidden">Error:</span> {detailsError}
                </p>
              )}
              <textarea
                className={`govuk-textarea${detailsError || overLimit ? ' govuk-textarea--error' : ''}`}
                id="objection-details"
                name="objection-details"
                rows={5}
                aria-describedby={`objection-details-hint objection-details-count${detailsError ? ' objection-details-error' : ''}`}
                value={objectionDetails}
                onChange={(event) => { setObjectionDetails(event.target.value); clearError('objection-details'); }}
              />
              <div
                id="objection-details-count"
                className={`govuk-character-count__message${overLimit ? ' govuk-error-message' : ' govuk-hint'}`}
                aria-live="polite"
              >
                {countMessage}
              </div>
            </div>
            <div className={`govuk-form-group${fileErrors.length ? ' govuk-form-group--error' : ''}`}>
              {fileErrors.map((message) => (
                <p className="govuk-error-message" key={message}>
                  <span className="govuk-visually-hidden">Error:</span> {message}
                </p>
              ))}
              {/* The shared upload of S37 and NWL, sending to this journey's endpoints. */}
              <FileUpload
                ref={fileUploadRef}
                title={OBJECTION_DOCUMENTS_LABEL}
                titleHeadingLevel="h2"
                showDocumentsHeading="visible"
                category={OBJECTION_DOCUMENTS_CATEGORY}
                maxFiles={OBJECTION_MAX_DOCUMENTS}
                maxFilesError={OBJECTION_MESSAGES.DOCUMENT_TOO_MANY}
                showMaxFilesHint={false}
                uploadImmediately
                uploadedFiles={uploadedFiles}
                applicationDocuments={applicationDocuments}
                uploadEndpoints={publicObjectionService.uploadEndpoints}
                fileActions={fileActions}
                onValidationErrors={showFileErrors}
                onUploadSettled={refreshDocuments}
              />
            </div>
            <button className="govuk-button" type="submit" disabled={saving}>Continue</button>
          </form>
        </>
      )}
    </ObjectionPage>
  );
};

export default ObjectionDetailsPage;
