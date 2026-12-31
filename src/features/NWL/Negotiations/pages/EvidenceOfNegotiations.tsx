import React, { useState, useEffect, useRef } from 'react';
import PageTitle from '../../../../components/PageTitle';
import {
  LABELS,
  FORM_LABELS,
  CONTENT,
  CHARACTER_LIMITS,
  MESSAGES,
} from '../constants/negotiationsConstants';
import {
  useNegotiationsData,
  useFormValidation,
  useNegotiationsNavigation,
} from '../hooks';
import {
  NegotiationsBreadcrumbs,
  ErrorSummary,
  FormActions,
  TextAreaWithCounter,
} from '../components';
import { patchNegotiationsData } from '../services';
import FileUpload, { FileUploadHandle } from '../../../../components/FileUpload';
import { UploadedFile, ApplicationDocument } from '../../../../types/fileUpload';
import { useAuthUserContext } from '../../../../context/AuthUserContext';
import { NWL_FILE_CATEGORIES } from '../../../../constants/fileCategoryConstants';
import { createLogger } from '../../../../utils/logger';

import { useNWLProgress } from '../../hooks/useNWLProgress';
import { useSaveForLater } from '../../hooks/useSaveForLater';
import { uploadPendingFiles } from '../../hooks/uploadPendingFiles';
import { NWL_SUBSECTIONS } from '../../TaskList/utils/nwlProgressUtils';

const logger = createLogger('EvidenceOfNegotiations');

/**
 * Evidence of Negotiations Page
 * Collects comments and documents about negotiations
 */
