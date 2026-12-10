import { describe, expect, it } from 'vitest';
import type {
  AdditionalPaymentAttempt,
  AdditionalPaymentRequest,
} from '../services/additionalPaymentsService';
import { latestAttempt } from '../services/additionalPaymentsService';
import {
  getAdditionalPaymentView,
  getOpenBankTransferAttempt,
  isAdditionalPaymentPending,
} from '../utils/additionalPaymentView';

const attempt = (overrides: Partial<AdditionalPaymentAttempt>): AdditionalPaymentAttempt => ({
  attempt_id: 'attempt-1',
  request_id: 'request-1',
  method: 'BACS',
  status: 'ACTIVE',
  created_at: '2026-12-10T10:00:00.000Z',
  updated_at: '2026-12-10T10:00:00.000Z',
  ...overrides,
});

const request = (overrides: Partial<AdditionalPaymentRequest> = {}): AdditionalPaymentRequest => ({
  request_id: 'request-1',
  application_id: 'application-1',
  description: 'Additional assessment fee',
  amount_pence: 15000,
  items: [{ description: 'Additional assessment fee', amount_pence: 15000 }],
  status: 'NOT_PAID',
  invoice_number: 'INV02/S3700047',
  requested_at: '2026-12-10T09:00:00.000Z',
  updated_at: '2026-12-10T09:00:00.000Z',
  latest_attempt: null,
  ...overrides,
});

const view = (req: AdditionalPaymentRequest, step: Parameters<typeof getAdditionalPaymentView>[0]['step']) =>
  getAdditionalPaymentView({
    loading: false,
    request: req,
    pending: isAdditionalPaymentPending({ request: req, step, reconcileAttempted: false }),
    generating: false,
    step,
  });

describe('additional payment attempt routing', () => {
  it('does not treat an open bank transfer attempt as a pending card check', () => {
    const req = request({ latest_attempt: attempt({ method: 'BACS', status: 'ACTIVE' }) });
    expect(isAdditionalPaymentPending({ request: req, step: '/proof', reconcileAttempted: false })).toBe(false);
  });

  it('treats an open card attempt as pending', () => {
    const req = request({ latest_attempt: attempt({ method: 'CARD', status: 'ACTIVE' }) });
    expect(isAdditionalPaymentPending({ request: req, step: '/payment-method', reconcileAttempted: false })).toBe(
      true
    );
  });

  it('does not treat a failed card attempt as pending', () => {
    const req = request({ latest_attempt: attempt({ method: 'CARD', status: 'FAILED' }) });
    expect(isAdditionalPaymentPending({ request: req, step: '/payment-method', reconcileAttempted: false })).toBe(
      false
    );
  });

  it('keeps the user on the proof page after a reload with an open bank transfer attempt', () => {
    const req = request({ latest_attempt: attempt({ method: 'BACS', status: 'ACTIVE' }) });
    expect(view(req, '/proof')).toBe('/proof');
    expect(view(req, '/bank-transfer')).toBe('/bank-transfer');
  });

  it('routes an open bank transfer attempt to the bank transfer page from the start or payment method steps', () => {
    const req = request({ latest_attempt: attempt({ method: 'BACS', status: 'INITIATING' }) });
    expect(view(req, '')).toBe('/bank-transfer');
    expect(view(req, '/payment-method')).toBe('/bank-transfer');
    expect(view(req, '/invoice')).toBe('/invoice');
  });

  it('routes an open card attempt to the payment method page', () => {
    const req = request({ latest_attempt: attempt({ method: 'CARD', status: 'UNKNOWN' }) });
    expect(view(req, '/proof')).toBe('/payment-method');
  });

  it('sends the user to choose a payment method when no bank transfer attempt is open', () => {
    expect(view(request(), '/bank-transfer')).toBe('/payment-method');
    expect(view(request(), '/proof')).toBe('/payment-method');
    const failedCard = request({ latest_attempt: attempt({ method: 'CARD', status: 'FAILED' }) });
    expect(view(failedCard, '/proof')).toBe('/payment-method');
  });

  it('exposes the open bank transfer attempt id for the proof page', () => {
    const req = request({ latest_attempt: attempt({ attempt_id: 'bacs-1', method: 'BACS', status: 'ACTIVE' }) });
    expect(getOpenBankTransferAttempt(req)?.attempt_id).toBe('bacs-1');
    expect(getOpenBankTransferAttempt(request({ latest_attempt: attempt({ status: 'SUCCEEDED' }) }))).toBeNull();
  });

  it('shows the receipt once the bank transfer is confirmed', () => {
    const req = request({ status: 'PROCESSING', latest_attempt: attempt({ method: 'BACS', status: 'ACTIVE' }) });
    expect(view(req, '/processing')).toBe('receipt');
  });

  it('picks the most recent attempt regardless of list order', () => {
    const older = attempt({ attempt_id: 'card-1', method: 'CARD', status: 'FAILED', created_at: '2026-12-10T09:00:00.000Z' });
    const newer = attempt({ attempt_id: 'bacs-1', method: 'BACS', status: 'ACTIVE', created_at: '2026-12-10T10:00:00.000Z' });
    expect(latestAttempt([newer, older])?.attempt_id).toBe('bacs-1');
    expect(latestAttempt([older, newer])?.attempt_id).toBe('bacs-1');
    expect(latestAttempt([])).toBeNull();
  });
});
