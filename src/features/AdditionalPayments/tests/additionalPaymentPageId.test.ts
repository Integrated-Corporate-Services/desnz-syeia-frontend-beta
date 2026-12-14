import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ADDITIONAL_PAYMENT_PAGE_IDS } from '../constants/additionalPayments';
import { additionalPaymentPageId } from '../utils/additionalPaymentView';
import {
  additionalInvoiceDownloadUrl,
  confirmAdditionalBankTransfer,
  createAdditionalPaymentAttempt,
  getAdditionalPayment,
  listAdditionalPayments,
} from '../services/additionalPaymentsService';

describe('additionalPaymentPageId', () => {
  it.each([
    ['invoice', '', false, ADDITIONAL_PAYMENT_PAGE_IDS.PAYMENT_REQUIRED],
    ['invoice', '', true, ADDITIONAL_PAYMENT_PAGE_IDS.YOUR_INVOICE],
    ['/invoice', '/invoice', true, ADDITIONAL_PAYMENT_PAGE_IDS.YOUR_INVOICE],
    ['generating', '', false, ADDITIONAL_PAYMENT_PAGE_IDS.PAYMENT_REQUIRED],
    ['/payment-method', '/payment-method', true, ADDITIONAL_PAYMENT_PAGE_IDS.CHOOSE_PAYMENT_METHOD],
    ['/payment-method', '/proof', true, ADDITIONAL_PAYMENT_PAGE_IDS.CHOOSE_PAYMENT_METHOD],
    ['/bank-transfer', '', true, ADDITIONAL_PAYMENT_PAGE_IDS.PAY_BY_BANK_TRANSFER],
    ['/proof', '/proof', true, ADDITIONAL_PAYMENT_PAGE_IDS.PROVIDE_PROOF_OF_PAYMENT],
    ['/result', '/result', true, ADDITIONAL_PAYMENT_PAGE_IDS.CARD_PAYMENT_RESULT],
    ['receipt', '', true, ADDITIONAL_PAYMENT_PAGE_IDS.PAYMENT_CONFIRMATION],
    ['receipt', '/processing', true, ADDITIONAL_PAYMENT_PAGE_IDS.PAYMENT_CONFIRMATION],
    ['loading', '/proof', false, ADDITIONAL_PAYMENT_PAGE_IDS.PROVIDE_PROOF_OF_PAYMENT],
  ] as const)('maps view "%s" on step "%s" (invoice generated: %s) to %s', (view, step, hasInvoice, pageId) => {
    expect(additionalPaymentPageId(view, step, hasInvoice)).toBe(pageId);
  });
});

describe('additional payment API calls carry the journey page for the audit trail', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ requests: [] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const sentHeaders = (): Record<string, string> => (fetchMock.mock.calls[0][1] as RequestInit).headers as Record<string, string>;

  it('sends the application summary page when listing requests', async () => {
    await listAdditionalPayments('app-1', ADDITIONAL_PAYMENT_PAGE_IDS.APPLICATION_SUMMARY);
    expect(sentHeaders()['X-Page-Id']).toBe(ADDITIONAL_PAYMENT_PAGE_IDS.APPLICATION_SUMMARY);
  });

  it('sends the page the request was loaded from', async () => {
    await getAdditionalPayment('app-1', 'req-1', ADDITIONAL_PAYMENT_PAGE_IDS.YOUR_INVOICE).catch(() => undefined);
    expect(sentHeaders()['X-Page-Id']).toBe(ADDITIONAL_PAYMENT_PAGE_IDS.YOUR_INVOICE);
  });

  it('sends the payment method page when a payment is started', async () => {
    await createAdditionalPaymentAttempt('app-1', 'req-1', 'BACS', ADDITIONAL_PAYMENT_PAGE_IDS.CHOOSE_PAYMENT_METHOD).catch(
      () => undefined
    );
    expect(sentHeaders()['X-Page-Id']).toBe(ADDITIONAL_PAYMENT_PAGE_IDS.CHOOSE_PAYMENT_METHOD);
  });

  it('sends the proof of payment page when a bank transfer is confirmed', async () => {
    await confirmAdditionalBankTransfer(
      'app-1',
      'req-1',
      'att-1',
      undefined,
      ADDITIONAL_PAYMENT_PAGE_IDS.PROVIDE_PROOF_OF_PAYMENT
    ).catch(() => undefined);
    expect(sentHeaders()['X-Page-Id']).toBe(ADDITIONAL_PAYMENT_PAGE_IDS.PROVIDE_PROOF_OF_PAYMENT);
  });

  it('sends no page header when no page is given', async () => {
    await listAdditionalPayments('app-1');
    expect(sentHeaders()).not.toHaveProperty('X-Page-Id');
  });
});

describe('additionalInvoiceDownloadUrl', () => {
  it('links to the journey invoice download with the page the link was clicked on', () => {
    const url = additionalInvoiceDownloadUrl('app-1', 'req-1', ADDITIONAL_PAYMENT_PAGE_IDS.YOUR_INVOICE);
    expect(url).toContain('/api/applications/app-1/additional-payments/req-1/invoice/download');
    expect(url).toContain('pageId=additional-payment.your-invoice');
  });
});
