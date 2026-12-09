import React, { useRef } from 'react';
import { publicObjectionService } from '../services/publicObjectionService';
import { DOCUMENT_STATUS_TEXT } from '../constants/objectionContent';
import type { ObjectionDocument } from '../types/objectionJourney';
import '../../styles/cpo.css';
import '../../../../styles/Fileupload.css';

interface ObjectionDocumentsProps {
  documents: ObjectionDocument[];
  error?: string;
  busy: boolean;
  uploading: boolean;
  onUpload: (files: File[]) => void;
  onRemove: (document: ObjectionDocument) => void;
}

/**
 * SYEIA-2932: uploaded documents with Delete links, and the drop zone for adding more.
 * Same markup and styles as the shared components/FileUpload (gds-upload-*), which cannot be reused here
 * because it uploads through presigned URLs for a signed-in applicant.
 */
const ObjectionDocuments: React.FC<ObjectionDocumentsProps> = ({ documents, error, busy, uploading, onUpload, onRemove }) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const chooseFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length) onUpload(files);
    // Clear the input so choosing the same file again still triggers an upload.
    if (inputRef.current) inputRef.current.value = '';
  };

  const dropFiles = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (busy) return;
    const files = Array.from(event.dataTransfer.files);
    if (files.length) onUpload(files);
  };

  const openPicker = (event: React.MouseEvent<HTMLDivElement>) => {
    // The input sits inside the drop zone, so its own click bubbles back here.
    if (busy || event.target === inputRef.current) return;
    inputRef.current?.click();
  };

  return (
    <>
      {documents.length > 0 && (
        // Scan results arrive while the user is on the page, so screen readers announce them.
        <div className="govuk-!-margin-bottom-6" aria-live="polite">
          <h2 className="govuk-heading-s govuk-!-margin-bottom-2">Documents uploaded</h2>
          <ul className="govuk-task-list">
            {documents.map((document) => (
              <li className="govuk-task-list__item" key={document.fileId}>
                <span className="govuk-task-list__name-and-hint">
                  {document.status === 'rejected' ? (
                    <span>{document.fileName}</span>
                  ) : (
                    <a className="govuk-link" href={publicObjectionService.documentDownloadUrl(document.fileId)} target="_blank" rel="noopener noreferrer">
                      {document.fileName}<span className="govuk-visually-hidden"> (opens in a new tab)</span>
                    </a>
                  )}
                  {DOCUMENT_STATUS_TEXT[document.status] && (
                    <span className={`govuk-task-list__hint${document.status === 'rejected' ? ' govuk-error-message govuk-!-margin-bottom-0' : ''}`}>
                      {DOCUMENT_STATUS_TEXT[document.status]}
                    </span>
                  )}
                </span>
                <span className="govuk-task-list__status">
                  {/* Same Delete link as the shared FileUpload in S37 and NWL. */}
                  <a
                    href="#"
                    className="govuk-link"
                    aria-disabled={busy}
                    onClick={(event) => {
                      event.preventDefault();
                      if (!busy) onRemove(document);
                    }}
                  >
                    Delete<span className="govuk-visually-hidden"> {document.fileName}</span>
                  </a>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className={`govuk-form-group${error ? ' govuk-form-group--error' : ''}`}>
        <label className="govuk-label govuk-label--s" htmlFor="objection-documents">Upload documents (optional)</label>
        <div className="govuk-hint" id="objection-documents-hint">
          You can upload .pdf, .jpg, .jpeg, .png, .msg, .doc, .docx, .xls, and .xlsx files of up to 25MB each. Files cannot be password protected.
        </div>
        {error && (
          <p className="govuk-error-message" id="objection-documents-error">
            <span className="govuk-visually-hidden">Error:</span> {error}
          </p>
        )}
        {uploading && (
          <div className="gds-upload-status govuk-!-margin-bottom-4" role="status" aria-live="polite" aria-atomic="true">
            <span className="gds-upload-spinner" aria-hidden="true" />
            <strong className="govuk-body govuk-!-font-weight-bold govuk-!-margin-0">
              Uploading your files and checking them for viruses. This can take a few moments.
            </strong>
          </div>
        )}
        <div
          className={`gds-upload-dropzone${busy ? ' gds-upload-dropzone--disabled' : ''}`}
          aria-disabled={busy}
          onDragOver={(event) => event.preventDefault()}
          onDrop={dropFiles}
          onClick={openPicker}
        >
          <input
            ref={inputRef}
            className="govuk-visually-hidden"
            id="objection-documents"
            name="objection-documents"
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,.msg,.doc,.docx,.xls,.xlsx"
            disabled={busy}
            aria-describedby={`objection-documents-hint${error ? ' objection-documents-error' : ''}`}
            onChange={chooseFiles}
          />
          <div className="gds-upload-dropzone-content">
            <span className="govuk-body govuk-!-margin-0">No file chosen</span>
          </div>
          <button type="button" className="gds-upload-choose" disabled={busy}>Choose file</button>
          <span className="govuk-body govuk-!-margin-0">or drop file</span>
        </div>
      </div>
    </>
  );
};

export default ObjectionDocuments;
