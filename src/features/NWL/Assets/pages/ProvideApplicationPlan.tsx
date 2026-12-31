import React, { useState, useRef, useEffect } from 'react';
import PageTitle from '../../../../components/PageTitle';
import { useNavigate, Link } from 'react-router-dom';
import { NWL_BASE_URL } from '../../../../constants/nwl';
import { useApplicationId, useAssetsData } from '../hooks';
import { BREADCRUMBS, LABELS, HINTS, FORM_ERRORS, MESSAGES } from '../constants';
import FileUpload, { FileUploadHandle } from '../../../../components/FileUpload';
import { UploadedFile, ApplicationDocument } from '../../../../types/fileUpload';
import { useAuthUserContext } from '../../../../context/AuthUserContext';
import { NWL_FILE_CATEGORIES } from '../../../../constants/fileCategoryConstants';
import { createLogger } from '../../../../utils/logger';
import { nwlAssetService } from '../services/nwlAssetService';
import { useBreadcrumb } from '../../../../context/BreadcrumbContext';
import SaveForLaterButton from '../../components/SaveForLaterButton';
import { useSaveForLater } from '../../hooks/useSaveForLater';
import { uploadPendingFiles } from '../../hooks/uploadPendingFiles';
import { NWL_SUBSECTIONS } from '../../TaskList/utils/nwlProgressUtils';

const logger = createLogger('ProvideApplicationPlan');

