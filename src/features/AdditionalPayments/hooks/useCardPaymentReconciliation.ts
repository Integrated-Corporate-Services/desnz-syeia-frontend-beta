import { useEffect, useRef } from 'react';
import { createLogger } from '../../../utils/logger';
import {
  AdditionalPaymentAttemptStatus,
  AdditionalPaymentError,
  AdditionalPaymentRequest,
  reconcileAdditionalPaymentAttempt,
} from '../services/additionalPaymentsService';
import {
  ADDITIONAL_PAYMENT_PAGE_IDS,
  CARD_RECONCILE_MAX_TRIES,
  CARD_RECONCILE_RETRY_MS,
} from '../constants/additionalPayments';
import { AdditionalPaymentStep, getReconcilableCardAttempt } from '../utils/additionalPaymentView';

const logger = createLogger('useCardPaymentReconciliation');

const FINAL_STATUSES: AdditionalPaymentAttemptStatus[] = ['SUCCEEDED', 'FAILED'];
const RESULT_STEPS: AdditionalPaymentStep[] = ['/result', '/processing'];

type ReconcileOutcome = 'settled' | 'unresolved';

interface CardPaymentReconciliationInput {
  applicationId: string;
  requestId: string;
  step: AdditionalPaymentStep;
  request: AdditionalPaymentRequest | null;
  onSettled: () => Promise<unknown>;
  onUnresolved: () => void;
}

const sameId = (value: string | null | undefined, expected: string): boolean =>
  Boolean(value && expected && value.toLowerCase() === expected.toLowerCase());

const isRouteRequest = (request: AdditionalPaymentRequest, applicationId: string, requestId: string): boolean =>
  sameId(request.request_id, requestId) && sameId(request.application_id, applicationId);

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const isRetryable = (error: unknown): boolean => !(error instanceof AdditionalPaymentError) || error.status >= 500;

export function useCardPaymentReconciliation({
  applicationId,
  requestId,
  step,
  request,
  onSettled,
  onUnresolved,
}: CardPaymentReconciliationInput): void {
  const startedKeyRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!request || !isRouteRequest(request, applicationId, requestId)) {
      return;
    }
    if (request.status === 'WITHDRAWN') {
      startedKeyRef.current = null;
      return;
    }
    if (!RESULT_STEPS.includes(step)) {
      return;
    }
    const attemptId = getReconcilableCardAttempt(request)?.attempt_id;
    const key = `${applicationId}:${requestId}:${attemptId}`;
    if (startedKeyRef.current === key || !attemptId) {
      return;
    }
    startedKeyRef.current = key;
    const isCurrent = (): boolean => mountedRef.current && startedKeyRef.current === key;

    const reconcile = async (): Promise<ReconcileOutcome> => {
      for (let tries = 1; isCurrent() && tries <= CARD_RECONCILE_MAX_TRIES; tries++) {
        try {
          const attempt = await reconcileAdditionalPaymentAttempt(
            applicationId,
            requestId,
            attemptId,
            ADDITIONAL_PAYMENT_PAGE_IDS.CARD_PAYMENT_RESULT
          );
          if (FINAL_STATUSES.includes(attempt.status)) {
            return 'settled';
          }
        } catch (error) {
          logger.error('Failed to reconcile additional payment attempt', { applicationId, requestId, tries, error });
          if (!isRetryable(error)) {
            return 'unresolved';
          }
        }
        if (tries < CARD_RECONCILE_MAX_TRIES) {
          await wait(CARD_RECONCILE_RETRY_MS);
        }
      }
      return 'unresolved';
    };

    void reconcile().then((outcome) => {
      if (!isCurrent()) {
        return;
      }
      if (outcome === 'unresolved') {
        onUnresolved();
      }
      void onSettled();
    });
  }, [applicationId, requestId, step, request, onSettled, onUnresolved]);
}
