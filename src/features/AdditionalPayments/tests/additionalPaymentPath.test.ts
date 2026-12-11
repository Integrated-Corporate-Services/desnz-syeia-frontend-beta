import { describe, expect, it } from 'vitest';
import { requestStepPath, splitRequestPath } from '../utils/additionalPaymentPath';

const base = '/nwl/app-1/additional-payments/req-1';

describe('additional payment request paths', () => {
  it.each(['', '/payment-method', '/proof', '/bank-transfer', '/result'])(
    'builds the bank transfer page from the request base path when the current step is "%s"',
    (step) => {
      expect(requestStepPath(`${base}${step}`, 'req-1', '/bank-transfer')).toBe(`${base}/bank-transfer`);
    }
  );

  it('builds the processing page from the proof page', () => {
    expect(requestStepPath(`${base}/proof`, 'req-1', '/processing')).toBe(`${base}/processing`);
  });

  it('splits the request base path from the current step', () => {
    expect(splitRequestPath(`${base}/proof`, 'req-1')).toEqual({ base, suffix: '/proof' });
  });

  it('matches the request id only as a whole path segment', () => {
    expect(splitRequestPath('/nwl/abc123/additional-payments/abc/proof', 'abc')).toEqual({
      base: '/nwl/abc123/additional-payments/abc',
      suffix: '/proof',
    });
  });

  it('matches the request id regardless of letter case', () => {
    expect(requestStepPath(`${base.toUpperCase()}/PROOF`, 'req-1', '/processing')).toBe(`${base.toUpperCase()}/processing`);
  });

  it('keeps the path as it is when the request id is not in it', () => {
    expect(splitRequestPath('/nwl/app-1/application-summary/', 'req-1')).toEqual({
      base: '/nwl/app-1/application-summary',
      suffix: '',
    });
  });
});
