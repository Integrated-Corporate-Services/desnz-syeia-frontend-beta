import { useEffect, useMemo, useState } from 'react';
import { createLogger } from '../../../utils/logger';
import { isAdditionalPaymentsFeatureDisabled } from '../../../utils/disabledFormTypes';
import { ADDITIONAL_PAYMENT_PAGE_IDS } from '../constants/additionalPayments';
import {
  AdditionalPaymentError,
  AdditionalPaymentRequest,
  listAdditionalPayments,
} from '../services/additionalPaymentsService';

const logger = createLogger('useAdditionalPaymentRequests');

const SETTLED_STATUSES: AdditionalPaymentRequest['status'][] = ['PROCESSING_ADDITIONAL_PAYMENT', 'PAID', 'WITHDRAWN'];

export interface AdditionalPaymentRequestGroups {
  outstanding: AdditionalPaymentRequest[];
  settled: AdditionalPaymentRequest[];
}

export function groupAdditionalPaymentRequests(requests: AdditionalPaymentRequest[]): AdditionalPaymentRequestGroups {
  return {
    outstanding: requests.filter((request) => request.status === 'NOT_PAID'),
    settled: requests.filter((request) => SETTLED_STATUSES.includes(request.status)),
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
    listAdditionalPayments(applicationId, ADDITIONAL_PAYMENT_PAGE_IDS.APPLICATION_SUMMARY)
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

export interface AdditionalPaymentCardsProps {
  applicationId: string;
  basePath: string;
  requests: AdditionalPaymentRequest[];
}

export interface AdditionalPaymentSummaryCards {
  outstanding: AdditionalPaymentCardsProps;
  settled: AdditionalPaymentCardsProps;
}

export function useAdditionalPaymentSummaryCards(
  applicationId: string | undefined,
  applicationBaseUrl: string
): AdditionalPaymentSummaryCards {
  const id = applicationId || '';
  const { outstanding, settled } = useAdditionalPaymentRequests(id, !isAdditionalPaymentsFeatureDisabled());
  return useMemo(() => {
    const basePath = `${applicationBaseUrl}/${id}/additional-payments`;
    return {
      outstanding: { applicationId: id, basePath, requests: outstanding },
      settled: { applicationId: id, basePath, requests: settled },
    };
  }, [applicationBaseUrl, id, outstanding, settled]);
}
