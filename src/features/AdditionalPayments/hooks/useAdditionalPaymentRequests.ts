import { useEffect, useMemo, useState } from 'react';
import { createLogger } from '../../../utils/logger';
import {
  AdditionalPaymentError,
  AdditionalPaymentRequest,
  listAdditionalPayments,
} from '../services/additionalPaymentsService';

const logger = createLogger('useAdditionalPaymentRequests');

export interface AdditionalPaymentRequestGroups {
  outstanding: AdditionalPaymentRequest[];
  settled: AdditionalPaymentRequest[];
}

export function groupAdditionalPaymentRequests(requests: AdditionalPaymentRequest[]): AdditionalPaymentRequestGroups {
  return {
    outstanding: requests.filter((request) => request.status === 'NOT_PAID'),
    settled: requests.filter((request) => request.status === 'PROCESSING' || request.status === 'PAID'),
  };
}

export function useAdditionalPaymentRequests(applicationId: string, enabled: boolean): AdditionalPaymentRequestGroups {
  const [requests, setRequests] = useState<AdditionalPaymentRequest[]>([]);

  useEffect(() => {
    if (!enabled || !applicationId) {
      setRequests([]);
      return;
    }
    let active = true;
    listAdditionalPayments(applicationId)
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
  }, [applicationId, enabled]);

  return useMemo(() => groupAdditionalPaymentRequests(requests), [requests]);
}
