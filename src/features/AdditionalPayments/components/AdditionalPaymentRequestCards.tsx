import React from 'react';
import type { AdditionalPaymentRequest } from '../services/additionalPaymentsService';
import AdditionalPaymentRequestCard from './AdditionalPaymentRequestCard';

interface AdditionalPaymentRequestCardsProps {
  applicationId: string;
  basePath: string;
  requests: AdditionalPaymentRequest[];
}

const AdditionalPaymentRequestCards: React.FC<AdditionalPaymentRequestCardsProps> = ({
  applicationId,
  basePath,
  requests,
}) => (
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

export default AdditionalPaymentRequestCards;
