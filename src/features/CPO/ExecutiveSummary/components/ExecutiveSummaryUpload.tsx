import { forwardRef } from 'react';
import FileUpload, { type FileUploadHandle } from '../../../../components/FileUpload';
import { deleteDocument } from '../../../../services/s3ApiService';
import { downloadS3FileOnSameTab } from '../../../../utils/s3DownloadUtil';
import { EXECUTIVE_SUMMARY_CATEGORY, EXECUTIVE_SUMMARY_COPY, EXECUTIVE_SUMMARY_SUBCATEGORY } from '../constants/executiveSummaryConstants';
import type { ExecutiveSummaryDocument } from '../types/executiveSummary';

type Props = {
  applicationId: string;
  documents: ExecutiveSummaryDocument[];
  onUploaded: () => void;
  onDeleteFile: (fileId: string) => void;
  onValidationErrors: (messages: string[]) => void;
};

const fileName = (document: ExecutiveSummaryDocument) => document.filename ? document.filename.split('/').pop() : '';

const ExecutiveSummaryUpload = forwardRef<FileUploadHandle, Props>(({ applicationId, documents, onUploaded, onDeleteFile, onValidationErrors }, ref) => {
  const download = (document: ExecutiveSummaryDocument) => {
    void downloadS3FileOnSameTab(document.s3_key || '', document.file_id, applicationId, document.document_id)
      .catch(() => onValidationErrors(['Unable to download this document. Try again.']));
  };

  const remove = async (document: ExecutiveSummaryDocument) => {
    try {
      await deleteDocument(document.document_id);
      onDeleteFile(document.file_id);
      onValidationErrors([]);
    } catch {
      onValidationErrors(['Unable to delete the document. Try again.']);
    }
  };

  return <>
    {/* SYEIA-2952: one visible "Documents uploaded" heading. FileUpload's own (visually hidden) heading and list are
        turned off with showDocumentsHeading={false} so screen readers do not hear the heading twice. */}
    {documents.length > 0 && <div className="govuk-!-margin-bottom-6">
      <h2 className="govuk-heading-s govuk-!-margin-bottom-2">{EXECUTIVE_SUMMARY_COPY.documentsUploaded}</h2>
      <ul className="govuk-task-list">
        {documents.map((document) => <li className="govuk-task-list__item" key={document.file_id}>
          <span className="govuk-task-list__name-and-hint" style={{ overflowWrap: 'anywhere' }}>
            <a className="govuk-link" href="#executive-summary-heading" onClick={(event) => { event.preventDefault(); download(document); }}>{fileName(document)}</a>
          </span>
          <span className="govuk-task-list__status">
            <button className="govuk-link cpo-notice-text-action" type="button" onClick={() => void remove(document)}>
              Delete<span className="govuk-visually-hidden"> {fileName(document)}</span>
            </button>
          </span>
        </li>)}
      </ul>
    </div>}
    <FileUpload
      ref={ref}
      title={EXECUTIVE_SUMMARY_COPY.uploadTitle}
      applicationId={applicationId}
      category={EXECUTIVE_SUMMARY_CATEGORY}
      subCategory={EXECUTIVE_SUMMARY_SUBCATEGORY}
      prefix={`${applicationId}/${EXECUTIVE_SUMMARY_CATEGORY}`}
      uploadImmediately
      showDocumentsHeading={false}
      uploadedFiles={documents.map((document) => ({ id: document.file_id, storageProvider: 'aws_s3', s3Key: document.s3_key, bucketName: '', virtualFolder: document.s3_key ? document.s3_key.split('/').slice(0, -1).join('/') : '', filename: document.filename, fileContentType: document.file_content_type, fileSizeBytes: document.file_size_bytes, uploadedAtTimestamp: document.uploaded_at_timestamp }))}
      applicationDocuments={documents.map((document) => ({ documentId: document.document_id, applicationId, fileId: document.file_id, category: EXECUTIVE_SUMMARY_CATEGORY, subCategory: EXECUTIVE_SUMMARY_SUBCATEGORY, addedBy: document.added_by, addedAt: document.added_at }))}
      onValidationErrors={onValidationErrors}
      onDeleteFile={onDeleteFile}
      onUploaded={onUploaded}
    />
  </>;
});

export default ExecutiveSummaryUpload;
