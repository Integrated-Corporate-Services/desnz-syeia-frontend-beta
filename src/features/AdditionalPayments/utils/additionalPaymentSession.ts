const KEY_PREFIX = 'additional-payment:';

const sessionKey = (applicationId: string, requestId: string): string => `${KEY_PREFIX}${applicationId}:${requestId}`;

export function rememberCardAttempt(applicationId: string, requestId: string, attemptId: string): void {
  sessionStorage.setItem(sessionKey(applicationId, requestId), JSON.stringify({ applicationId, requestId, attemptId }));
}

export function forgetCardAttempt(applicationId: string, requestId: string): void {
  sessionStorage.removeItem(sessionKey(applicationId, requestId));
}

export function findApplicationIdForRequest(requestId: string): string | null {
  const key = Object.keys(sessionStorage).find((k) => k.startsWith(KEY_PREFIX) && k.endsWith(`:${requestId}`));
  return key ? key.slice(KEY_PREFIX.length).split(':')[0] : null;
}
