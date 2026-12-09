import React, { useRef, useState } from 'react';
import FileUpload, { FileUploadHandle } from '../../../components/FileUpload';
import { FILE_CATEGORIES } from '../../../constants/fileCategoryConstants';
import { UploadedFile, ApplicationDocument } from '../../../types/fileUpload';
import { isValidTransactionNumber } from '../../../constants/payment';
import {
  getAdditionalEvidenceConfirmPath,
  getAdditionalEvidencePresignedUrlPath,
} from '../services/additionalPaymentsService';
import { ADDITIONAL_PAYMENT_BUTTONS, ADDITIONAL_PAYMENT_COPY, ADDITIONAL_PAYMENT_TITLES } from '../constants/additionalPayments';

interface AdditionalPaymentProofProps {
  applicationId: string;
  requestId: string;
  attemptId: string | null;
  busy: boolean;
  onConfirm: (attemptId: string, transactionNumber?: string) => void;
}

const AdditionalPaymentProof: React.FC<AdditionalPaymentProofProps> = ({
  applicationId,
  requestId,
  attemptId,
  busy,
  onConfirm,
}) => {
  const [transactionNumber, setTransactionNumber] = useState('');
  const [transactionNumberError, setTransactionNumberError] = useState('');
  const [fileValidationErrors, setFileValidationErrors] = useState<string[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [applicationDocuments, setApplicationDocuments] = useState<ApplicationDocument[]>([]);

  const fileUploadRef = useRef<FileUploadHandle>(null);

  const handleConfirm = () => {
    if (!attemptId) {
      return;
    }

    const trimmedTransactionNumber = transactionNumber.trim();
    if (trimmedTransactionNumber && !isValidTransactionNumber(trimmedTransactionNumber)) {
      setTransactionNumberError(ADDITIONAL_PAYMENT_COPY.TRANSACTION_NUMBER_INVALID);
      return;
    }
    setTransactionNumberError('');

    if (fileUploadRef.current?.isBusy()) {
      setFileValidationErrors([ADDITIONAL_PAYMENT_COPY.FILE_SCAN_IN_PROGRESS]);
      return;
    }

    onConfirm(attemptId, trimmedTransactionNumber || undefined);
  };

  return (
    <>
      <h1 className="govuk-heading-xl">{ADDITIONAL_PAYMENT_TITLES.PROOF_OF_PAYMENT}</h1>

      <p className="govuk-body">
        If possible, please provide proof of payment to help us reconcile your payment more quickly. You can
        continue without providing a transaction number or a document.
      </p>

      <div className={`govuk-form-group${transactionNumberError ? ' govuk-form-group--error' : ''}`}>
        <label className="govuk-label govuk-label--m" htmlFor="additional-payment-transaction-number">
          {ADDITIONAL_PAYMENT_COPY.TRANSACTION_NUMBER_LABEL}
        </label>
        {transactionNumberError && (
          <p id="additional-payment-transaction-number-error" className="govuk-error-message">
            <span className="govuk-visually-hidden">Error:</span> {transactionNumberError}
          </p>
        )}
        <input
          className={`govuk-input govuk-input--width-20${transactionNumberError ? ' govuk-input--error' : ''}`}
          id="additional-payment-transaction-number"
          name="additional-payment-transaction-number"
          type="text"
          aria-invalid={transactionNumberError ? true : undefined}
          aria-describedby={transactionNumberError ? 'additional-payment-transaction-number-error' : undefined}
          value={transactionNumber}
          onChange={(e) => {
            setTransactionNumber(e.target.value);
            setTransactionNumberError('');
          }}
        />
      </div>

      <div
        className={`govuk-form-group govuk-!-margin-top-4${fileValidationErrors.length > 0 ? ' govuk-form-group--error' : ''}`}
      >
        <label className="govuk-label govuk-label--s" htmlFor="file-upload-input">
          {ADDITIONAL_PAYMENT_COPY.UPLOAD_LABEL}
        </label>
        {fileValidationErrors.map((validationError, index) => (
          <p key={`additional-payment-file-error-${index}`} className="govuk-error-message">
            <span className="govuk-visually-hidden">Error:</span> {validationError}
          </p>
        ))}
        <FileUpload
          ref={fileUploadRef}
          showTitle={false}
          hasExternalLabel
          applicationId={applicationId}
          category={FILE_CATEGORIES.PAYMENT_PROOF}
          subCategory={requestId}
          prefix={`${applicationId}/ADDITIONAL_PAYMENTS/${requestId}`}
          uploadedFiles={uploadedFiles}
          applicationDocuments={applicationDocuments}
          uploadEndpoints={{
            presignedUrl: getAdditionalEvidencePresignedUrlPath(applicationId, requestId),
            confirm: getAdditionalEvidenceConfirmPath(applicationId, requestId),
          }}
          onValidationErrors={setFileValidationErrors}
          onUploaded={(newUploadedFiles, newDocs) => {
            setFileValidationErrors([]);
            setUploadedFiles((prev) => [...prev, ...newUploadedFiles]);
            setApplicationDocuments((prev) => [...prev, ...newDocs]);
          }}
          onDeleteFile={(fileId) => {
            setUploadedFiles((prev) => prev.filter((f) => f.id !== fileId));
            setApplicationDocuments((prev) => prev.filter((doc) => doc.fileId !== fileId));
          }}
          uploadImmediately
        />
      </div>

      <div className="govuk-button-group govuk-!-margin-top-6">
        <button
          type="button"
          className="govuk-button"
          onClick={handleConfirm}
          disabled={busy || !attemptId}
          aria-busy={busy}
        >
          {busy ? 'Confirming...' : ADDITIONAL_PAYMENT_BUTTONS.CONFIRM_PAYMENT}
        </button>
      </div>
    </>
  );
};

export default AdditionalPaymentProof;
