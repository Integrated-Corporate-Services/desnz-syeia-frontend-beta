import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdditionalPaymentAttempt, AdditionalPaymentRequest } from '../services/additionalPaymentsService';
import { AdditionalPaymentError } from '../services/additionalPaymentsService';
import {
  ADDITIONAL_PAYMENT_PAGE_IDS,
  CARD_RECONCILE_MAX_TRIES,
  CARD_RECONCILE_RETRY_MS,
} from '../constants/additionalPayments';
import type { AdditionalPaymentStep } from '../utils/additionalPaymentView';
import { useCardPaymentReconciliation } from '../hooks/useCardPaymentReconciliation';

const reconcile = vi.fn();

vi.mock('../services/additionalPaymentsService', async () => {
  const actual = await vi.importActual<typeof import('../services/additionalPaymentsService')>(
    '../services/additionalPaymentsService'
  );
  return { ...actual, reconcileAdditionalPaymentAttempt: (...args: unknown[]) => reconcile(...args) };
});

const attempt = (
  status: AdditionalPaymentAttempt['status'],
  overrides: Partial<AdditionalPaymentAttempt> = {}
): AdditionalPaymentAttempt => ({
  attempt_id: 'att-open',
  request_id: 'req-1',
  method: 'CARD',
  status,
  provider_payment_id: 'pay-1',
  created_at: '2026-12-11T10:00:00.000Z',
  updated_at: '2026-12-11T10:00:00.000Z',
  ...overrides,
});

const request = (latest: AdditionalPaymentAttempt | null, requestId = 'req-1'): AdditionalPaymentRequest => ({
  request_id: requestId,
  application_id: 'app-1',
  description: 'Hearing costs',
  amount_pence: 125000,
  items: [],
  status: 'NOT_PAID',
  requested_at: '2026-12-11T09:00:00.000Z',
  updated_at: '2026-12-11T09:00:00.000Z',
  latest_attempt: latest,
});

const flush = async (ms = 0): Promise<void> => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

const allTries = CARD_RECONCILE_RETRY_MS * CARD_RECONCILE_MAX_TRIES;

interface Props {
  step: AdditionalPaymentStep;
  req: AdditionalPaymentRequest | null;
  requestId?: string;
}

const render = (initial: Props) => {
  const onSettled = vi.fn().mockResolvedValue(null);
  const onUnresolved = vi.fn();
  const hook = renderHook(
    ({ step, req, requestId = 'req-1' }: Props) =>
      useCardPaymentReconciliation({ applicationId: 'app-1', requestId, step, request: req, onSettled, onUnresolved }),
    { initialProps: initial }
  );
  return { ...hook, onSettled, onUnresolved };
};

