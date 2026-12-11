import React from 'react';
import FileUpload from '../../../components/FileUpload';
import type { ProofOfPaymentState } from '../hooks/useProofOfPayment';

export const TRANSACTION_NUMBER_FIELD_ID = 'transaction-number';
export const FILE_UPLOAD_SECTION_ID = 'file-upload-section';

interface ProofOfPaymentFieldsProps {
  proof: ProofOfPaymentState;
  applicationId: string;
  category: string;
  prefix: string;
  subCategory?: string;
  addedBy?: string;
  uploadEndpoints?: { presignedUrl: string; confirm: string };
  onFieldChange?: () => void;
}

const ProofOfPaymentFields: React.FC<ProofOfPaymentFieldsProps> = ({
  proof,
  applicationId,
  category,
  prefix,
  subCategory,
  addedBy,
  uploadEndpoints,
  onFieldChange,
}) => {
  const { transactionNumber, transactionNumberError, fileValidationErrors } = proof;

  return (
    <>
      <h1 className="govuk-heading-xl">Provide proof of payment</h1>

      <p className="govuk-body">
        If possible, please provide proof of payment to help us reconcile your payment more quickly.
      </p>

      <p className="govuk-body">Here are some examples of acceptable proof of payment:</p>

      <ul className="govuk-list govuk-list--bullet govuk-!-margin-bottom-4">
        <li><strong>Transaction number</strong> - this is usually found within the details of the bank transfer</li>
        <li><strong>Document showing the bank transfer</strong> - this could be a remittance advice note or transfer receipt showing all the details of the transaction</li>
      </ul>

      <div className={`govuk-form-group${transactionNumberError ? ' govuk-form-group--error' : ''}`}>
        <label className="govuk-label govuk-label--m" htmlFor={TRANSACTION_NUMBER_FIELD_ID}>
          Transaction number (optional)
        </label>
        <input
          className={`govuk-input govuk-input--width-20${transactionNumberError ? ' govuk-input--error' : ''}`}
          id={TRANSACTION_NUMBER_FIELD_ID}
          name={TRANSACTION_NUMBER_FIELD_ID}
          type="text"
          aria-invalid={transactionNumberError ? true : undefined}
          aria-describedby={transactionNumberError ? `${TRANSACTION_NUMBER_FIELD_ID}-error` : undefined}
          value={transactionNumber}
          onChange={(e) => {
            proof.changeTransactionNumber(e.target.value);
            onFieldChange?.();
          }}
        />
        {transactionNumberError && (
          <p id={`${TRANSACTION_NUMBER_FIELD_ID}-error`} className="govuk-error-message">
            <span className="govuk-visually-hidden">Error:</span> {transactionNumberError}
          </p>
        )}
      </div>

      <div
        id={FILE_UPLOAD_SECTION_ID}
        className={`govuk-form-group govuk-!-margin-top-4${
          fileValidationErrors.length > 0 ? ' govuk-form-group--error' : ''
        }`}
      >
        <label className="govuk-label govuk-label--s" htmlFor="file-upload-input">
          Upload a document showing full details of the bank transfer (optional)
        </label>
        {fileValidationErrors.map((validationError, index) => (
          <p key={`inline-file-error-${index}`} className="govuk-error-message" id={`file-upload-error-${index}`}>
            <span className="govuk-visually-hidden">Error:</span> {validationError}
          </p>
        ))}
        <FileUpload
          ref={proof.fileUploadRef}
          showTitle={false}
          hasExternalLabel
          prefix={prefix}
          applicationId={applicationId}
          category={category}
          subCategory={subCategory}
          addedBy={addedBy}
          uploadedFiles={proof.uploadedFiles}
          applicationDocuments={proof.applicationDocuments}
          uploadEndpoints={uploadEndpoints}
          onValidationErrors={proof.handleFileValidationErrors}
          onUploaded={proof.handleUploaded}
          onDeleteFile={proof.handleDeleteFile}
          uploadImmediately={true}
        />
      </div>
    </>
  );
};

export default ProofOfPaymentFields;
