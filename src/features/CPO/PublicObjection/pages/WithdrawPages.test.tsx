import React from 'react';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WithdrawSelectPage from './WithdrawSelectPage';
import WithdrawConfirmPage from './WithdrawConfirmPage';
import ObjectionWithdrawnPage from './ObjectionWithdrawnPage';
import { ObjectionFieldErrors, publicObjectionService } from '../services/publicObjectionService';
import { journeyFixture, renderPage } from '../utils/testUtils';
import type { WithdrawableObjection, WithdrawableObjections } from '../types/objectionJourney';

const navigateMock = vi.fn();
vi.mock('../../../../components/PageTitle', () => ({ default: () => null }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => navigateMock };
});

const journey = journeyFixture({ action: 'withdraw', email: 'priya@example.com', emailVerified: true });
const objection = (id: string, reference: string, objectorName: string): WithdrawableObjection => ({
  objectionId: id,
  objectionReference: reference,
  objectorName,
  objectionDetails: 'The route crosses our farm.',
  documentNames: ['objection.pdf'],
});
const first = objection('o1', 'OBJ-000108', 'Chuck Sanders Snr');
const second = objection('o2', 'OBJ-000109', 'Chucky Sanders Jnr');
const third = objection('o3', 'OBJ-000310', 'Sean Salmon');
const withdrawable = (objections: WithdrawableObjection[], selected: string[] = [], reason = ''): WithdrawableObjections =>
  ({ objections, selected, reason });
// The journey as read once by the page, with the objections the verified email can withdraw.
const loadWithdrawable = (loaded: WithdrawableObjections) =>
  vi.spyOn(publicObjectionService, 'get').mockResolvedValue({ ...journey, withdrawable: loaded });
const CONFIRM_LABEL = 'I confirm I want to withdraw the objections shown above and understand this action cannot be undone.';

