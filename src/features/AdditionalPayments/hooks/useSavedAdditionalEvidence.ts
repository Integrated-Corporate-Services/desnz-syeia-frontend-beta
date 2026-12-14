import { useEffect } from 'react';
import { createLogger } from '../../../utils/logger';
import type { ApplicationDocument, UploadedFile } from '../../../types/fileUpload';
import { getAdditionalEvidence } from '../services/additionalPaymentsService';
import { ADDITIONAL_PAYMENT_PAGE_IDS } from '../constants/additionalPayments';

const logger = createLogger('useSavedAdditionalEvidence');

export function useSavedAdditionalEvidence(
  applicationId: string,
  requestId: string,
  restoreSavedFiles: (files: UploadedFile[], documents: ApplicationDocument[]) => void
): void {
  useEffect(() => {
    if (!applicationId || !requestId) {
      return;
    }
    let active = true;
    getAdditionalEvidence(applicationId, requestId, ADDITIONAL_PAYMENT_PAGE_IDS.PROVIDE_PROOF_OF_PAYMENT)
      .then(({ uploadedFiles, applicationDocuments }) => {
        if (active) {
          restoreSavedFiles(uploadedFiles, applicationDocuments);
        }
      })
      .catch((err) => {
        logger.error('Failed to load saved proof of payment', { applicationId, requestId, error: err });
      });
    return () => {
      active = false;
    };
  }, [applicationId, requestId, restoreSavedFiles]);
}