describe('useCardPaymentReconciliation', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
    localStorage.clear();
    reconcile.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('checks the open card attempt held on the server, even when the browser saved nothing', async () => {
    reconcile.mockResolvedValue(attempt('SUCCEEDED'));
    const { onSettled, onUnresolved } = render({ step: '/result', req: request(attempt('ACTIVE')) });
    await flush();
    expect(reconcile).toHaveBeenCalledTimes(1);
    expect(reconcile).toHaveBeenCalledWith('app-1', 'req-1', 'att-open', ADDITIONAL_PAYMENT_PAGE_IDS.CARD_PAYMENT_RESULT);
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(onUnresolved).not.toHaveBeenCalled();
  });

  it('does not store anything in the browser', async () => {
    reconcile.mockResolvedValue(attempt('SUCCEEDED'));
    render({ step: '/result', req: request(attempt('ACTIVE')) });
    await flush();
    expect(sessionStorage.length).toBe(0);
    expect(localStorage.length).toBe(0);
  });

  it('waits while the previous request is still loaded after moving to another request', async () => {
    reconcile.mockResolvedValue(attempt('SUCCEEDED'));
    const { rerender } = render({ step: '/result', req: request(attempt('ACTIVE')), requestId: 'req-2' });
    await flush();
    expect(reconcile).not.toHaveBeenCalled();
    rerender({ step: '/result', req: request(attempt('ACTIVE', { attempt_id: 'att-2' }), 'req-2'), requestId: 'req-2' });
    await flush();
    expect(reconcile).toHaveBeenCalledTimes(1);
    expect(reconcile).toHaveBeenCalledWith('app-1', 'req-2', 'att-2', ADDITIONAL_PAYMENT_PAGE_IDS.CARD_PAYMENT_RESULT);
  });

  it('checks a new card attempt on the same request', async () => {
    reconcile.mockResolvedValueOnce(attempt('FAILED')).mockResolvedValueOnce(attempt('SUCCEEDED', { attempt_id: 'att-retry' }));
    const { rerender } = render({ step: '/result', req: request(attempt('ACTIVE')) });
    await flush();
    rerender({ step: '/result', req: request(attempt('ACTIVE', { attempt_id: 'att-retry' })) });
    await flush();
    expect(reconcile).toHaveBeenCalledTimes(2);
    expect(reconcile).toHaveBeenLastCalledWith('app-1', 'req-1', 'att-retry', ADDITIONAL_PAYMENT_PAGE_IDS.CARD_PAYMENT_RESULT);
  });

  it('does not reconcile a request that belongs to another application', async () => {
    render({ step: '/result', req: { ...request(attempt('ACTIVE')), application_id: 'app-other' } });
    await flush();
    expect(reconcile).not.toHaveBeenCalled();
  });

  it('matches the route ids regardless of letter case', async () => {
    reconcile.mockResolvedValue(attempt('SUCCEEDED'));
    render({ step: '/result', req: { ...request(attempt('ACTIVE')), request_id: 'REQ-1', application_id: 'APP-1' } });
    await flush();
    expect(reconcile).toHaveBeenCalledTimes(1);
  });

  it('retries while GOV.UK Pay has not settled, then tells the applicant to check again later', async () => {
    reconcile.mockResolvedValue(attempt('ACTIVE'));
    const { onSettled, onUnresolved } = render({ step: '/result', req: request(attempt('ACTIVE')) });
    await flush(allTries);
    expect(reconcile).toHaveBeenCalledTimes(CARD_RECONCILE_MAX_TRIES);
    expect(onUnresolved).toHaveBeenCalledTimes(1);
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('retries after a network or server error and stops once the attempt is settled', async () => {
    reconcile.mockRejectedValueOnce(new AdditionalPaymentError('Unavailable', 503)).mockResolvedValueOnce(attempt('FAILED'));
    const { onUnresolved } = render({ step: '/result', req: request(attempt('ACTIVE')) });
    await flush(allTries);
    expect(reconcile).toHaveBeenCalledTimes(2);
    expect(onUnresolved).not.toHaveBeenCalled();
  });

  it('does not retry an error that cannot succeed later', async () => {
    reconcile.mockRejectedValue(new AdditionalPaymentError('Payment verification failed.', 409));
    const { onUnresolved, onSettled } = render({ step: '/result', req: request(attempt('ACTIVE')) });
    await flush(allTries);
    expect(reconcile).toHaveBeenCalledTimes(1);
    expect(onUnresolved).toHaveBeenCalledTimes(1);
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a settled attempt', attempt('FAILED')],
    ['a card attempt GOV.UK Pay never created', attempt('INITIATING', { provider_payment_id: null })],
    ['a bank transfer attempt', attempt('ACTIVE', { method: 'BACS' })],
    ['no attempt', null],
  ])('does nothing for %s', async (_label, latest) => {
    render({ step: '/result', req: request(latest) });
    await flush();
    expect(reconcile).not.toHaveBeenCalled();
  });

  it('does nothing away from the card result page or before the request has loaded', async () => {
    render({ step: '/payment-method', req: request(attempt('ACTIVE')) });
    render({ step: '/result', req: null });
    await flush();
    expect(reconcile).not.toHaveBeenCalled();
  });

  it('checks once per request and starts again for a different request', async () => {
    reconcile.mockResolvedValue(attempt('SUCCEEDED'));
    const { rerender } = render({ step: '/result', req: request(attempt('ACTIVE')) });
    await flush();
    rerender({ step: '/result', req: request(attempt('ACTIVE')) });
    await flush();
    expect(reconcile).toHaveBeenCalledTimes(1);
    rerender({ step: '/result', req: request(attempt('ACTIVE', { attempt_id: 'att-2' }), 'req-2'), requestId: 'req-2' });
    await flush();
    expect(reconcile).toHaveBeenCalledTimes(2);
    expect(reconcile).toHaveBeenLastCalledWith('app-1', 'req-2', 'att-2', ADDITIONAL_PAYMENT_PAGE_IDS.CARD_PAYMENT_RESULT);
  });

  it('does not reload a request the page has moved away from', async () => {
    reconcile.mockResolvedValueOnce(attempt('ACTIVE')).mockResolvedValue(attempt('SUCCEEDED'));
    const { rerender, onSettled } = render({ step: '/result', req: request(attempt('ACTIVE')) });
    await flush();
    rerender({ step: '/result', req: request(attempt('ACTIVE', { attempt_id: 'att-2' }), 'req-2'), requestId: 'req-2' });
    await flush(allTries);
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('does not check a card attempt on a withdrawn request', async () => {
    const { onSettled, onUnresolved } = render({
      step: '/result',
      req: { ...request(attempt('ACTIVE')), status: 'WITHDRAWN' },
    });
    await flush(allTries);
    expect(reconcile).not.toHaveBeenCalled();
    expect(onSettled).not.toHaveBeenCalled();
    expect(onUnresolved).not.toHaveBeenCalled();
  });

  it('stops a check in progress and shows no delayed-payment message once the request is withdrawn', async () => {
    reconcile.mockResolvedValue(attempt('ACTIVE'));
    const { rerender, onSettled, onUnresolved } = render({ step: '/result', req: request(attempt('ACTIVE')) });
    await flush();
    rerender({ step: '/result', req: { ...request(attempt('ACTIVE')), status: 'WITHDRAWN' } });
    await flush(allTries);
    expect(reconcile).toHaveBeenCalledTimes(1);
    expect(onUnresolved).not.toHaveBeenCalled();
    expect(onSettled).not.toHaveBeenCalled();
  });

  it('stops checking when the page is closed', async () => {
    reconcile.mockResolvedValue(attempt('ACTIVE'));
    const { unmount, onSettled, onUnresolved } = render({ step: '/result', req: request(attempt('ACTIVE')) });
    await flush();
    unmount();
    await flush(allTries);
    expect(reconcile).toHaveBeenCalledTimes(1);
    expect(onSettled).not.toHaveBeenCalled();
    expect(onUnresolved).not.toHaveBeenCalled();
  });
});
