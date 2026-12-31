import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getResumePages } from './resumePages';
import { NWL_SUBSECTIONS } from './nwlProgressUtils';
import { fetchApplicationDetails } from '../../ApplicationDetails/services/applicationDetailsService';
import { getObjectorDetails } from '../../ObjectorDetails/services/objectorDetailsService';

vi.mock('../../ApplicationDetails/services/applicationDetailsService', () => ({ fetchApplicationDetails: vi.fn() }));
vi.mock('../../ObjectorDetails/services/objectorDetailsService', () => ({ getObjectorDetails: vi.fn() }));

const { GROUNDS_FOR_APPLICATION: GROUNDS, OBJECTOR_DETAILS: OBJECTOR } = NWL_SUBSECTIONS;

describe('getResumePages', () => {
  beforeEach(() => vi.clearAllMocks());

  it('opens the first unanswered page for the branch the applicant is on', async () => {
    vi.mocked(fetchApplicationDetails).mockResolvedValue({
      type_of_use: 'existing_lines',
      grounds_for_application: 'wayleave_expired',
      wayleave_type: 'wayleave',
      wayleave_expiry_date: '2024-01-01',
      notice_to_remove_date: '2024-02-01',
      is_notice_to_remove_clear: false,
    });

    expect(await getResumePages('app-1', [GROUNDS])).toEqual({
      [GROUNDS]: 'application-details/notice-to-remove-unclear',
    });
  });

  it('keeps the normal link when a lookup fails', async () => {
    vi.mocked(getObjectorDetails).mockRejectedValue(new Error('offline'));

    expect(await getResumePages('app-1', [OBJECTOR])).toEqual({});
  });
});
