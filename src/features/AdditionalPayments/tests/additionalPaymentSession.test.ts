import { beforeEach, describe, expect, it } from 'vitest';
import {
  findApplicationIdForRequest,
  forgetCardAttempt,
  rememberCardAttempt,
} from '../utils/additionalPaymentSession';

describe('additional payment card attempt session', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('finds the application for a request after a card payment was started', () => {
    rememberCardAttempt('app-9', 'req-9', 'att-9');
    expect(findApplicationIdForRequest('req-9')).toBe('app-9');
  });

  it('keeps requests apart and does not match an unknown request', () => {
    rememberCardAttempt('app-1', 'req-1', 'att-1');
    rememberCardAttempt('app-2', 'req-2', 'att-2');
    expect(findApplicationIdForRequest('req-2')).toBe('app-2');
    expect(findApplicationIdForRequest('req-unknown')).toBeNull();
  });

  it('forgets the saved card payment once it has been checked', () => {
    rememberCardAttempt('app-1', 'req-1', 'att-1');
    forgetCardAttempt('app-1', 'req-1');
    expect(findApplicationIdForRequest('req-1')).toBeNull();
  });
});
