import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cpoProjectOverviewService } from './cpoProjectOverviewService';

vi.mock('../../../../utils/apiConfig', () => ({ buildBackendUrl: (path: string) => path }));
vi.mock('../../../../utils/csrf', () => ({
  getCsrfHeaders: () => ({ 'X-CSRF-Token': 'test-token' }),
  fetchCsrfToken: vi.fn(),
}));

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe('cpoProjectOverviewService', () => {
  beforeEach(() => { vi.clearAllMocks(); });
  afterEach(() => vi.unstubAllGlobals());

  it('GETs the project overview with credentials and fills missing fields', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({
      application_id: 'app-get', content_version: 2, details: { projectName: 'North Ridge' },
    }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await cpoProjectOverviewService.get('app-get');
    expect(fetchMock.mock.calls[0][0]).toBe('/api/cpo/app-get/project-overview');
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ credentials: 'include' });
    expect(result).toEqual({ details: { projectName: 'North Ridge', projectSummary: '' } });
  });

  it('POSTs the page id, expected version, and answers with the CSRF token', async () => {
    const details = { projectName: 'North Ridge', projectSummary: 'Summary' };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ application_id: 'app-save', content_version: 4, details }))
      .mockResolvedValueOnce(json({ application_id: 'app-save', content_version: 5, details }));
    vi.stubGlobal('fetch', fetchMock);
    await cpoProjectOverviewService.save('app-save', details);
    expect(fetchMock.mock.calls[1][1]).toMatchObject({
      method: 'POST', credentials: 'include', headers: { 'X-CSRF-Token': 'test-token' },
      body: JSON.stringify({
        expected_content_version: 4,
        page_id: 'project-overview',
        saveForLater: false,
        data: { project_name: 'North Ridge', project_summary: 'Summary' },
      }),
    });
  });

  it('includes saveForLater when saving the project overview for later', async () => {
    const details = { projectName: '', projectSummary: '' };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ application_id: 'app-draft', content_version: 4, details }))
      .mockResolvedValueOnce(json({ application_id: 'app-draft', content_version: 5, details }));
    vi.stubGlobal('fetch', fetchMock);

    await cpoProjectOverviewService.save('app-draft', details, true);

    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toMatchObject({
      page_id: 'project-overview',
      saveForLater: true,
      data: { project_name: '', project_summary: '' },
    });
  });

  it.each([
    [400, { message: 'Summarise the project' }, 'Summarise the project'],
    [401, {}, 'Your session has expired. Sign in again.'],
    [409, {}, 'Only draft compulsory purchase order applications can be updated.'],
  ])('maps a %s response to a readable error', async (status, body, message) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(body, status)));
    await expect(cpoProjectOverviewService.get('app-1')).rejects.toThrow(message);
  });
});
