import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDocumentScanPolling } from './useDocumentScanPolling';
import { DOCUMENT_SCAN_POLL_MS } from '../constants/objectionContent';
import { publicObjectionService } from '../services/publicObjectionService';
import { journeyFixture } from '../utils/testUtils';

const checking = journeyFixture({ documents: [{ fileId: 'f1', fileName: 'objection.pdf', status: 'checking' }] });

describe('useDocumentScanPolling', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('keeps checking after a failed request until the scan finishes', async () => {
    const ready = journeyFixture({ documents: [{ ...checking.documents[0], status: 'ready' }] });
    const get = vi.spyOn(publicObjectionService, 'get')
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(ready);
    const onUpdate = vi.fn();
    renderHook(() => useDocumentScanPolling(checking, onUpdate));

    await act(async () => { await vi.advanceTimersByTimeAsync(DOCUMENT_SCAN_POLL_MS); });
    expect(get).toHaveBeenCalledTimes(1);
    expect(onUpdate).not.toHaveBeenCalled();

    await act(async () => { await vi.advanceTimersByTimeAsync(DOCUMENT_SCAN_POLL_MS); });
    expect(get).toHaveBeenCalledTimes(2);
    expect(onUpdate).toHaveBeenCalledWith(ready);
  });
});
