import { describe, expect, it } from 'vitest';
import type { AdditionalPaymentAttempt, AdditionalPaymentRequest } from '../services/additionalPaymentsService';
import { additionalPaymentCardRows } from '../utils/additionalPaymentDisplay';

const attempt = (overrides: Partial<AdditionalPaymentAttempt>): AdditionalPaymentAttempt => ({
  attempt_id: 'attempt-1',
  request_id: 'request-1',
  method: 'CARD',
  status: 'SUCCEEDED',
  provider_payment_id: 'W7K9P2X4M1NB6Q',
  provider_reference: 'W7K9P2X4M1NB6Q',
  created_at: '2026-12-10T10:00:00.000Z',
  updated_at: '2026-12-10T10:00:00.000Z',
  ...overrides,
});

const request = (overrides: Partial<AdditionalPaymentRequest> = {}): AdditionalPaymentRequest => ({
  request_id: 'request-1',
  application_id: 'application-1',
  description: 'Hearing costs',
  amount_pence: 125000,
  items: [{ description: 'Hearing costs', amount_pence: 125000 }],
  status: 'NOT_PAID',
  invoice_number: null,
  requested_at: '2026-09-08T09:00:00.000Z',
  updated_at: '2026-09-08T09:00:00.000Z',
  latest_attempt: null,
  ...overrides,
});

const labels = (req: AdditionalPaymentRequest) => additionalPaymentCardRows(req).map((row) => row.label);

describe('additionalPaymentCardRows', () => {
  it('shows the not paid rows in the story order with a red Not paid tag', () => {
    const rows = additionalPaymentCardRows(request());
    expect(rows.map((row) => row.label)).toEqual([
      'Total amount',
      'Date requested',
      'Invoice description',
      'Payment status',
    ]);
    expect(rows[0].value).toBe('£1,250.00');
    expect(rows[1].value).toBe('8 September 2026');
    expect(rows[2].value).toBe('Hearing costs');
    expect(rows[3]).toMatchObject({ value: 'Not paid', tagClass: 'govuk-tag govuk-tag--red' });
  });

  it('shows the request details with a grey Request withdrawn tag for a withdrawn request', () => {
    const rows = additionalPaymentCardRows(request({ status: 'WITHDRAWN', invoice_number: 'INV02/S3700047' }));
    expect(rows.map((row) => row.label)).toEqual([
      'Total amount',
      'Date requested',
      'Invoice description',
      'Payment status',
    ]);
    expect(rows[3]).toMatchObject({ value: 'Request withdrawn', tagClass: 'govuk-tag govuk-tag--grey' });
  });

  it('does not show an invoice row before payment even when an invoice exists', () => {
    expect(labels(request({ invoice_number: 'INV02/S3700047' }))).not.toContain('Invoice');
  });

  it('lists every item description when the request has more than one item', () => {
    const rows = additionalPaymentCardRows(
      request({
        items: [
          { description: 'Hearing costs', amount_pence: 100000 },
          { description: 'Venue hire', amount_pence: 25000 },
        ],
      })
    );
    expect(rows[2].lines).toEqual(['Hearing costs', 'Venue hire']);
  });

  it('shows the paid card rows in the story order with the card payment reference', () => {
    const rows = additionalPaymentCardRows(
      request({ status: 'PAID', invoice_number: 'INV02/S3700047', latest_attempt: attempt({}) })
    );
    expect(rows.map((row) => row.label)).toEqual(['Payment reference number', 'Invoice', 'Total amount', 'Payment status']);
    expect(rows[0].value).toBe('W7K9P2X4M1NB6Q');
    expect(rows[1].invoiceNumber).toBe('INV02/S3700047');
    expect(rows[3]).toMatchObject({ value: 'Paid', tagClass: 'govuk-tag govuk-tag--green' });
  });

  it('shows the transaction number for a bank transfer awaiting reconciliation', () => {
    const rows = additionalPaymentCardRows(
      request({
        status: 'PROCESSING_ADDITIONAL_PAYMENT',
        invoice_number: 'INV02/S3700047',
        transaction_number: 'TXN-123',
        latest_attempt: attempt({ method: 'BACS', status: 'ACTIVE' }),
      })
    );
    expect(rows[0]).toMatchObject({ label: 'Transaction number', value: 'TXN-123' });
    expect(rows[3]).toMatchObject({ value: 'Processing additional payment', tagClass: 'govuk-tag govuk-tag--blue' });
  });

  it('shows Not provided when a bank transfer has no transaction number', () => {
    const rows = additionalPaymentCardRows(
      request({ status: 'PROCESSING_ADDITIONAL_PAYMENT', latest_attempt: attempt({ method: 'BACS', status: 'ACTIVE' }) })
    );
    expect(rows[0]).toMatchObject({ label: 'Transaction number', value: 'Not provided' });
  });
});
