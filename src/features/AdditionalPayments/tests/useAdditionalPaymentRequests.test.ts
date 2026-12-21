import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdditionalPaymentRequest } from '../services/additionalPaymentsService';
import { AdditionalPaymentError } from '../services/additionalPaymentsService';
import { ADDITIONAL_PAYMENT_PAGE_IDS } from '../constants/additionalPayments';
import { useAdditionalPaymentRequests, useAdditionalPaymentSummaryCards } from '../hooks/useAdditionalPaymentRequests';

const listAdditionalPayments = vi.fn();
const featureDisabled = vi.fn(() => false);

vi.mock('../../../utils/disabledFormTypes', () => ({
  isAdditionalPaymentsFeatureDisabled: () => featureDisabled(),
}));

vi.mock('../services/additionalPaymentsService', async () => {
  const actual = await vi.importActual<typeof import('../services/additionalPaymentsService')>(
    '../services/additionalPaymentsService'
  );
  return { ...actual, listAdditionalPayments: (...args: unknown[]) => listAdditionalPayments(...args) };
});

const request = (requestId: string, status: AdditionalPaymentRequest['status']): AdditionalPaymentRequest => ({
  request_id: requestId,
  application_id: 'application-1',
  description: 'Hearing costs',
  amount_pence: 125000,
  items: [{ description: 'Hearing costs', amount_pence: 125000 }],
  status,
  requested_at: '2026-09-08T09:00:00.000Z',
  updated_at: '2026-09-08T09:00:00.000Z',
});

describe('useAdditionalPaymentRequests', () => {
  beforeEach(() => {
    listAdditionalPayments.mockReset();
  });

  it('fetches once and splits not paid from processing and paid requests', async () => {
    listAdditionalPayments.mockResolvedValue([
      request('not-paid', 'NOT_PAID'),
      request('processing', 'PROCESSING_ADDITIONAL_PAYMENT'),
      request('paid', 'PAID'),
    ]);

    const { result } = renderHook(() => useAdditionalPaymentRequests('application-1', true));

    await waitFor(() => expect(result.current.outstanding).toHaveLength(1));
    expect(result.current.outstanding.map((r) => r.request_id)).toEqual(['not-paid']);
    expect(result.current.settled.map((r) => r.request_id)).toEqual(['processing', 'paid']);
    expect(listAdditionalPayments).toHaveBeenCalledTimes(1);
    expect(listAdditionalPayments).toHaveBeenCalledWith('application-1', ADDITIONAL_PAYMENT_PAGE_IDS.APPLICATION_SUMMARY);
  });

  it('keeps a withdrawn request with the settled requests so its card is still shown', async () => {
    listAdditionalPayments.mockResolvedValue([request('not-paid', 'NOT_PAID'), request('withdrawn', 'WITHDRAWN')]);

    const { result } = renderHook(() => useAdditionalPaymentRequests('application-1', true));

    await waitFor(() => expect(result.current.settled).toHaveLength(1));
    expect(result.current.outstanding.map((r) => r.request_id)).toEqual(['not-paid']);
    expect(result.current.settled.map((r) => r.request_id)).toEqual(['withdrawn']);
  });

  it('treats a 404 as no requests', async () => {
    listAdditionalPayments.mockRejectedValue(new AdditionalPaymentError('Not found', 404));

    const { result } = renderHook(() => useAdditionalPaymentRequests('application-1', true));

    await waitFor(() => expect(listAdditionalPayments).toHaveBeenCalled());
    expect(result.current).toEqual({ outstanding: [], settled: [] });
  });

  it('does not fetch when the feature is disabled', () => {
    const { result } = renderHook(() => useAdditionalPaymentRequests('application-1', false));

    expect(listAdditionalPayments).not.toHaveBeenCalled();
    expect(result.current).toEqual({ outstanding: [], settled: [] });
  });
});

describe('useAdditionalPaymentSummaryCards', () => {
  beforeEach(() => {
    listAdditionalPayments.mockReset();
    featureDisabled.mockReturnValue(false);
  });

  it('gives both card positions the same application, payment path and their own requests from one fetch', async () => {
    listAdditionalPayments.mockResolvedValue([request('not-paid', 'NOT_PAID'), request('paid', 'PAID')]);

    const { result } = renderHook(() => useAdditionalPaymentSummaryCards('application-1', '/nwl'));

    await waitFor(() => expect(result.current.settled.requests).toHaveLength(1));
    expect(result.current.outstanding).toEqual({
      applicationId: 'application-1',
      basePath: '/nwl/application-1/additional-payments',
      requests: [expect.objectContaining({ request_id: 'not-paid' })],
    });
    expect(result.current.settled.basePath).toBe('/nwl/application-1/additional-payments');
    expect(listAdditionalPayments).toHaveBeenCalledTimes(1);
  });

  it('renders no cards and makes no call when the feature flag is off', () => {
    featureDisabled.mockReturnValue(true);

    const { result } = renderHook(() => useAdditionalPaymentSummaryCards('application-1', '/s37'));

    expect(listAdditionalPayments).not.toHaveBeenCalled();
    expect(result.current.outstanding.requests).toEqual([]);
    expect(result.current.settled.requests).toEqual([]);
  });

  it('makes no call until the application id is known', () => {
    const { result } = renderHook(() => useAdditionalPaymentSummaryCards(undefined, '/s37'));

    expect(listAdditionalPayments).not.toHaveBeenCalled();
    expect(result.current.outstanding.requests).toEqual([]);
  });
});
