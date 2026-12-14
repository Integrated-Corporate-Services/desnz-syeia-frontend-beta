import React from 'react';
import type { AdditionalPaymentCardsProps } from '../hooks/useAdditionalPaymentRequests';
import AdditionalPaymentRequestCard from './AdditionalPaymentRequestCard';

const AdditionalPaymentRequestCards: React.FC<AdditionalPaymentCardsProps> = ({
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
