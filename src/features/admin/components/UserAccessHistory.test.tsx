import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import UserAccessHistory from './UserAccessHistory';
import userService from '../../../services/userService';
import type { UserAccessAuditRecord } from '../../../types/user';

vi.mock('../../../services/userService', () => ({
  default: { getUserAccessHistory: vi.fn() },
}));

const revoked: UserAccessAuditRecord = {
  audit_event_id: 'event-1', event_type: 'user_access_revoked',
  occurred_at: '2026-03-01T10:20:30.000Z', revoked_at: '2026-03-01T10:20:30.000Z',
  reinstatement_deadline: '2026-08-28T10:20:30.000Z',
  user_id: 'subject-1', user_name: 'Applicant One', user_email: 'applicant@example.test',
  actor_id: 'actor-1', actor_name: 'Coordinator One', actor_email: 'coordinator@example.test',
  actor_role: 'APPLICANT_TEAM_COORDINATOR', role: 'APPLICANT_AGENT',
  organisation_id: 'org-a', organisation_name: 'Network A',
};

describe('UserAccessHistory', () => {
  beforeEach(() => vi.resetAllMocks());

  it('shows all AC1 and AC2 details including the original revocation date', async () => {
    vi.mocked(userService.getUserAccessHistory).mockResolvedValue({
      success: true,
      data: { entries: [revoked, {
        ...revoked, audit_event_id: 'event-2', event_type: 'user_access_reinstated',
        occurred_at: '2026-04-02T15:40:50.000Z', actor_role: 'SUPERUSER',
      }], hasMore: false },
    });
    render(<UserAccessHistory userId="subject-1" organisationId="org-a" />);
    expect(await screen.findByRole('heading', { name: 'Access revoked' })).toBeInTheDocument();
    const cards = screen.getAllByRole('article');
    expect(within(cards[0]).getByText('Applicant One (applicant@example.test)')).toBeInTheDocument();
    expect(within(cards[0]).getByText('Coordinator One (coordinator@example.test)')).toBeInTheDocument();
    expect(within(cards[0]).getAllByText('1 March 2026 at 10:20:30')).toHaveLength(2);
    expect(within(cards[0]).getByText('28 August 2026 at 11:20:30')).toBeInTheDocument();
    expect(within(cards[1]).getByText('Role reinstated')).toBeInTheDocument();
    expect(within(cards[1]).getByText('Organisation membership reinstated')).toBeInTheDocument();
    expect(within(cards[1]).getByText('Network A')).toBeInTheDocument();
    expect(within(cards[1]).getByText('2 April 2026 at 16:40:50')).toBeInTheDocument();
    expect(within(cards[1]).getByText('1 March 2026 at 10:20:30')).toBeInTheDocument();
    expect(userService.getUserAccessHistory).toHaveBeenCalledWith('subject-1', 'org-a', 0);
  });

  it('shows load failures and retries without claiming there are no audit records', async () => {
    vi.mocked(userService.getUserAccessHistory)
      .mockResolvedValueOnce({ success: false, message: 'Failed to load access history. Please try again.' })
      .mockResolvedValueOnce({ success: true, data: { entries: [], hasMore: false } });
    render(<UserAccessHistory userId="subject-1" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load access history');
    expect(screen.queryByText('No access changes recorded.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No access changes recorded.')).toBeInTheDocument();
  });

  it('loads older entries and returns to the first page', async () => {
    vi.mocked(userService.getUserAccessHistory)
      .mockResolvedValueOnce({ success: true, data: { entries: [revoked], hasMore: true } })
      .mockResolvedValueOnce({ success: true, data: { entries: [], hasMore: false } })
      .mockResolvedValueOnce({ success: true, data: { entries: [revoked], hasMore: true } });
    render(<UserAccessHistory userId="subject-1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Next access changes' }));
    expect(await screen.findByText('No access changes recorded.')).toBeInTheDocument();
    expect(userService.getUserAccessHistory).toHaveBeenLastCalledWith('subject-1', undefined, 20);
    fireEvent.click(screen.getByRole('button', { name: 'Previous access changes' }));
    expect(await screen.findByRole('heading', { name: 'Access revoked' })).toBeInTheDocument();
    expect(userService.getUserAccessHistory).toHaveBeenLastCalledWith('subject-1', undefined, 0);
  });
});
