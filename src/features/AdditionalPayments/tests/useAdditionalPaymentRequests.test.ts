import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdditionalPaymentRequest } from '../services/additionalPaymentsService';
import { AdditionalPaymentError } from '../services/additionalPaymentsService';
import { useAdditionalPaymentRequests } from '../hooks/useAdditionalPaymentRequests';

const listAdditionalPayments = vi.fn();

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
      request('processing', 'PROCESSING'),
      request('paid', 'PAID'),
    ]);

    const { result } = renderHook(() => useAdditionalPaymentRequests('application-1', true));

    await waitFor(() => expect(result.current.outstanding).toHaveLength(1));
    expect(result.current.outstanding.map((r) => r.request_id)).toEqual(['not-paid']);
    expect(result.current.settled.map((r) => r.request_id)).toEqual(['processing', 'paid']);
    expect(listAdditionalPayments).toHaveBeenCalledTimes(1);
    expect(listAdditionalPayments).toHaveBeenCalledWith('application-1');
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