const EvidenceOfNegotiations: React.FC = () => {
  const { appId, negotiationsData, refetchNegotiationsData, hasLoaded } = useNegotiationsData();
  const { errors, setErrors, validateComments } = useFormValidation();
  const { navigateToTaskList } = useNegotiationsNavigation(appId);
  const { user } = useAuthUserContext();
  const userId = user?.user_id;
  const fileUploadRef = useRef<FileUploadHandle>(null);
  const { updateProgress } = useNWLProgress(appId);

  const [comments, setComments] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [applicationDocuments, setApplicationDocuments] = useState<ApplicationDocument[]>([]);
  const [isFormDirty, setIsFormDirty] = useState(false); // Track if user has modified the form
  const [fileValidationErrors, setFileValidationErrors] = useState<string[]>([]);
  const [showErrorSummary, setShowErrorSummary] = useState(false);

  const handleDeleteFile = (fileId: string) => {
    setUploadedFiles(prev => prev.filter(file => file.id !== fileId));
    setApplicationDocuments(prev => prev.filter(doc => doc.fileId !== fileId));
  };

  // Log every render to track state changes
  logger.debug('[EvidenceOfNegotiations] ===== COMPONENT RENDER ===== ', {
    comments_value: comments,
    comments_length: comments.length,
    uploadedFiles_count: uploadedFiles.length,
    applicationDocuments_count: applicationDocuments.length,
    negotiationsData_available: !!negotiationsData,
    negotiationsData_comments: negotiationsData?.negotiations_comments,
    negotiationsData_comments_length: negotiationsData?.negotiations_comments?.length || 0,
    isFormDirty,
  });

  useEffect(() => {
    logger.debug('[EvidenceOfNegotiations] ===== useEffect triggered by negotiationsData change ===== ');
    logger.debug('[EvidenceOfNegotiations] negotiationsData value:', {
      hasData: !!negotiationsData,
      isNull: negotiationsData === null,
      isUndefined: negotiationsData === undefined,
      comments: negotiationsData?.negotiations_comments,
      comments_length: negotiationsData?.negotiations_comments?.length || 0,
      uploadedFilesCount: negotiationsData?.uploaded_files?.length || 0,
      applicationDocumentsCount: negotiationsData?.application_documents?.length || 0,
      raw_data: JSON.stringify(negotiationsData, null, 2),
    });
    
    if (negotiationsData) {
      const newComments = negotiationsData.negotiations_comments || '';
      const newUploadedFiles = negotiationsData.uploaded_files || [];
      const newApplicationDocuments = negotiationsData.application_documents || [];

      logger.debug('[EvidenceOfNegotiations] About to update state with:', {
        newComments,
        commentsLength: newComments.length,
        uploadedFilesCount: newUploadedFiles.length,
        applicationDocumentsCount: newApplicationDocuments.length,
        uploadedFilesSample: newUploadedFiles[0],
        applicationDocumentsSample: newApplicationDocuments[0],
      });

      // CRITICAL FIX: Only update comments if form hasn't been modified by user
      // This prevents refetches from clearing user input
      if (!isFormDirty) {
        setComments(newComments);
      }
      
      setUploadedFiles(newUploadedFiles);
      setApplicationDocuments(newApplicationDocuments);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [negotiationsData]); // CRITICAL: Do NOT include isFormDirty in dependencies - it would cause infinite loop!

  // Track when user modifies the comments field
  const [hasUserInteracted, setHasUserInteracted] = useState(false);

  // Watch for comments state changes
  useEffect(() => {
    logger.debug('[EvidenceOfNegotiations] Comments state changed:', {
      comments_value: comments,
      comments_length: comments.length,
      hasUserInteracted,
      timestamp: new Date().toISOString(),
    });
    // Mark form as dirty ONLY if user has interacted with the field
    // This prevents initial data load from marking the form as dirty
    if (hasUserInteracted) {
      setIsFormDirty(true);
      logger.debug('[EvidenceOfNegotiations] Form marked as DIRTY (user has interacted)');
    }
  }, [comments, hasUserInteracted]);

  const saveForLater = useSaveForLater({
    subsection: NWL_SUBSECTIONS.NEGOTIATIONS,
    section: 'negotiations',
    values: {
      negotiations_comments: comments,
      documentIds: applicationDocuments.map(doc => doc.documentId),
    },
    // This page is only reached by answering "Yes"
    context: { has_negotiations: true },
    ready: hasLoaded,
    beforeSave: async () => {
      const result = await uploadPendingFiles(fileUploadRef.current, (messages) => {
        setFileValidationErrors(messages);
        setShowErrorSummary(true);
      });
      if (!result) return false;
      setUploadedFiles(prev => [...prev, ...result.uploadedFiles]);
      setApplicationDocuments(prev => [...prev, ...result.applicationDocuments]);
      return { documentIds: [...applicationDocuments, ...result.applicationDocuments].map(doc => doc.documentId) };
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (fileUploadRef.current?.isBusy()) {
      const scanInProgressMessage = 'File scan is in progress. Wait for the scan to finish before continuing.';
      setErrors({ fileUpload: scanInProgressMessage });
      window.scrollTo(0, 0);
      setTimeout(() => {
        setErrors(prev => (Object.keys(prev).length === 1 && prev.fileUpload === scanInProgressMessage) ? {} : prev);
      }, 6000);
      return;
    }

    if (fileUploadRef.current) {
      const uploadResult = await fileUploadRef.current.triggerUpload();
      if (uploadResult.scanErrors.length > 0) {
        const scanErrors: Record<string, string> = {};
        uploadResult.scanErrors.forEach((message, index) => {
          scanErrors[`fileUpload-${index}`] = message;
        });
        setErrors(scanErrors);
        window.scrollTo(0, 0);
        return;
      }
    }

    if (!validateComments(comments, true)) {
      window.scrollTo(0, 0);
      return;
    }

    logger.debug('[EvidenceOfNegotiations] âœ“ Validation passed');

    if (!appId) {
      logger.error('[EvidenceOfNegotiations] âœ— No appId - cannot submit');
      return;
    }

    setIsSaving(true);

    try {
      // Use PATCH to update existing record
      // If record doesn't exist (404), will fallback to POST which requires has_negotiations
      const result = await patchNegotiationsData(appId, {
        has_negotiations: true, // Required for POST fallback - user reached this page via "Yes" answer
        negotiations_comments: comments,
        // Clear field from opposite flow
        no_negotiations_reason: '',
      });

      if (!result) {
        alert('Failed to save data. Please try again.');
        return;
      }

      // Wait a short moment to ensure database transaction is fully committed
      await new Promise(resolve => setTimeout(resolve, 500));

      // Reset both dirty flags since we just saved
      setIsFormDirty(false);
      setHasUserInteracted(false);

      // Refetch data to ensure state is updated
      await refetchNegotiationsData();
      
      // Update progress for Negotiations section
      try {
        await updateProgress('Negotiations', 'Completed');
      } catch (progressError) {
        // Continue even if progress update fails
      }
      
      navigateToTaskList();
    } catch (error) {
      alert('An error occurred while saving. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <PageTitle title="Provide evidence of negotiations" />
            <div className="govuk-width-container">
      <NegotiationsBreadcrumbs appId={appId} />

              <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <h1 className="govuk-heading-l">{LABELS.EVIDENCE_TITLE}</h1>

            {/* File Validation Error Summary */}
            {showErrorSummary && fileValidationErrors.length > 0 && (
              <div
                className="govuk-error-summary"
                data-module="govuk-error-summary"
                tabIndex={-1}
                role="alert"
              >
                <h2 className="govuk-error-summary__title">There is a problem</h2>
                <div className="govuk-error-summary__body">
                  <ul className="govuk-list govuk-error-summary__list">
                    {fileValidationErrors.map((error, index) => (
                      <li key={index}>
                        <a href="#file-upload">{error}</a>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            <ErrorSummary errors={errors} />

            <form onSubmit={handleSubmit} noValidate>
              {/* Additional Comments */}
              <TextAreaWithCounter
                id="comments"
                name="comments"
                label={FORM_LABELS.ADDITIONAL_COMMENTS}
                labelClassName="govuk-label govuk-label--m"
                hint={CONTENT.EVIDENCE_INTRO}
                value={comments}
                error={errors.comments}
                rows={8}
                maxLength={CHARACTER_LIMITS.MAX_COMMENTS}
                onChange={(value) => {
                  // Mark that user has interacted with this field
                  setHasUserInteracted(true);
                  setComments(value);
                }}
                characterRemainingMessage={MESSAGES.CHARACTER_REMAINING}
              />

              {/* File Upload Section */}
              <div className={`govuk-form-group ${fileValidationErrors.length > 0 ? 'govuk-form-group--error' : ''}`} id="file-upload">
                {fileValidationErrors.length > 0 && (
                  <p id="file-upload-error" className="govuk-error-message">
                    <span className="govuk-visually-hidden">Error:</span> {fileValidationErrors[0]}
                  </p>
                )}
                {uploadedFiles && uploadedFiles.length > 0 && (
                  <div className="govuk-!-margin-top-2">
                    <h2 className="govuk-heading-s">{FORM_LABELS.DOCUMENTS_UPLOADED}</h2>
                  </div>
                )}
                <FileUpload
                  ref={fileUploadRef}
                  title={FORM_LABELS.UPLOAD_EVIDENCE}
                  showTitle={true}
                  prefix={`${appId}/${NWL_FILE_CATEGORIES.NWL_NEGOTIATIONS}`}
                  applicationId={appId}
                  category={NWL_FILE_CATEGORIES.NWL_NEGOTIATIONS}
                  addedBy={userId}
                  uploadedFiles={uploadedFiles}
                  applicationDocuments={applicationDocuments}
                  uploadImmediately={true}
                  onDeleteFile={handleDeleteFile}
                  onValidationErrors={(errors) => {
                    setFileValidationErrors(errors);
                    if (errors.length > 0) {
                      setShowErrorSummary(true);
                    }
                  }}
                  onUploaded={(newUploadedFiles, newDocuments) => {
                    setUploadedFiles((prev) => [...prev, ...newUploadedFiles]);
                    setApplicationDocuments((prev) => [...prev, ...newDocuments]);
                  }}
                  showDocumentsHeading={true}
                />
              </div>

              <FormActions isSaving={isSaving} saveForLater={saveForLater} />
            </form>
          </div>
        </div>
          </div>
    </>
  );
};

export default EvidenceOfNegotiations;
