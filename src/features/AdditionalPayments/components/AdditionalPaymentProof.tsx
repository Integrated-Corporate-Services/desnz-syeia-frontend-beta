import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ProofOfPaymentFields, {
  FILE_UPLOAD_SECTION_ID,
  TRANSACTION_NUMBER_FIELD_ID,
} from '../../Payments/components/ProofOfPaymentFields';
import { useProofOfPayment } from '../../Payments/hooks/useProofOfPayment';
import { FILE_CATEGORIES } from '../../../constants/fileCategoryConstants';
import {
  getAdditionalEvidenceConfirmPath,
  getAdditionalEvidencePresignedUrlPath,
} from '../services/additionalPaymentsService';
import { ADDITIONAL_PAYMENT_BUTTONS } from '../constants/additionalPayments';
import type { AdditionalPaymentFieldError } from '../hooks/useAdditionalPayment';
import { useSavedAdditionalEvidence } from '../hooks/useSavedAdditionalEvidence';

interface AdditionalPaymentProofProps {
  applicationId: string;
  requestId: string;
  attemptId: string | null;
  busy: boolean;
  summaryPath: string;
  onConfirm: (attemptId: string, transactionNumber?: string) => void;
  onFieldErrorsChange: (errors: AdditionalPaymentFieldError[]) => void;
}

const AdditionalPaymentProof: React.FC<AdditionalPaymentProofProps> = ({
  applicationId,
  requestId,
  attemptId,
  busy,
  summaryPath,
  onConfirm,
  onFieldErrorsChange,
}) => {
  const navigate = useNavigate();
  const proof = useProofOfPayment();
  const { transactionNumberError, fileValidationErrors } = proof;
  useSavedAdditionalEvidence(applicationId, requestId, proof.restoreSavedFiles);

  useEffect(() => {
    onFieldErrorsChange([
      ...(transactionNumberError ? [{ fieldId: TRANSACTION_NUMBER_FIELD_ID, message: transactionNumberError }] : []),
      ...fileValidationErrors.map((message) => ({ fieldId: FILE_UPLOAD_SECTION_ID, message })),
    ]);
  }, [transactionNumberError, fileValidationErrors, onFieldErrorsChange]);

  const handleConfirm = () => {
    if (!attemptId || proof.guardScanInProgress()) {
      return;
    }
    const transactionNumber = proof.validateTransactionNumber();
    if (transactionNumber === null) {
      return;
    }
    onConfirm(attemptId, transactionNumber || undefined);
  };

  return (
    <>
      <ProofOfPaymentFields
        proof={proof}
        applicationId={applicationId}
        category={FILE_CATEGORIES.ADDITIONAL_PAYMENT_PROOF}
        subCategory={requestId}
        prefix={`${applicationId}/ADDITIONAL_PAYMENTS/${requestId}/${FILE_CATEGORIES.ADDITIONAL_PAYMENT_PROOF}`}
        uploadEndpoints={{
          presignedUrl: getAdditionalEvidencePresignedUrlPath(applicationId, requestId),
          confirm: getAdditionalEvidenceConfirmPath(applicationId, requestId),
        }}
      />

      <div className="govuk-button-group">
        <button
          type="button"
          className="govuk-button"
          data-module="govuk-button"
          onClick={handleConfirm}
          disabled={busy || !attemptId}
          aria-busy={busy}
        >
          {busy ? 'Confirming...' : ADDITIONAL_PAYMENT_BUTTONS.CONFIRM_PAYMENT}
        </button>
        <button
          type="button"
          className="govuk-button govuk-button--secondary"
          data-module="govuk-button"
          onClick={() => navigate(summaryPath)}
          disabled={busy}
        >
          {ADDITIONAL_PAYMENT_BUTTONS.BACK_TO_APPLICATION_SUMMARY}
        </button>
      </div>
    </>
  );
};

export default AdditionalPaymentProof;
