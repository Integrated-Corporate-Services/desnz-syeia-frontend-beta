import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useGetApplicationId } from '../../../hooks/useGetApplicationId';
import { createLogger } from '../../../utils/logger';
import {
  AdditionalPaymentAttempt,
  AdditionalPaymentError,
  AdditionalPaymentRequest,
  confirmAdditionalBankTransfer,
  createAdditionalPaymentAttempt,
  generateAdditionalInvoice,
  getAdditionalPayment,
  reconcileAdditionalPaymentAttempt,
  trustedCardUrl,
  validAdditionalAmount,
} from '../services/additionalPaymentsService';
import { ADDITIONAL_PAYMENT_ERRORS } from '../constants/additionalPayments';
import { AdditionalPaymentStep } from '../utils/additionalPaymentView';

const logger = createLogger('useAdditionalPayment');

const STEP_SUFFIXES: AdditionalPaymentStep[] = [
  '/invoice',
  '/payment-method',
  '/bank-transfer',
  '/proof',
  '/result',
  '/processing',
];

const TERMINAL_REQUEST_STATUSES = ['PAID', 'PROCESSING', 'WITHDRAWN'];
const LIVE_ATTEMPT_STATUSES = ['INITIATING', 'ACTIVE', 'UNKNOWN'];

const sessionKey = (applicationId: string, requestId: string): string =>
  `additional-payment:${applicationId}:${requestId}`;

function deriveStep(pathname: string, requestId: string): AdditionalPaymentStep {
  const marker = `/${requestId}`;
  const idx = pathname.indexOf(marker);
  const suffix = idx === -1 ? '' : pathname.slice(idx + marker.length);
  const match = STEP_SUFFIXES.find((candidate) => suffix === candidate || suffix.startsWith(`${candidate}/`));
  return match || '';
}

