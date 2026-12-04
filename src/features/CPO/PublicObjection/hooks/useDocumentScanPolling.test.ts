import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDocumentScanPolling } from './useDocumentScanPolling';
import { DOCUMENT_SCAN_POLL_MS } from '../constants/objectionContent';
import { ObjectionJourneyMissing, ObjectionRateLimited, publicObjectionService } from '../services/publicObjectionService';
import { journeyFixture } from '../utils/testUtils';

const checking = journeyFixture({ documents: [{ fileId: 'f1', fileName: 'objection.pdf', status: 'checking' }] });
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

describe('useDocumentScanPolling', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('keeps checking after a failed request, waiting longer, until the scan finishes', async () => {
    const ready = journeyFixture({ documents: [{ ...checking.documents[0], status: 'ready' }] });
    const get = vi.spyOn(publicObjectionService, 'get')
      .mockRejectedValueOnce(new Error('Sorry, there is a problem with the service. Try again later.'))
      .mockResolvedValueOnce(ready);
    const onUpdate = vi.fn();
    const onFailure = vi.fn();
    renderHook(() => useDocumentScanPolling(checking, onUpdate, onFailure));

    await wait(DOCUMENT_SCAN_POLL_MS);
    expect(get).toHaveBeenCalledTimes(1);

    // The next check waits twice as long.
    await wait(DOCUMENT_SCAN_POLL_MS);
    expect(get).toHaveBeenCalledTimes(1);
    await wait(DOCUMENT_SCAN_POLL_MS);
    expect(get).toHaveBeenCalledTimes(2);
    expect(onUpdate).toHaveBeenCalledWith(ready);
    expect(onFailure).not.toHaveBeenCalled();
  });

  it.each([
    ['the journey has ended', new ObjectionJourneyMissing()],
    ['the service is rate limiting', new ObjectionRateLimited()],
  ])('stops and reports the failure when %s', async (_case, failure) => {
    const get = vi.spyOn(publicObjectionService, 'get').mockRejectedValue(failure);
    const onFailure = vi.fn();
    renderHook(() => useDocumentScanPolling(checking, vi.fn(), onFailure));

    await wait(DOCUMENT_SCAN_POLL_MS);
    await wait(DOCUMENT_SCAN_POLL_MS * 20);

    expect(get).toHaveBeenCalledTimes(1);
    expect(onFailure).toHaveBeenCalledWith(failure);
  });
});
