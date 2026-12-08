import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ObjectionFieldErrors, ObjectionJourneyMissing, ObjectionRateLimited, publicObjectionService } from './publicObjectionService';
import { fetchCsrfToken } from '../../../../utils/csrf';

let csrfToken = 'token';
vi.mock('../../../../utils/csrf', () => ({
  fetchCsrfToken: vi.fn(),
  getCsrfHeaders: () => ({ 'X-CSRF-Token': csrfToken }),
}));

const respond = (status: number, body: unknown) =>
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify(body), { status }));

describe('publicObjectionService', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    csrfToken = 'token';
  });
  afterEach(() => vi.restoreAllMocks());

  it('sends the answer with the CSRF token and session cookie', async () => {
    const fetchSpy = respond(200, { reference: 'CPO00001' });
    await publicObjectionService.saveFullName('Priya Shah');

    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/cpo\/public-objection\/journey$/);
    expect(init).toMatchObject({ method: 'PATCH', credentials: 'include', body: JSON.stringify({ fullName: 'Priya Shah' }) });
    expect((init?.headers as Record<string, string>)['X-CSRF-Token']).toBe('token');
  });

  it('sends a document as the request body with its name in a header', async () => {
    const fetchSpy = respond(200, { reference: 'CPO00001' });
    const file = new File(['%PDF'], 'ridge lane photos.pdf', { type: 'application/pdf' });
    await publicObjectionService.uploadDocument(file);

    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toContain('/api/cpo/public-objection/journey/documents/upload');
    expect(init?.body).toBe(file);
    expect(init?.headers).toMatchObject({
      'Content-Type': 'application/pdf',
      'X-File-Name': 'ridge%20lane%20photos.pdf',
      'X-CSRF-Token': 'token',
    });
  });

  it('turns a 400 into field errors', async () => {
    respond(400, { errors: [{ field: 'fullName', message: 'Enter your full name' }] });
    const failure = await publicObjectionService.saveFullName('').catch((error) => error);
    expect(failure).toBeInstanceOf(ObjectionFieldErrors);
    expect(failure.errors).toEqual([{ field: 'fullName', message: 'Enter your full name' }]);
  });

  it('turns a 404 into a missing journey', async () => {
    respond(404, { message: 'gone' });
    await expect(publicObjectionService.get()).rejects.toBeInstanceOf(ObjectionJourneyMissing);
  });

  it('reads the journey, the last submit and the last withdrawal from GET /journey', async () => {
    const submitted = { reference: 'CPO00001', objections: [{ objectorName: 'A', objectionReference: 'OBJ-000108' }] };
    const fetchSpy = respond(200, { submitted, withdrawn: null });

    await expect(publicObjectionService.getSubmission()).resolves.toEqual(submitted);
    // Only the result is left once the journey has ended.
    await expect(publicObjectionService.get()).rejects.toBeInstanceOf(ObjectionJourneyMissing);
    await expect(publicObjectionService.getWithdrawn()).rejects.toBeInstanceOf(ObjectionJourneyMissing);
    expect(fetchSpy.mock.calls.every(([url]) => String(url).endsWith('/api/cpo/public-objection/journey'))).toBe(true);
  });

  it('reads the withdrawable objections with the journey and saves the selection as an answer', async () => {
    const withdrawable = { objections: [], selected: ['ob-1'], reason: 'Agreed' };
    const fetchSpy = respond(200, { revision: 'r1', reference: 'CPO00001', withdrawable, submitted: null, withdrawn: null });

    await expect(publicObjectionService.getWithdrawable()).resolves.toEqual(withdrawable);
    await expect(publicObjectionService.selectForWithdrawal(['ob-1'], 'Agreed')).resolves.toEqual(withdrawable);
    expect(fetchSpy.mock.calls[1][1]).toMatchObject({
      method: 'PATCH',
      body: JSON.stringify({ withdrawal: { objectionIds: ['ob-1'], reason: 'Agreed' } }),
    });
  });

  it('sends the security code to a new email, again to the saved email, and checks it', async () => {
    const fetchSpy = respond(200, { revision: 'r1' });
    await publicObjectionService.saveEmail('priya@example.com');
    await publicObjectionService.resendSecurityCode();
    await publicObjectionService.verifySecurityCode('482916');
    expect(String(fetchSpy.mock.calls[0][0])).toMatch(/\/journey\/security-code$/);
    expect(fetchSpy.mock.calls[0][1]?.body).toBe(JSON.stringify({ email: 'priya@example.com' }));
    expect(String(fetchSpy.mock.calls[1][0])).toMatch(/\/journey\/security-code$/);
    expect(fetchSpy.mock.calls[1][1]?.body).toBe(JSON.stringify({}));
    expect(String(fetchSpy.mock.calls[2][0])).toMatch(/\/journey\/security-code\/verify$/);
  });

  it('fetches a new CSRF token after a 403 and tries once more, for answers and files', async () => {
    vi.mocked(fetchCsrfToken).mockImplementation(async () => {
      csrfToken = 'fresh-token';
      return csrfToken;
    });
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('{}', { status: 403 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ reference: 'CPO00001' }), { status: 200 }));

    await expect(publicObjectionService.saveFullName('Priya Shah')).resolves.toEqual({ reference: 'CPO00001' });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect((fetchSpy.mock.calls[1][1]?.headers as Record<string, string>)['X-CSRF-Token']).toBe('fresh-token');

    fetchSpy.mockResolvedValueOnce(new Response('{}', { status: 403 })).mockResolvedValueOnce(new Response('{}', { status: 403 }));
    const file = new File(['%PDF'], 'a.pdf', { type: 'application/pdf' });
    await expect(publicObjectionService.uploadDocument(file)).rejects.toThrow('Sorry, there is a problem with the service. Try again later.');
    // One retry only.
    expect(fetchSpy).toHaveBeenCalledTimes(4);
    expect(fetchSpy.mock.calls[3][1]?.body).toBe(file);
  });

  it('shows the service error when no answer comes back', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(publicObjectionService.getWithdrawable()).rejects.toThrow('Sorry, there is a problem with the service. Try again later.');
    await expect(publicObjectionService.getSubmission()).rejects.toThrow('Sorry, there is a problem with the service. Try again later.');
    await expect(publicObjectionService.saveFullName('Priya Shah')).rejects.toThrow('Sorry, there is a problem with the service. Try again later.');
  });

  it('sends the checked revision with the submit, and the shown objections with the withdrawal', async () => {
    const fetchSpy = respond(200, { reference: 'CPO00001', objections: [] });
    await publicObjectionService.submit('revision-1');
    await publicObjectionService.withdraw(true, ['o1', 'o2']);
    expect(fetchSpy.mock.calls[0][1]?.body).toBe(JSON.stringify({ revision: 'revision-1' }));
    expect(fetchSpy.mock.calls[1][1]?.body).toBe(JSON.stringify({ confirmed: true, objectionIds: ['o1', 'o2'] }));
  });

  it('explains rate limiting and hides other server errors', async () => {
    respond(429, {});
    const limited = await publicObjectionService.resendSecurityCode().catch((error) => error);
    expect(limited).toBeInstanceOf(ObjectionRateLimited);
    expect(limited.message).toBe('You have made too many requests. Try again in 15 minutes.');
    respond(500, { message: 'stack trace' });
    await expect(publicObjectionService.get()).rejects.toThrow('Sorry, there is a problem with the service. Try again later.');
  });
});