const ProvideApplicationPlan: React.FC = () => {
  const navigate = useNavigate();
  const applicationId = useApplicationId();
  const { user } = useAuthUserContext();
  const userId = user?.user_id;
  const fileUploadRef = useRef<FileUploadHandle>(null);
  
  // Fetch existing assets data
  const { assetsData, loading } = useAssetsData(applicationId);
  
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [applicationDocuments, setApplicationDocuments] = useState<ApplicationDocument[]>([]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [fileValidationErrors, setFileValidationErrors] = useState<string[]>([]);
  const [error, setError] = useState<string>('');
  const [showErrorSummary, setShowErrorSummary] = useState(false);

  // Load existing files when assetsData is available
  useEffect(() => {
    if (assetsData && !loading) {
      logger.debug('[ProvideApplicationPlan] Loading existing files', {
        uploadedFilesCount: assetsData.uploadedFiles?.length || 0,
        documentsCount: assetsData.applicationDocuments?.length || 0,
      });

      if (assetsData.uploadedFiles && assetsData.uploadedFiles.length > 0) {
        setUploadedFiles(assetsData.uploadedFiles);
      }

      if (assetsData.applicationDocuments && assetsData.applicationDocuments.length > 0) {
        setApplicationDocuments(assetsData.applicationDocuments);
      }
    }
  }, [assetsData, loading]);

  const saveForLater = useSaveForLater({
    subsection: NWL_SUBSECTIONS.ASSETS,
    values: { documentIds: applicationDocuments.map(doc => doc.documentId) },
    ready: !loading,
    beforeSave: async () => {
      const result = await uploadPendingFiles(fileUploadRef.current, (errors) => {
        setFileValidationErrors(errors);
        setError(errors[0]);
        setShowErrorSummary(true);
      });
      if (!result) return false;
      setUploadedFiles(prev => [...prev, ...result.uploadedFiles]);
      setApplicationDocuments(prev => [...prev, ...result.applicationDocuments]);
      return { documentIds: [...applicationDocuments, ...result.applicationDocuments].map(doc => doc.documentId) };
    },
  });

  const handleDeleteFile = (fileId: string) => {
    setUploadedFiles(prev => prev.filter(file => file.id !== fileId));
    setApplicationDocuments(prev => prev.filter(doc => doc.fileId !== fileId));
    // Clear validation errors when file is deleted
    setFileValidationErrors([]);
    setError('');
    setShowErrorSummary(false);
  };

  const handleSubmit = async () => {
    // Clear any stale validation errors before starting
    setFileValidationErrors([]);
    setError('');
    setShowErrorSummary(false);

    if (fileUploadRef.current?.isBusy()) {
      const scanInProgressMessage = 'File scan is in progress. Wait for the scan to finish before continuing.';
      setFileValidationErrors([scanInProgressMessage]);
      setError(scanInProgressMessage);
      setShowErrorSummary(true);
      setTimeout(() => {
        setError(prev => (prev === scanInProgressMessage ? '' : prev));
        setFileValidationErrors(prev => (prev.length === 1 && prev[0] === scanInProgressMessage) ? [] : prev);
      }, 6000);
      return;
    }

    if (fileUploadRef.current) {
      try {
        logger.debug('[handleSubmit] Uploading pending files', {
          applicationId,
          pendingFileCount: pendingFiles.length,
        });

        const result = await fileUploadRef.current.triggerUpload();
        if (result.scanErrors.length > 0) {
          setFileValidationErrors(result.scanErrors);
          setError(result.scanErrors[0]);
          setShowErrorSummary(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        if (result && result.uploadedFiles.length > 0) {
          logger.info('[handleSubmit] Files uploaded to S3 successfully', {
            uploadedCount: result.uploadedFiles.length,
          });
        }
      } catch (uploadError) {
        logger.error('[handleSubmit] Error uploading files to S3', { error: uploadError });
        setError(FORM_ERRORS.FILE_UPLOAD_FAILED);
        setShowErrorSummary(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    }

    // Validate that files exist
    if (uploadedFiles.length === 0 && pendingFiles.length === 0) {
      logger.warn('[handleSubmit] No files to save');
      setError(FORM_ERRORS.MISSING_FILE);
      setShowErrorSummary(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    try {
      logger.debug('[handleSubmit] Saving application plan data', {
        applicationId,
      });

      await nwlAssetService.saveApplicationPlanDocuments(applicationId!);

      logger.info('[handleSubmit] Application plan data saved successfully', {
        applicationId,
      });

      // Clear errors
      setError('');
      setShowErrorSummary(false);

      // Navigate to assets match plan page
      navigate(`${NWL_BASE_URL}/${applicationId}/plan-verification`);
    } catch (saveError) {
      logger.error('[handleSubmit] Error saving file metadata to database', {
        error: saveError instanceof Error ? saveError.message : 'Unknown error',
      });
      setError('Failed to save documents. Please try again.');
      setShowErrorSummary(true);
    }
  };

  useBreadcrumb(
    <nav className="govuk-breadcrumbs" aria-label="Breadcrumb">
      <ol className="govuk-breadcrumbs__list">
        <li className="govuk-breadcrumbs__list-item">
          <Link
            className="govuk-breadcrumbs__link"
            to={`${NWL_BASE_URL}/${applicationId}/task-list`}
          >
            {BREADCRUMBS.TASK_LIST}
          </Link>
        </li>
        <li className="govuk-breadcrumbs__list-item" aria-current="page">
          {BREADCRUMBS.ASSETS}
        </li>
      </ol>
    </nav>
  );

  return (
    <>
      <PageTitle title="Provide an application plan" />
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          
          <h1 className="govuk-heading-xl">{LABELS.APPLICATION_PLAN_TITLE}</h1>

          {/* Loading State */}
          {loading && (
            <p className="govuk-body">Loading existing files...</p>
          )}

          {/* Error Summary */}
          {!loading && showErrorSummary && (error || fileValidationErrors.length > 0) && (
            <div
              className="govuk-error-summary"
              data-module="govuk-error-summary"
              tabIndex={-1}
              role="alert"
            >
              <h2 className="govuk-error-summary__title">There is a problem</h2>
              <div className="govuk-error-summary__body">
                <ul className="govuk-list govuk-error-summary__list">
                  <li>
                    <a href="#file-upload">{error || fileValidationErrors[0]}</a>
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* Description */}
          {!loading && (
            <>

              <p className="govuk-body">{HINTS.APPLICATION_PLAN_INTRO}</p>
              <p className="govuk-body">{HINTS.APPLICATION_PLAN_MUST_SHOW_HEADING}</p>
              <ul className="govuk-list govuk-list--bullet">
                {HINTS.APPLICATION_PLAN_BULLETS.map((bullet, index) => (
                  <li key={index}>{bullet}</li>
                ))}
              </ul>
              <p className="govuk-body">
                <a
                  href={HINTS.APPLICATION_PLAN_GUIDANCE_LINK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {HINTS.APPLICATION_PLAN_GUIDANCE_LINK_TEXT}
                </a>
              </p>

              {/* File Upload Section */}
              <div className={`govuk-form-group ${error || fileValidationErrors.length > 0 ? 'govuk-form-group--error' : ''}`}>
                {(error || fileValidationErrors.length > 0) && (
                  <p id="file-upload-error" className="govuk-error-message">
                    <span className="govuk-visually-hidden">Error:</span> {error || fileValidationErrors[0]}
                  </p>
                )}
                
                {uploadedFiles && uploadedFiles.length > 0 && (
                  <div className="govuk-!-margin-top-2">
                    <h2 className="govuk-heading-s">{MESSAGES.DOCUMENTS_UPLOADED}</h2>
                  </div>
                )}
                
                <FileUpload
                  key={`file-upload-${applicationId}-${assetsData?.metadata_id || 'new'}`}
                  ref={fileUploadRef}
                  title={LABELS.UPLOAD_SECTION_TITLE}
                  showTitle={true}
                  prefix={`${applicationId}/${NWL_FILE_CATEGORIES.NWL_PLAN_INFO}`}
                  applicationId={applicationId}
                  category={NWL_FILE_CATEGORIES.NWL_PLAN_INFO}
                  addedBy={userId}
                  uploadedFiles={uploadedFiles}
                  applicationDocuments={applicationDocuments}
                  showDocumentsHeading={true}
                  uploadImmediately={true}
                  onDeleteFile={handleDeleteFile}
                  onPendingFilesChange={setPendingFiles}
                  onValidationErrors={(errors) => {
                    setFileValidationErrors(errors);
                    if (errors.length > 0) {
                      setShowErrorSummary(true);
                      setError(errors[0]);
                    } else {
                      // Clear all error states when validation passes
                      setShowErrorSummary(false);
                      setError('');
                    }
                  }}
                  onUploaded={(newUploadedFiles, newProjectDocuments) => {
                    setUploadedFiles(prev => [...prev, ...newUploadedFiles]);
                    setApplicationDocuments(prev => [...prev, ...newProjectDocuments]);
                    // Clear validation errors after successful upload
                    setFileValidationErrors([]);
                    setError('');
                    setShowErrorSummary(false);
                  }}
                />
              </div>
            </>
          )}

          {/* Form Actions */}
          {!loading && (
            <div className="govuk-button-group">
              <button
                type="button"
                className="govuk-button"
                data-module="govuk-button"
                onClick={handleSubmit}
              >
                {LABELS.CONTINUE}
              </button>
              <SaveForLaterButton saveForLater={saveForLater} />
            </div>
          )}
        </div>
      </div>
        </>
  );
};

export default ProvideApplicationPlan;
