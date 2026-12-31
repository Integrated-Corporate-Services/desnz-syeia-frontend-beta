import React, { useState, useEffect, useRef } from 'react';
import PageTitle from '../../../../components/PageTitle';
import { useGetApplicationId } from '../../../../hooks/useGetApplicationId';
import { useNWLProgress } from '../../hooks/useNWLProgress';
import {
  LandDetailsBreadcrumbs,
  FormActions,
  ErrorSummary,
  TextAreaWithCounter,
} from '../components';
import {
  useLandDetailsData,
  useFormValidation,
  useLandNavigation,
} from '../hooks';
import { LAND_DETAILS_LABELS, LAND_DETAILS_VALIDATION } from '../constants';
import FileUpload, { FileUploadHandle } from '../../../../components/FileUpload';
import { NWL_FILE_CATEGORIES } from '../../../../constants/fileCategoryConstants';
import { LAND_DETAILS_SUBCATEGORIES } from '../constants';
import { useAuthUser } from '../../../../hooks/useAuthUser';
import { UploadedFile, ApplicationDocument } from '../../../../types/fileUpload';
import { useSaveForLater } from '../../hooks/useSaveForLater';
import { uploadPendingFiles } from '../../hooks/uploadPendingFiles';
import { NWL_SUBSECTIONS } from '../../TaskList/utils/nwlProgressUtils';