describe('Withdraw pages (SYEIA-2943 / SYEIA-2946 / SYEIA-2958 / SYEIA-2959)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    navigateMock.mockClear();
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(journey);
  });

  describe('WithdrawSelectPage', () => {
    it('lets the user choose from several objections and give one reason (SYEIA-2958 AC1 to AC4)', async () => {
      loadWithdrawable(withdrawable([first, second, third]));
      const select = vi.spyOn(publicObjectionService, 'selectForWithdrawal').mockResolvedValue(withdrawable([first, second, third], ['o1', 'o3'], 'Agreed terms.'));
      renderPage(<WithdrawSelectPage />);

      expect(await screen.findByRole('heading', { level: 1, name: 'Select all objections to be withdrawn' })).toBeInTheDocument();
      expect(screen.getByText('You will be able to review all objections you select before confirming withdrawal.')).toBeInTheDocument();
      expect(screen.getAllByRole('checkbox')).toHaveLength(3);
      fireEvent.click(screen.getByLabelText('OBJ-000108: Chuck Sanders Snr'));
      fireEvent.click(screen.getByLabelText('OBJ-000310: Sean Salmon'));
      expect(screen.getByText('You can enter up to 200 characters')).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText('Enter a reason for withdrawal (optional)'), { target: { value: 'Agreed terms.' } });
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

      await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/object-to-a-cpo/withdraw/confirm'));
      expect(select).toHaveBeenCalledWith(['o1', 'o3'], 'Agreed terms.');
    });

    it('shows the choice and reason saved earlier, e.g. after Change (SYEIA-2959 AC4)', async () => {
      loadWithdrawable(withdrawable([first, second], ['o2'], 'Agreed terms.'));
      renderPage(<WithdrawSelectPage />);

      expect(await screen.findByLabelText('OBJ-000109: Chucky Sanders Jnr')).toBeChecked();
      expect(screen.getByLabelText('OBJ-000108: Chuck Sanders Snr')).not.toBeChecked();
      expect(screen.getByLabelText('Enter a reason for withdrawal (optional)')).toHaveValue('Agreed terms.');
    });

    it('shows the errors when nothing is selected or the reason is too long (SYEIA-2958 AC5, AC6)', async () => {
      loadWithdrawable(withdrawable([first, second]));
      vi.spyOn(publicObjectionService, 'selectForWithdrawal').mockRejectedValue(new ObjectionFieldErrors([
        { field: 'withdrawSelection', message: 'Select the objections you want to withdraw' },
        { field: 'withdrawalReason', message: 'Reason for withdrawal must be 200 characters or fewer' },
      ]));
      renderPage(<WithdrawSelectPage />);

      fireEvent.change(await screen.findByLabelText('Enter a reason for withdrawal (optional)'), { target: { value: 'a'.repeat(201) } });
      expect(screen.getByText('You have 1 character too many')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
      expect(await screen.findByRole('link', { name: 'Select the objections you want to withdraw' })).toHaveAttribute('href', '#withdraw-selection');
      expect(screen.getByRole('link', { name: 'Reason for withdrawal must be 200 characters or fewer' })).toHaveAttribute('href', '#withdrawal-reason');
      expect(navigateMock).not.toHaveBeenCalled();
    });

    it('only asks for the reason when there is one objection', async () => {
      loadWithdrawable(withdrawable([third]));
      const select = vi.spyOn(publicObjectionService, 'selectForWithdrawal').mockResolvedValue(withdrawable([first, second, third], ['o3'], ''));
      renderPage(<WithdrawSelectPage />);

      expect(await screen.findByRole('heading', { level: 1, name: 'Enter a reason for withdrawal (optional)' })).toBeInTheDocument();
      expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

      await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/object-to-a-cpo/withdraw/confirm'));
      expect(select).toHaveBeenCalledWith(['o3'], '');
    });

    it('says when there is nothing to withdraw', async () => {
      loadWithdrawable(withdrawable([]));
      renderPage(<WithdrawSelectPage />);
      expect(await screen.findByRole('heading', { level: 1, name: 'There are no objections to withdraw' })).toBeInTheDocument();
    });

    it('shows the error when the journey cannot be loaded', async () => {
      vi.spyOn(publicObjectionService, 'get').mockRejectedValue(new Error('Sorry, there is a problem with the service. Try again later.'));
      renderPage(<WithdrawSelectPage />);
      expect(await screen.findByText('Sorry, there is a problem with the service. Try again later.')).toBeInTheDocument();
    });

    it('sends the user to the start without a verified withdraw journey', async () => {
      vi.spyOn(publicObjectionService, 'get').mockResolvedValue(journey);
      renderPage(<WithdrawSelectPage />);
      await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/object-to-a-cpo/cpo-reference', { replace: true }));
    });
  });

  describe('WithdrawConfirmPage', () => {
    it('confirms the only objection, showing the reason (SYEIA-2946)', async () => {
      loadWithdrawable(withdrawable([first], ['o1'], 'We have agreed terms.'));
      const withdraw = vi.spyOn(publicObjectionService, 'withdraw').mockResolvedValue({
        reference: 'CPO00001',
        objections: [{ objectorName: first.objectorName, objectionReference: first.objectionReference }],
      });
      renderPage(<WithdrawConfirmPage />);

      expect(await screen.findByRole('heading', { level: 1, name: 'Confirm you want to withdraw this objection' })).toBeInTheDocument();
      const card = screen.getByRole('heading', { level: 2, name: 'OBJ-000108' }).closest('.govuk-summary-card') as HTMLElement;
      expect(within(card).getByText('Chuck Sanders Snr')).toBeInTheDocument();
      expect(within(card).getByText('objection.pdf')).toBeInTheDocument();
      expect(within(card).queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument();
      // Nothing else to choose, so no "Select another objection".
      expect(screen.queryByRole('button', { name: 'Select another objection' })).not.toBeInTheDocument();

      fireEvent.click(screen.getByLabelText(CONFIRM_LABEL));
      fireEvent.click(screen.getByRole('button', { name: 'Withdraw' }));
      await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/object-to-a-cpo/objection-withdrawn'));
      expect(withdraw).toHaveBeenCalledWith(true, ['o1'], 'We have agreed terms.');
    });

    it('shows the CPO, every selected objection and the reason with a Change link (SYEIA-2959 AC1 to AC4)', async () => {
      loadWithdrawable(withdrawable([first, second, third], ['o1', 'o2'], 'Agreed terms.'));
      renderPage(<WithdrawConfirmPage />);

      expect(await screen.findByRole('heading', { level: 1, name: 'Confirm you want to withdraw these objections' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: 'Compulsory purchase order' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: 'OBJ-000108' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: 'OBJ-000109' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 2, name: 'OBJ-000310' })).not.toBeInTheDocument();

      const reasonCard = screen.getByRole('heading', { level: 2, name: 'Reason for withdrawal' }).closest('.govuk-summary-card') as HTMLElement;
      expect(within(reasonCard).getByText('Reason given')).toBeInTheDocument();
      expect(within(reasonCard).getByText('Agreed terms.')).toBeInTheDocument();
      expect(within(reasonCard).getByRole('link', { name: 'Change reason for withdrawal' })).toHaveAttribute('href', '/object-to-a-cpo/withdraw');
      expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/object-to-a-cpo/withdraw');
      expect(screen.getByRole('link', { name: 'Read the guidance on objecting to a CPO (opens in a new tab)' })).toHaveAttribute('target', '_blank');
      // SYEIA-3143 / SYEIA-3144: the guidance from the user story, and links that stay blue once visited.
      expect(screen.getByRole('link', { name: 'Read the guidance on objecting to a CPO (opens in a new tab)' }))
        .toHaveAttribute('href', 'https://www.gov.uk/guidance/compulsory-purchase-and-compensation-guide-1-procedure#objecting-to-a-cpo');
      expect(screen.getByRole('link', { name: 'Read the guidance on objecting to a CPO (opens in a new tab)' })).toHaveClass('govuk-link--no-visited-state');
      expect(within(reasonCard).getByRole('link', { name: 'Change reason for withdrawal' })).toHaveClass('govuk-link--no-visited-state');
      // SYEIA-3143: cards without Change links give the answers the full width.
      const orderCard = screen.getByRole('heading', { level: 2, name: 'Compulsory purchase order' }).closest('.govuk-summary-card') as HTMLElement;
      expect(orderCard.querySelector('.govuk-summary-list__row--no-actions')).toBeNull();
    });

    it('says when no reason was given', async () => {
      loadWithdrawable(withdrawable([first], ['o1']));
      renderPage(<WithdrawConfirmPage />);
      expect(await screen.findByText('No reason given')).toBeInTheDocument();
    });

    it('removes an objection from the withdrawal, keeping the reason (SYEIA-2959 AC5)', async () => {
      loadWithdrawable(withdrawable([first, second], ['o1', 'o2'], 'Agreed terms.'));
      const select = vi.spyOn(publicObjectionService, 'selectForWithdrawal').mockResolvedValue(withdrawable([first, second, third], ['o2'], 'Agreed terms.'));
      renderPage(<WithdrawConfirmPage />);

      fireEvent.click(await screen.findByRole('button', { name: 'Remove OBJ-000108' }));

      await waitFor(() => expect(screen.queryByRole('heading', { level: 2, name: 'OBJ-000108' })).not.toBeInTheDocument());
      expect(select).toHaveBeenCalledWith(['o2'], 'Agreed terms.');
      expect(screen.getByRole('heading', { level: 1, name: 'Confirm you want to withdraw this objection' })).toBeInTheDocument();
      // One left of several: no Remove, but the user can go back and select another.
      expect(screen.queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Select another objection' })).toHaveAttribute('href', '/object-to-a-cpo/withdraw');
    });

    it('needs the confirmation ticked (SYEIA-2959 AC6, AC7)', async () => {
      loadWithdrawable(withdrawable([first], ['o1']));
      vi.spyOn(publicObjectionService, 'withdraw').mockRejectedValue(new ObjectionFieldErrors([{
        field: 'withdrawConfirmed', message: 'Confirm that you want to withdraw and understand this cannot be undone',
      }]));
      renderPage(<WithdrawConfirmPage />);

      fireEvent.click(await screen.findByRole('button', { name: 'Withdraw' }));
      expect(await screen.findByRole('link', { name: 'Confirm that you want to withdraw and understand this cannot be undone' }))
        .toHaveAttribute('href', '#withdraw-confirmed');
      expect(navigateMock).not.toHaveBeenCalled();

      // Ticking the box removes the error straight away.
      fireEvent.click(screen.getByLabelText(CONFIRM_LABEL));
      expect(screen.queryByRole('link', { name: 'Confirm that you want to withdraw and understand this cannot be undone' })).not.toBeInTheDocument();
    });

    it('shows the saved objections and reason, to confirm again, when another tab changed them', async () => {
      vi.spyOn(publicObjectionService, 'get')
        .mockResolvedValueOnce({ ...journey, withdrawable: withdrawable([first, second], ['o1', 'o2'], 'Agreed terms.') })
        .mockResolvedValue({ ...journey, withdrawable: withdrawable([first, second], ['o2'], 'Changed in another tab.') });
      vi.spyOn(publicObjectionService, 'withdraw').mockRejectedValue(new ObjectionFieldErrors([{
        field: 'withdrawSelection', message: 'The objections or reason you selected have changed. Check them and confirm again.',
      }]));
      renderPage(<WithdrawConfirmPage />);

      fireEvent.click(await screen.findByLabelText(CONFIRM_LABEL));
      fireEvent.click(screen.getByRole('button', { name: 'Withdraw' }));

      expect(await screen.findByText('Changed in another tab.')).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 2, name: 'OBJ-000108' })).not.toBeInTheDocument();
      expect(screen.getByLabelText(CONFIRM_LABEL)).not.toBeChecked();
      expect(screen.getByRole('link', { name: 'The objections or reason you selected have changed. Check them and confirm again.' })).toBeInTheDocument();
      expect(navigateMock).not.toHaveBeenCalled();
    });

    it('keeps the confirmation ticked when a withdrawal fails for another reason', async () => {
      loadWithdrawable(withdrawable([first], ['o1'], 'Agreed terms.'));
      vi.spyOn(publicObjectionService, 'withdraw').mockRejectedValue(new Error('Sorry, there is a problem with the service. Try again later.'));
      renderPage(<WithdrawConfirmPage />);

      vi.spyOn(publicObjectionService, 'get').mockResolvedValue({ ...journey, withdrawable: withdrawable([first], ['o1'], 'Agreed terms.') });
      fireEvent.click(await screen.findByLabelText(CONFIRM_LABEL));
      fireEvent.click(screen.getByRole('button', { name: 'Withdraw' }));

      await waitFor(() => expect(publicObjectionService.get).toHaveBeenCalledTimes(2));
      expect(screen.getByLabelText(CONFIRM_LABEL)).toBeChecked();
      expect(navigateMock).not.toHaveBeenCalled();
    });

    it('sends the user back to choose again when another tab moved the journey to a different CPO', async () => {
      vi.spyOn(publicObjectionService, 'get')
        .mockResolvedValueOnce({ ...journey, withdrawable: withdrawable([first, second], ['o1', 'o2'], 'Agreed terms.') })
        .mockResolvedValue({ ...journey, reference: 'CPO00002', title: 'Another order', withdrawable: withdrawable([third], ['o3'], '') });
      vi.spyOn(publicObjectionService, 'withdraw').mockRejectedValue(new ObjectionFieldErrors([{
        field: 'withdrawSelection', message: 'The objections or reason you selected have changed. Check them and confirm again.',
      }]));
      renderPage(<WithdrawConfirmPage />);

      fireEvent.click(await screen.findByLabelText(CONFIRM_LABEL));
      fireEvent.click(screen.getByRole('button', { name: 'Withdraw' }));

      await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/object-to-a-cpo/withdraw', { replace: true }));
      expect(screen.queryByRole('heading', { level: 2, name: 'OBJ-000310' })).not.toBeInTheDocument();
    });

    it('shows the error when the journey cannot be loaded', async () => {
      vi.spyOn(publicObjectionService, 'get').mockRejectedValue(new Error('Sorry, there is a problem with the service. Try again later.'));
      renderPage(<WithdrawConfirmPage />);
      expect(await screen.findByText('Sorry, there is a problem with the service. Try again later.')).toBeInTheDocument();
    });

    it('shows the CPO and its objections from one read of the journey', async () => {
      vi.spyOn(publicObjectionService, 'get').mockResolvedValue({
        ...journey, reference: 'CPO00002', title: 'Another order', withdrawable: withdrawable([third], ['o3'], ''),
      });
      renderPage(<WithdrawConfirmPage />);
      expect(await screen.findByText('Order CPO00002')).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: 'OBJ-000310' })).toBeInTheDocument();
      expect(publicObjectionService.get).toHaveBeenCalledTimes(1);
    });

    it('goes back to choose when nothing is selected', async () => {
      loadWithdrawable(withdrawable([first]));
      renderPage(<WithdrawConfirmPage />);
      await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/object-to-a-cpo/withdraw', { replace: true }));
    });
  });

  describe('ObjectionWithdrawnPage', () => {
    it('confirms one withdrawn objection and who is told', async () => {
      vi.spyOn(publicObjectionService, 'getWithdrawn').mockResolvedValue({
        reference: 'CPO00001',
        organisation: 'Northtown Power Networks Ltd',
        objections: [{ objectorName: 'Priya Shah', objectionReference: 'OBJ-000107' }],
      });
      renderPage(<ObjectionWithdrawnPage />);

      expect(await screen.findByRole('heading', { level: 1, name: 'Objection withdrawn' })).toBeInTheDocument();
      expect(screen.getByText(/You will receive an email to confirm the objection/)).toHaveTextContent('You will receive an email to confirm the objection OBJ-000107 has been withdrawn.');
      expect(screen.getByText('OBJ-000107', { selector: 'strong' })).toBeInTheDocument();
      expect(screen.getByText('We will tell Northtown Power Networks Ltd that you have withdrawn this objection.')).toBeInTheDocument();
      expect(screen.getByText('This objection stays on record, but will not be considered when the decision on the CPO is made.')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Submit or withdraw another objection to a CPO' })).toHaveAttribute('href', '/object-to-a-cpo');
      // SYEIA-3143: space under the panel and a link that stays blue once visited.
      expect(screen.getByRole('heading', { level: 1, name: 'Objection withdrawn' }).parentElement).toHaveClass('govuk-!-margin-bottom-6');
      expect(screen.getByRole('link', { name: 'Submit or withdraw another objection to a CPO' })).toHaveClass('govuk-link--no-visited-state');
    });

    it('lists several withdrawn objections (SYEIA-2960)', async () => {
      vi.spyOn(publicObjectionService, 'getWithdrawn').mockResolvedValue({
        reference: 'CPO00001',
        organisation: 'Northtown Power Networks Ltd',
        objections: [
          { objectorName: 'Chuck Sanders Snr', objectionReference: 'OBJ-000108' },
          { objectorName: 'Chucky Sanders Jnr', objectionReference: 'OBJ-000109' },
          { objectorName: 'Sean Salmon', objectionReference: 'OBJ-000310' },
        ],
      });
      renderPage(<ObjectionWithdrawnPage />);

      expect(await screen.findByRole('heading', { level: 1, name: 'Objection withdrawn' })).toBeInTheDocument();
      const table = screen.getByRole('table');
      expect(within(table).getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Objector', 'Objection reference']);
      expect(within(table).getAllByRole('row')).toHaveLength(4);
      expect(within(table).getByRole('row', { name: 'Sean Salmon OBJ-000310' })).toBeInTheDocument();
      expect(screen.getByText('You will receive an email to confirm these objections have been withdrawn.')).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: 'What happens next' })).toBeInTheDocument();
      expect(screen.getByText('We will tell Northtown Power Networks Ltd that you have withdrawn these objections.')).toBeInTheDocument();
      expect(screen.getByText('These objections stay on record, but will not be considered when the decision on the CPO is made.')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Submit or withdraw another objection to a CPO' })).toHaveAttribute('href', '/object-to-a-cpo');
    });
  });
});
