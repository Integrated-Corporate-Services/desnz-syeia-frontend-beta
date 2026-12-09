import React, { useEffect, useState } from 'react';
import { createLogger } from '../../../utils/logger';
import { AdditionalPaymentError, AdditionalPaymentRequest, listAdditionalPayments } from '../services/additionalPaymentsService';
import AdditionalPaymentRequestCard from './AdditionalPaymentRequestCard';

const logger = createLogger('AdditionalPaymentSummary');

interface AdditionalPaymentSummaryProps {
  applicationId: string;
  basePath: string;
}

const AdditionalPaymentSummary: React.FC<AdditionalPaymentSummaryProps> = ({ applicationId, basePath }) => {
  const [requests, setRequests] = useState<AdditionalPaymentRequest[]>([]);

  useEffect(() => {
    let active = true;
    if (!applicationId) {
      return;
    }
    void listAdditionalPayments(applicationId)
      .then((result) => {
        if (active) setRequests(result);
      })
      .catch((err) => {
        if (!active) return;
        setRequests([]);
        if (err instanceof AdditionalPaymentError && err.status === 404) {
          logger.debug('No additional payment requests for application', { applicationId });
        } else {
          logger.error('Failed to load additional payment requests', { applicationId, error: err });
        }
      });
    return () => {
      active = false;
    };
  }, [applicationId]);

  if (requests.length === 0) {
    return null;
  }

  return (
    <>
      {requests.map((request) => (
        <AdditionalPaymentRequestCard
          key={request.request_id}
          applicationId={applicationId}
          basePath={basePath}
          request={request}
        />
      ))}
    </>
  );
};

export default AdditionalPaymentSummary;
