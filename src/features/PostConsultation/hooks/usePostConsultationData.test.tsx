import { act, renderHook, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePostConsultationData } from './usePostConsultationData';
import { getConsultationOutcome, saveConsultationOutcome } from '../../../services/consultationOutcomeService';

vi.mock('../../../services/consultationOutcomeService', () => ({
  getConsultationOutcome: vi.fn(), saveConsultationOutcome: vi.fn(),
}));
vi.mock('../../../hooks/useProgress', () => ({ useProgress: () => ({ fetchProgress: vi.fn() }) }));
const wrapper = ({ children }: { children: React.ReactNode }) => <MemoryRouter>{children}</MemoryRouter>;

describe('Post-consultation draft saving', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getConsultationOutcome).mockResolvedValue(null);
    vi.mocked(saveConsultationOutcome).mockResolvedValue({ success: true, data: {
      id: 'outcome-1', application_id: 'app-1', lpa_conditions_imposed: null, lpa_conditions_accepted: null,
      lpa_conditions_not_accepted_reason: null, consultees_recommendations_made: null,
      consultees_recommendations_accepted: null, consultees_recommendations_not_accepted_reason: null,
      created_at: '', created_by: '', last_updated_at: null, last_updated_by: null,
    } });
  });

  it('allows an unanswered draft while retaining continue validation', async () => {
    const { result } = renderHook(() => usePostConsultationData('app-1'), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => expect(await result.current.saveData('continue', 'lpa-agreement')).toBe(false));
    expect(saveConsultationOutcome).not.toHaveBeenCalled();
    await act(async () => expect(await result.current.saveData('later', 'lpa-agreement')).toBe(true));
    expect(saveConsultationOutcome).toHaveBeenCalledWith('app-1', { saveForLater: true });
  });

  it('reports failures without returning a successful save', async () => {
    vi.mocked(saveConsultationOutcome).mockRejectedValue(new Error('Unavailable'));
    const { result } = renderHook(() => usePostConsultationData('app-1'), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => expect(await result.current.saveData('later', 'lpa-agreement')).toBe(false));
    expect(result.current.error).not.toBe('');
    expect(result.current.saving).toBe(false);
  });

  it('returns to the task list after a successful draft, not the next question', async () => {
    const { result } = renderHook(() => ({ data: usePostConsultationData('app-1'), location: useLocation() }), { wrapper });
    await waitFor(() => expect(result.current.data.loading).toBe(false));
    await act(async () => { await result.current.data.saveForLater('lpa-agreement'); });
    expect(result.current.location.pathname).toBe('/s-37/app-1/task-list');
  });

  it('does not save after a failed load', async () => {
    vi.mocked(getConsultationOutcome).mockRejectedValue(new Error('Load failed'));
    const { result } = renderHook(() => usePostConsultationData('app-1'), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => expect(await result.current.saveData('later', 'lpa-agreement')).toBe(false));
    expect(result.current.loadFailed).toBe(true);
    expect(saveConsultationOutcome).not.toHaveBeenCalled();
  });
});