export function useAdditionalPayment() {
  const navigate = useNavigate();
  const location = useLocation();
  const applicationId = useGetApplicationId();
  const { requestId = '' } = useParams<{ requestId: string }>();

  const [request, setRequest] = useState<AdditionalPaymentRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const errorSummaryRef = useRef<HTMLDivElement | null>(null);
  const reconcileAttemptedRef = useRef(false);

  const step = useMemo(() => deriveStep(location.pathname, requestId), [location.pathname, requestId]);

  const loadRequest = useCallback(async (): Promise<AdditionalPaymentRequest | null> => {
    if (!applicationId || !requestId) {
      return null;
    }
    try {
      const latest = await getAdditionalPayment(applicationId, requestId);
      setRequest(latest);
      return latest;
    } catch (err) {
      const message =
        err instanceof AdditionalPaymentError && err.status === 404
          ? ADDITIONAL_PAYMENT_ERRORS.LOAD_FAILED
          : ADDITIONAL_PAYMENT_ERRORS.LOAD_FAILED;
      setError(message);
      setRequest(null);
      logger.error('Failed to load additional payment request', { applicationId, requestId, error: err });
      return null;
    }
  }, [applicationId, requestId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    loadRequest().finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [loadRequest]);

  useEffect(() => {
    if (reconcileAttemptedRef.current || !applicationId || !requestId) {
      return;
    }
    if (step !== '/result' && step !== '/processing') {
      return;
    }
    const key = sessionKey(applicationId, requestId);
    const stored = sessionStorage.getItem(key);
    if (!stored) {
      return;
    }
    reconcileAttemptedRef.current = true;
    let parsed: { attemptId?: string } = {};
    try {
      parsed = JSON.parse(stored);
    } catch {
      sessionStorage.removeItem(key);
      return;
    }
    if (!parsed.attemptId) {
      sessionStorage.removeItem(key);
      return;
    }
    reconcileAdditionalPaymentAttempt(applicationId, requestId, parsed.attemptId)
      .then(() => loadRequest())
      .catch((err) => {
        logger.error('Failed to reconcile additional payment attempt', { applicationId, requestId, error: err });
      })
      .finally(() => {
        sessionStorage.removeItem(key);
      });
  }, [applicationId, requestId, step, loadRequest]);

  useEffect(() => {
    if ((error || Object.keys(fieldErrors).length > 0) && errorSummaryRef.current) {
      errorSummaryRef.current.focus();
    }
  }, [error, fieldErrors]);

  const liveAttempt = request?.latest_attempt ?? null;
  const liveAttemptOutcome = liveAttempt?.status;

  const pending =
    request?.status === 'NOT_PAID' &&
    ((liveAttemptOutcome !== undefined && liveAttemptOutcome !== 'FAILED') ||
      (step === '/result' && (!reconcileAttemptedRef.current || liveAttemptOutcome !== 'FAILED')) ||
      step === '/processing');

  const actionable =
    request?.status === 'NOT_PAID' && !pending && validAdditionalAmount(request?.amount_pence ?? null);

  const completed = request?.status === 'PAID' || request?.status === 'PROCESSING';

  const failed =
    !loading &&
    request?.status === 'NOT_PAID' &&
    step === '/result' &&
    liveAttemptOutcome === 'FAILED';

  const groupedActions =
    !loading &&
    !pending &&
    request?.status === 'NOT_PAID' &&
    (step !== '/result' && step !== '/processing' || failed);

  const act = useCallback(
    async (action: (latest: AdditionalPaymentRequest) => Promise<void>): Promise<void> => {
      setError('');
      setFieldErrors({});
      setBusy(true);
      try {
        const latest = await loadRequest();
        if (!latest) {
          return;
        }
        if (TERMINAL_REQUEST_STATUSES.includes(latest.status)) {
          setError(ADDITIONAL_PAYMENT_ERRORS.ALREADY_SETTLED);
          return;
        }
        const latestAttemptStatus = latest.latest_attempt?.status;
        if (latestAttemptStatus && LIVE_ATTEMPT_STATUSES.includes(latestAttemptStatus)) {
          setError(ADDITIONAL_PAYMENT_ERRORS.ATTEMPT_IN_PROGRESS);
          return;
        }
        await action(latest);
      } catch (err) {
        const message = err instanceof Error ? err.message : ADDITIONAL_PAYMENT_ERRORS.GENERIC;
        setError(message);
        logger.error('Additional payment action failed', { applicationId, requestId, error: err });
      } finally {
        setBusy(false);
      }
    },
    [applicationId, requestId, loadRequest]
  );

  const handleGenerateInvoice = useCallback(async () => {
    await act(async () => {
      setGenerating(true);
      try {
        const updated = await generateAdditionalInvoice(applicationId, requestId);
        setRequest(updated);
      } catch (err) {
        setError(err instanceof Error ? err.message : ADDITIONAL_PAYMENT_ERRORS.INVOICE_GENERATION_FAILED);
        throw err;
      } finally {
        setGenerating(false);
      }
    });
  }, [act, applicationId, requestId]);

  const handlePayByCard = useCallback(async () => {
    await act(async () => {
      let attempt: AdditionalPaymentAttempt;
      try {
        attempt = await createAdditionalPaymentAttempt(applicationId, requestId, 'CARD');
      } catch (err) {
        setError(err instanceof Error ? err.message : ADDITIONAL_PAYMENT_ERRORS.PAYMENT_INITIATION_FAILED);
        throw err;
      }
      const safeUrl = trustedCardUrl(attempt.next_url);
      if (!safeUrl) {
        setError(ADDITIONAL_PAYMENT_ERRORS.PAYMENT_INITIATION_FAILED);
        return;
      }
      sessionStorage.setItem(
        sessionKey(applicationId, requestId),
        JSON.stringify({ applicationId, requestId, attemptId: attempt.attempt_id })
      );
      window.location.assign(safeUrl);
    });
  }, [act, applicationId, requestId]);

  const handleSelectBankTransfer = useCallback(async () => {
    await act(async () => {
      let attempt: AdditionalPaymentAttempt;
      try {
        attempt = await createAdditionalPaymentAttempt(applicationId, requestId, 'BACS');
      } catch (err) {
        setError(err instanceof Error ? err.message : ADDITIONAL_PAYMENT_ERRORS.PAYMENT_INITIATION_FAILED);
        throw err;
      }
      navigate(`${location.pathname.replace(/\/payment-method.*$/, '')}/bank-transfer`, {
        state: { attemptId: attempt.attempt_id },
      });
    });
  }, [act, applicationId, requestId, navigate, location.pathname]);

  const handleConfirmBankTransfer = useCallback(
    async (attemptId: string, transactionNumber?: string) => {
      await act(async () => {
        try {
          const updated = await confirmAdditionalBankTransfer(
            applicationId,
            requestId,
            attemptId,
            transactionNumber
          );
          setRequest(updated);
          navigate(`${location.pathname.replace(/\/proof.*$/, '')}/processing`);
        } catch (err) {
          setError(err instanceof Error ? err.message : ADDITIONAL_PAYMENT_ERRORS.CONFIRM_FAILED);
          throw err;
        }
      });
    },
    [act, applicationId, requestId, navigate, location.pathname]
  );

  return {
    applicationId,
    requestId,
    step,
    request,
    loading,
    generating,
    busy,
    error,
    setError,
    fieldErrors,
    setFieldErrors,
    errorSummaryRef,
    pending,
    actionable,
    completed,
    failed,
    groupedActions,
    liveAttempt,
    act,
    handleGenerateInvoice,
    handlePayByCard,
    handleSelectBankTransfer,
    handleConfirmBankTransfer,
    reloadRequest: loadRequest,
  };
}
