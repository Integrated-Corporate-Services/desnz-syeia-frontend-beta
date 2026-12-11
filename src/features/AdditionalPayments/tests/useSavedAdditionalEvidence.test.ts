import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ADDITIONAL_PAYMENT_PAGE_IDS } from '../constants/additionalPayments';
import { useSavedAdditionalEvidence } from '../hooks/useSavedAdditionalEvidence';

const savedFile = { id: 'file-1', filename: 'proof.pdf' };
const savedDocument = { documentId: 'doc-1', fileId: 'file-1' };

describe('useSavedAdditionalEvidence', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('restores the proof of payment already saved to the request', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ uploadedFiles: [savedFile], applicationDocuments: [savedDocument] }), { status: 200 })
    );
    const restore = vi.fn();
    renderHook(() => useSavedAdditionalEvidence('app-1', 'req-1', restore));
    await waitFor(() => expect(restore).toHaveBeenCalledWith([savedFile], [savedDocument]));
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/api/applications/app-1/additional-payments/req-1/evidence');
    expect((init as RequestInit).headers).toMatchObject({ 'X-Page-Id': ADDITIONAL_PAYMENT_PAGE_IDS.PROVIDE_PROOF_OF_PAYMENT });
  });

  it('leaves the page usable when the saved files cannot be loaded', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: 'boom' }), { status: 500 }));
    const restore = vi.fn();
    renderHook(() => useSavedAdditionalEvidence('app-1', 'req-1', restore));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(restore).not.toHaveBeenCalled();
  });

  it('does not restore files after the page has closed', async () => {
    let resolve: (value: Response) => void = () => undefined;
    fetchMock.mockReturnValue(new Promise<Response>((r) => { resolve = r; }));
    const restore = vi.fn();
    const { unmount } = renderHook(() => useSavedAdditionalEvidence('app-1', 'req-1', restore));
    unmount();
    resolve(new Response(JSON.stringify({ uploadedFiles: [savedFile], applicationDocuments: [] }), { status: 200 }));
    await new Promise((r) => setTimeout(r, 0));
    expect(restore).not.toHaveBeenCalled();
  });
});