const UnregisteredLandDetails: React.FC = () => {
  const applicationId = useGetApplicationId();
  const { landDetails, updateLandDetails, hasLoaded } = useLandDetailsData(applicationId);
  const { errors, validateUnregisteredLand, clearError } = useFormValidation();
  const { goToOSGridReference } = useLandNavigation(applicationId);
  const { user } = useAuthUser();
  const userId = user?.user_id;
  const fileUploadRef = useRef<FileUploadHandle>(null);
  const { updateProgress } = useNWLProgress(applicationId || undefined);

  const [explanation, setExplanation] = useState(landDetails.unregistered_land_explanation || '');

  // Sync form with fetched data
  useEffect(() => {
    setExplanation(landDetails.unregistered_land_explanation || '');
  }, [landDetails.unregistered_land_explanation]);
  const [isSaving, setIsSaving] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [fileValidationErrors, setFileValidationErrors] = useState<string[]>([]);
  const [fileUploadError, setFileUploadError] = useState<string>('');

  const maxCharacters = 4000;

  // Files/documents only for this page's subCategory
  const pageSubCategory = LAND_DETAILS_SUBCATEGORIES.UNREGISTERED_LAND;
  const pageApplicationDocuments = (landDetails.applicationDocuments || []).filter(doc => ((doc.subCategory || (doc as any).sub_category || '').toString().toUpperCase()) === pageSubCategory);
  const pageUploadedFiles = (landDetails.uploadedFiles || []).filter(file => pageApplicationDocuments.some(doc => doc.fileId === file.id));

  const handleExplanationChange = (value: string) => {
    setExplanation(value);
    clearError('unregisteredLand');
  };

  const handlePendingFilesChange = (files: File[]) => {
    setPendingFiles(files);
    if (files && files.length > 0) {
      setFileUploadError('');
    }
  };

  const handleDeleteFile = (fileId: string) => {
    // Only remove files/documents belonging to UNREGISTERED_LAND subCategory
    const targetSub = LAND_DETAILS_SUBCATEGORIES.UNREGISTERED_LAND;
    const remainingDocuments = (landDetails.applicationDocuments || []).filter(doc => {
      const sub = (doc.subCategory || (doc as any).sub_category || '').toString().toUpperCase();
      if (doc.fileId === fileId && sub === targetSub) return false;
      return true;
    });
    const remainingFiles = (landDetails.uploadedFiles || []).filter(file => {
      const hasDocInThisSub = (landDetails.applicationDocuments || []).some(doc => (doc.fileId === file.id) && ((doc.subCategory || (doc as any).sub_category || '').toString().toUpperCase() === targetSub));
      if (file.id === fileId && hasDocInThisSub) return false;
      return true;
    });

    updateLandDetails({
      uploadedFiles: remainingFiles,
      applicationDocuments: remainingDocuments,
    });
  };

  const saveForLater = useSaveForLater({
    subsection: NWL_SUBSECTIONS.LAND_REGISTRY,
    section: 'land-details',
    values: {
      land_ownership_unknown_reason: explanation,
      documentIds: pageApplicationDocuments.map(doc => doc.fileId),
    },
    ready: hasLoaded,
    beforeSave: async () => {
      const result = await uploadPendingFiles(fileUploadRef.current, setFileValidationErrors);
      if (!result) return false;
      if (result.uploadedFiles.length === 0) return;
      await updateLandDetails({
        uploadedFiles: [...(landDetails.uploadedFiles || []), ...result.uploadedFiles],
        applicationDocuments: [...(landDetails.applicationDocuments || []), ...result.applicationDocuments],
      });
      return { documentIds: [...pageApplicationDocuments, ...result.applicationDocuments].map(doc => doc.fileId) };
    },
  });

  const handleSaveAndContinue = async () => {
    if (fileUploadRef.current?.isBusy()) {
      const scanInProgressMessage = 'File scan is in progress. Wait for the scan to finish before continuing.';
      setFileValidationErrors([scanInProgressMessage]);
      window.scrollTo(0, 0);
      setTimeout(() => {
        setFileValidationErrors(prev => (prev.length === 1 && prev[0] === scanInProgressMessage) ? [] : prev);
      }, 6000);
      return;
    }

    const explanationValid = validateUnregisteredLand(explanation);

    const hasUploadedFiles = pageUploadedFiles && pageUploadedFiles.length > 0;
    const hasPendingFiles = pendingFiles && pendingFiles.length > 0;
    const fileUploadValid = hasUploadedFiles || hasPendingFiles;

    if (!fileUploadValid) {
      setFileUploadError(LAND_DETAILS_VALIDATION.UNREGISTERED_LAND_DOCUMENT_REQUIRED);
    } else {
      setFileUploadError('');
    }

    if (!explanationValid || !fileUploadValid) {
      window.scrollTo(0, 0);
      return;
    }

    setIsSaving(true);

    try {
      if (fileUploadRef.current) {
        const { uploadedFiles: newUploadedFiles, applicationDocuments: newDocs, scanErrors } =
          await fileUploadRef.current.triggerUpload();

        if (scanErrors.length > 0) {
          setFileValidationErrors(scanErrors);
          window.scrollTo(0, 0);
          return;
        }

        await updateLandDetails({
          unregistered_land_explanation: explanation,
          uploadedFiles: [...(landDetails.uploadedFiles || []), ...newUploadedFiles],
          applicationDocuments: [...(landDetails.applicationDocuments || []), ...newDocs],
        });
      } else {
        await updateLandDetails({
          unregistered_land_explanation: explanation,
          uploadedFiles: landDetails.uploadedFiles || [],
          applicationDocuments: landDetails.applicationDocuments || [],
        });
      }

      try {
        await updateProgress('Land registry', 'Completed');
      } catch (err) {
      }

      goToOSGridReference();
    } catch (error) {
      // Error is handled by updateLandDetails or file upload
    } finally {
      setIsSaving(false);
    }
  };

  const errorFields = {
    unregisteredLand: 'unregistered-land-explanation',
    fileUpload: 'file-upload-error',
  };

  const labels = LAND_DETAILS_LABELS.UNREGISTERED_LAND;

  return (
    <>
      <PageTitle title="Unregistered land details" />
            <div className="govuk-width-container">
        <LandDetailsBreadcrumbs
          applicationId={applicationId} 
          currentPage={labels.PAGE_TITLE}
        />

              <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <ErrorSummary
              errors={{ ...errors, ...(fileUploadError ? { fileUpload: fileUploadError } : {}) }}
              errorFields={errorFields}
            />

            <h1 className="govuk-heading-l">{labels.PAGE_TITLE}</h1>

            <form>
              <TextAreaWithCounter
                id="unregistered-land-explanation"
                name="unregisteredLandExplanation"
                label={labels.DESCRIPTION}
                value={explanation}
                error={errors.unregisteredLand}
                rows={8}
                maxLength={maxCharacters}
                onChange={handleExplanationChange}
                showLabel={true}
              />

              <div className={`govuk-form-group${fileValidationErrors.length > 0 || fileUploadError ? ' govuk-form-group--error' : ''}`}>
                {fileValidationErrors.length > 0 && fileValidationErrors.map((error, index) => (
                  <p key={index} id={`fileValidation-error-${index}`} className="govuk-error-message">
                    <span className="govuk-visually-hidden">Error:</span> {error}
                  </p>
                ))}
                {fileUploadError && (
                  <p id="file-upload-error" className="govuk-error-message">
                    <span className="govuk-visually-hidden">Error:</span> {fileUploadError}
                  </p>
                )}

                {pageUploadedFiles && pageUploadedFiles.length > 0 && (
                  <div className="govuk-!-margin-top-2">
                    <h2 className="govuk-heading-s">{labels.DOCUMENTS_UPLOADED}</h2>
                  </div>
                )}
                <FileUpload
                  ref={fileUploadRef}
                  title={labels.UPLOAD_SECTION_TITLE}
                  showTitle={false}
                  prefix={`${applicationId}/${NWL_FILE_CATEGORIES.NWL_UNREGISTERED_LAND}`}
                  applicationId={applicationId}
                  category={NWL_FILE_CATEGORIES.NWL_UNREGISTERED_LAND}
                  subCategory="UNREGISTERED_LAND"
                  addedBy={userId}
                  uploadedFiles={pageUploadedFiles}
                  applicationDocuments={pageApplicationDocuments}
                  uploadImmediately={true}
                  onDeleteFile={handleDeleteFile}
                  onPendingFilesChange={handlePendingFilesChange}
                  onValidationErrors={setFileValidationErrors}
                  onUploaded={(newUploadedFiles: UploadedFile[], newDocs: ApplicationDocument[]) => {
                    setFileUploadError('');
                    updateLandDetails({
                      uploadedFiles: [...(landDetails.uploadedFiles || []), ...newUploadedFiles],
                      applicationDocuments: [...(landDetails.applicationDocuments || []), ...newDocs]
                    });
                  }}
                />
              </div>

              <FormActions
                onSaveAndContinue={handleSaveAndContinue}
                isSaving={isSaving}
                saveForLater={saveForLater}
              />
            </form>
          </div>
        </div>
            </div>
    </>
  );
};

export default UnregisteredLandDetails;
