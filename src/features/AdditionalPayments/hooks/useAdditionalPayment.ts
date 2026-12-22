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
  trustedCardUrl,
  validAdditionalAmount,
} from '../services/additionalPaymentsService';
import { ADDITIONAL_PAYMENT_ERRORS } from '../constants/additionalPayments';
import { useCardPaymentReconciliation } from './useCardPaymentReconciliation';
import { requestStepPath, splitRequestPath } from '../utils/additionalPaymentPath';
import {
  additionalPaymentPageId,
  AdditionalPaymentStep,
  getAdditionalPaymentView,
  getOpenBankTransferAttempt,
  isAdditionalPaymentPending,
  isOpenAttempt,
} from '../utils/additionalPaymentView';

const logger = createLogger('useAdditionalPayment');

const STEP_SUFFIXES: AdditionalPaymentStep[] = [
  '/invoice',
  '/payment-method',
  '/bank-transfer',
  '/proof',
  '/result',
  '/processing',
];

const TERMINAL_REQUEST_STATUSES = ['PAID', 'PROCESSING_ADDITIONAL_PAYMENT'];

interface ActOptions {
  allowOpenBankTransfer?: boolean;
}

export interface AdditionalPaymentFieldError {
  fieldId: string;
  message: string;
}

function deriveStep(pathname: string, requestId: string): AdditionalPaymentStep {
  const { suffix } = splitRequestPath(pathname, requestId);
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
  const [fieldErrors, setFieldErrors] = useState<AdditionalPaymentFieldError[]>([]);

  const errorSummaryRef = useRef<HTMLDivElement | null>(null);

  const step = useMemo(() => deriveStep(location.pathname, requestId), [location.pathname, requestId]);
  const pageIdRef = useRef(additionalPaymentPageId('loading', step, false));

  const routeKey = `${applicationId}:${requestId}`;
  const routeKeyRef = useRef(routeKey);
  routeKeyRef.current = routeKey;

  const loadRequest = useCallback(async (): Promise<AdditionalPaymentRequest | null> => {
    if (!applicationId || !requestId) {
      return null;
    }
    const loadedFor = `${applicationId}:${requestId}`;
    const isCurrentRoute = () => routeKeyRef.current === loadedFor;
    try {
      const latest = await getAdditionalPayment(applicationId, requestId, pageIdRef.current);
      if (!isCurrentRoute()) {
        return null;
      }
      setRequest(latest);
      return latest;
    } catch (err) {
      if (!isCurrentRoute()) {
        return null;
      }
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
    setRequest(null);
    setLoading(true);
    setError('');
    loadRequest().finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [loadRequest]);

  const showCardCheckDelayed = useCallback(() => setError(ADDITIONAL_PAYMENT_ERRORS.CARD_CHECK_DELAYED), []);

  useCardPaymentReconciliation({
    applicationId,
    requestId,
    step,
    request,
    onSettled: loadRequest,
    onUnresolved: showCardCheckDelayed,
  });

  useEffect(() => {
    if ((error || fieldErrors.length > 0) && errorSummaryRef.current) {
      errorSummaryRef.current.focus();
    }
  }, [error, fieldErrors]);

  const liveAttempt = request?.latest_attempt ?? null;
  const liveAttemptOutcome = liveAttempt?.status;
  const openBankTransferAttempt = getOpenBankTransferAttempt(request);

  const pending = isAdditionalPaymentPending({ request, step });

  pageIdRef.current = additionalPaymentPageId(
    getAdditionalPaymentView({ loading, request, pending, generating, step }),
    step,
    Boolean(request?.invoice_number)
  );

  const actionable =
    request?.status === 'NOT_PAID' && !pending && validAdditionalAmount(request?.amount_pence ?? null);

  const completed = request?.status === 'PAID' || request?.status === 'PROCESSING_ADDITIONAL_PAYMENT';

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
    async (
      action: (latest: AdditionalPaymentRequest) => Promise<void>,
      options: ActOptions = {}
    ): Promise<void> => {
      setError('');
      setFieldErrors([]);
      setBusy(true);
      try {
        const latest = await loadRequest();
        if (!latest) {
          return;
        }
        if (latest.status === 'WITHDRAWN') {
          return;
        }
        if (TERMINAL_REQUEST_STATUSES.includes(latest.status)) {
          setError(ADDITIONAL_PAYMENT_ERRORS.ALREADY_SETTLED);
          return;
        }
        if (isOpenAttempt(latest.latest_attempt)) {
          if (!getOpenBankTransferAttempt(latest)) {
            setError(ADDITIONAL_PAYMENT_ERRORS.ATTEMPT_IN_PROGRESS);
            return;
          }
          if (!options.allowOpenBankTransfer) {
            setError(ADDITIONAL_PAYMENT_ERRORS.BANK_TRANSFER_IN_PROGRESS);
            return;
          }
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
        const updated = await generateAdditionalInvoice(
          applicationId,
          requestId,
          pageIdRef.current
        );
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
        attempt = await createAdditionalPaymentAttempt(
          applicationId,
          requestId,
          'CARD',
          pageIdRef.current
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : ADDITIONAL_PAYMENT_ERRORS.PAYMENT_INITIATION_FAILED);
        throw err;
      }
      const safeUrl = trustedCardUrl(attempt.next_url);
      if (!safeUrl) {
        setError(ADDITIONAL_PAYMENT_ERRORS.PAYMENT_INITIATION_FAILED);
        return;
      }
      window.location.assign(safeUrl);
    });
  }, [act, applicationId, requestId]);

  const handleSelectBankTransfer = useCallback(async () => {
    await act(
      async (latest) => {
        if (!getOpenBankTransferAttempt(latest)) {
          try {
            await createAdditionalPaymentAttempt(
              applicationId,
              requestId,
              'BACS',
              pageIdRef.current
            );
          } catch (err) {
            setError(err instanceof Error ? err.message : ADDITIONAL_PAYMENT_ERRORS.PAYMENT_INITIATION_FAILED);
            throw err;
          }
          await loadRequest();
        }
        navigate(requestStepPath(location.pathname, requestId, '/bank-transfer'));
      },
      { allowOpenBankTransfer: true }
    );
  }, [act, applicationId, requestId, loadRequest, navigate, location.pathname]);

  const handleConfirmBankTransfer = useCallback(
    async (attemptId: string, transactionNumber?: string) => {
      await act(
        async () => {
          try {
            await confirmAdditionalBankTransfer(
              applicationId,
              requestId,
              attemptId,
              transactionNumber,
              pageIdRef.current
            );
          } catch (err) {
            setError(err instanceof Error ? err.message : ADDITIONAL_PAYMENT_ERRORS.CONFIRM_FAILED);
            throw err;
          }
          await loadRequest();
          navigate(requestStepPath(location.pathname, requestId, '/processing'));
        },
        { allowOpenBankTransfer: true }
      );
    },
    [act, applicationId, requestId, loadRequest, navigate, location.pathname]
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
    openBankTransferAttempt,
    act,
    handleGenerateInvoice,
    handlePayByCard,
    handleSelectBankTransfer,
    handleConfirmBankTransfer,
    reloadRequest: loadRequest,
  };
}
