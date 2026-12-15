import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleApiError } from '../../../../utils/apiErrorHandler';
import { applicantObjectionsService, ObjectionsLoadError } from './applicantObjectionsService';

vi.mock('../../../../utils/apiErrorHandler', () => ({
  handleApiError: vi.fn(async () => { throw new Error('Signed out'); }),
}));

const respond = (status: number, body: unknown = {}) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe('applicantObjectionsService', () => {
  beforeEach(() => {
    vi.mocked(handleApiError).mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('signs the user out when the session has ended (401)', async () => {
    respond(401);
    await expect(applicantObjectionsService.list('app-1', 'all', 1)).rejects.toThrow('Signed out');
    expect(handleApiError).toHaveBeenCalledTimes(1);
  });

  it('reports other failures as an objections load error', async () => {
    respond(403);
    await expect(applicantObjectionsService.get('app-1', 'OBJ-000001')).rejects.toEqual(new ObjectionsLoadError(403));
    expect(handleApiError).not.toHaveBeenCalled();
  });

  it('returns the objections', async () => {
    respond(200, { reference: 'CPO00001' });
    await expect(applicantObjectionsService.list('app-1', 'live', 2)).resolves.toEqual({ reference: 'CPO00001' });
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/api/cpo/app-1/objections?status=live&page=2'), { credentials: 'include' });
  });
});
