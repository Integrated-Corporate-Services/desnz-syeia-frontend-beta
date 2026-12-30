import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { S37_BASE_URL } from '../../../constants/s37';
import { FILE_CATEGORIES } from '../../../constants/fileCategoryConstants';
import FileUpload, { FileUploadHandle } from '../../../components/FileUpload';
import { useAuthUser } from '../../../hooks/useAuthUser';
import { useGetApplicationId } from '../../../hooks/useGetApplicationId';
import { useLpaConsultationPack } from '../../../hooks/useLpaConsultationPack';
import { createLogger } from '../../../utils/logger';
import PageTitle from '../../../components/PageTitle';
import { useBreadcrumb } from '../../../context/BreadcrumbContext';

const log = createLogger('LpaAdditionalDocumentsPage');

const SCAN_IN_PROGRESS_MESSAGE = 'File scan is in progress. Wait for the scan to finish before continuing.';

const LpaAdditionalDocumentsPage: React.FC = () => {
  const navigate = useNavigate();
  const applicationId = useGetApplicationId();
  const { user } = useAuthUser();
  const { consultationId } = useParams();
  const [searchParams] = useSearchParams();
  const consultationName = searchParams.get('consultationName') || '';
  const fileUploadRef = useRef<FileUploadHandle>(null);

  const { pack, setPack, loading, error, save } = useLpaConsultationPack(consultationId, applicationId);
  const [fileValidationErrors, setFileValidationErrors] = useState<string[]>([]);
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useBreadcrumb(
    <nav className="govuk-breadcrumbs" aria-label="Breadcrumb">
      <ol className="govuk-breadcrumbs__list">
        <li className="govuk-breadcrumbs__list-item">
          <Link className="govuk-breadcrumbs__link" to={`${S37_BASE_URL}/${applicationId}/task-list`}>
            Task list
          </Link>
        </li>
        <li className="govuk-breadcrumbs__list-item">
          <Link className="govuk-breadcrumbs__link" to={`${S37_BASE_URL}/${applicationId}/consultation-details`}>
            Manage consultation
          </Link>
        </li>
        <li className="govuk-breadcrumbs__list-item" aria-current="page">
          Add other supporting documents
        </li>
      </ol>
    </nav>
  );

  const handleDeleteFile = (fileId: string) => {
    setPack((prev: any) => ({
      ...prev,
      uploadedFiles: (prev?.uploadedFiles || []).filter((file: any) => file.id !== fileId),
      applicationDocuments: (prev?.applicationDocuments || []).filter((doc: any) => doc.fileId !== fileId),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (fileUploadRef.current?.isBusy()) {
      setFileValidationErrors([SCAN_IN_PROGRESS_MESSAGE]);
      setTimeout(() => {
        setFileValidationErrors(prev => (prev.length === 1 && prev[0] === SCAN_IN_PROGRESS_MESSAGE ? [] : prev));
      }, 6000);
      return;
    }
    if (fileValidationErrors.length > 0) return;

    setSaving(true);
    try {
      await save();
      navigate(
        `${S37_BASE_URL}/${applicationId}/consultation/${consultationId}/email-consultee?orgname=${encodeURIComponent(
          pack?.consultation?.org_name || consultationName || ''
        )}`
      );
    } catch (err) {
      log.error('Error saving supporting documents:', err);
      setSubmitError('Failed to save the supporting documents. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;

  const lpaName = pack?.consultation?.org_name || consultationName || 'LPA';
  const hasErrors = fileValidationErrors.length > 0 || !!submitError;

  return (
    <>
      <PageTitle title="Add other supporting documents (optional)" />
      <div className="govuk-width-container">
        {hasErrors && (
          <div
            className="govuk-error-summary govuk-!-width-two-thirds"
            role="alert"
            tabIndex={-1}
            data-module="govuk-error-summary"
          >
            <h2 className="govuk-error-summary__title">There is a problem</h2>
            <div className="govuk-error-summary__body">
              <ul className="govuk-list govuk-error-summary__list">
                {fileValidationErrors.map((message, index) => (
                  <li key={index}>
                    <a href="#file-upload">{message}</a>
                  </li>
                ))}
                {submitError && <li>{submitError}</li>}
              </ul>
            </div>
          </div>
        )}

        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <h1 className="govuk-heading-l">
              <span className="govuk-caption-xl govuk-!-margin-top-0">
                <strong>{lpaName}</strong>
              </span>
              Add other supporting documents (optional)
            </h1>

            <form onSubmit={handleSubmit} noValidate>
              <div id="file-upload" tabIndex={-1}>
                <FileUpload
                  ref={fileUploadRef}
                  title="Upload documents"
                  prefix={applicationId ? `${applicationId}/${FILE_CATEGORIES.CONSULTATION_REQUEST}/${consultationId}/${FILE_CATEGORIES.CONSULTATION_ADDITIONAL_DOCUMENTS}` : ''}
                  applicationId={applicationId}
                  category={FILE_CATEGORIES.CONSULTATION_ADDITIONAL_DOCUMENTS}
                  addedBy={user?.user_id}
                  uploadedFiles={pack?.uploadedFiles || []}
                  applicationDocuments={pack?.applicationDocuments || []}
                  uploadImmediately={true}
                  onValidationErrors={setFileValidationErrors}
                  onDeleteFile={handleDeleteFile}
                  onUploaded={(newUploadedFiles, newApplicationDocuments) => {
                    setPack((prev: any) => ({
                      ...prev,
                      uploadedFiles: [...(prev?.uploadedFiles || []), ...newUploadedFiles],
                      applicationDocuments: [...(prev?.applicationDocuments || []), ...newApplicationDocuments],
                    }));
                  }}
                  consultationId={consultationId}
                />
              </div>

              <div className="govuk-button-group govuk-!-margin-top-6">
                <button type="submit" className="govuk-button" disabled={saving}>
                  {saving ? 'Saving...' : 'Save and continue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </>
  );
};

export default LpaAdditionalDocumentsPage;
