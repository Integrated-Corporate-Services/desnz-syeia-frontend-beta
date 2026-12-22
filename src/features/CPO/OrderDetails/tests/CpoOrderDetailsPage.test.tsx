import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CpoOrderDetailsPage from '../pages/CpoOrderDetailsPage';
import { cpoOrderDetailsService } from '../services/cpoOrderDetailsService';
import { EMPTY_ORDER_DETAILS } from '../constants/orderDetailsConstants';
import type { OrderDetails, RelatedApplication } from '../types/orderDetails';
import { BreadcrumbProvider, useBreadcrumbContext } from '../../../../context/BreadcrumbContext';

const navigateMock = vi.fn();
vi.mock('../../../../components/PageTitle', () => ({ default: () => null }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => navigateMock };
});

const entry: RelatedApplication = {
  id: '11111111-1111-4111-8111-111111111111', type: 'DCO', otherType: '',
  reference: 'EN010145', siteAddress: 'Peartree Hill', relationship: 'Same project',
};
let stored: OrderDetails;
const BreadcrumbOutlet = () => {
  const { breadcrumb } = useBreadcrumbContext();
  return <>{breadcrumb}</>;
};
const renderStep = (step = 'name', query = '') => render(
  <BreadcrumbProvider>
    <MemoryRouter initialEntries={[`/cpo/application-id/order-details/${step}${query}`]}>
      <BreadcrumbOutlet />
      <Routes><Route path="/cpo/:applicationId/order-details/:orderStep" element={<CpoOrderDetailsPage />} /></Routes>
    </MemoryRouter>
  </BreadcrumbProvider>
);
const ready = () => waitFor(() => expect(screen.getByRole('button', { name: 'Save and continue' })).toBeEnabled());

describe('CPO order details journey', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    stored = { ...EMPTY_ORDER_DETAILS, relatedApplications: [] };
    vi.spyOn(cpoOrderDetailsService, 'get').mockImplementation(async () => ({ details: stored, documents: [] }));
    vi.spyOn(cpoOrderDetailsService, 'save').mockImplementation(async (_id, _step, changes) => {
      stored = { ...stored, ...changes };
      return { details: stored, documents: [] };
    });
  });

  it('requires an order name and focuses the linked error summary', async () => {
    renderStep();
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(screen.getByRole('alert')).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the order title');
    expect(cpoOrderDetailsService.save).not.toHaveBeenCalled();
  });

  it('saves a name and continues to the purpose question', async () => {
    renderStep();
    await ready();
    fireEvent.change(screen.getByLabelText('Enter the order title'), { target: { value: 'North Ridge CPO' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/cpo/application-id/order-details/purpose'));
    expect(cpoOrderDetailsService.save).toHaveBeenCalledWith('application-id', 'name', { orderName: 'North Ridge CPO' }, false);
  });

  it.each(['name', 'purpose', 'special-land', 'exchange-land', 'related-applications', 'related-applications-list', 'check'])('saves incomplete %s for later and returns to the task list', async (step) => {
    renderStep(step, '?from=check-and-submit');
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Save for later' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/cpo/application-id/task-list'));
    expect(cpoOrderDetailsService.save).toHaveBeenCalledWith('application-id', step, expect.any(Object), true);
  });

  it('restores a saved purpose and rejects more than 4000 characters', async () => {
    stored.purpose = 'Grid reinforcement';
    renderStep('purpose');
    await ready();
    const input = screen.getByLabelText('Explain what the order is for');
    expect(input).toHaveValue('Grid reinforcement');
    fireEvent.change(input, { target: { value: 'a'.repeat(4001) } });
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(screen.getByRole('alert')).toHaveTextContent('4,000 characters or fewer');
  });

  it('shows the live remaining character count for the purpose', async () => {
    renderStep('purpose');
    await ready();
    const input = screen.getByLabelText('Explain what the order is for');
    expect(screen.getByText('You have 4,000 characters remaining')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'a'.repeat(3990) } });
    expect(screen.getByText('You have 10 characters remaining')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'a'.repeat(4001) } });
    expect(screen.getByText('You have 1 character too many')).toBeInTheDocument();
  });

  it.each([['Yes', 'exchange-land'], ['No', 'related-applications']])('routes common-land %s to %s', async (answer, destination) => {
    renderStep('special-land');
    await ready();
    fireEvent.click(screen.getByLabelText(answer));
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith(`/cpo/application-id/order-details/${destination}`));
  });

  it('requires an exchange-land answer', async () => {
    stored.includesSpecialLand = true;
    renderStep('exchange-land');
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Select yes or no for exchange land');
  });

  it('keeps keyboard focus on the selected radio', async () => {
    renderStep('special-land');
    await ready();
    const radio = screen.getByLabelText('Yes');
    radio.focus();
    fireEvent.click(radio);
    expect(radio).toHaveFocus();
  });

  it.each([['Yes', 'add-related-application'], ['No', 'check']])('routes related-applications %s to %s', async (answer, destination) => {
    renderStep('related-applications');
    await ready();
    fireEvent.click(screen.getByLabelText(answer));
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith(`/cpo/application-id/order-details/${destination}`));
  });

  it('reveals Other and validates its description and relationship', async () => {
    renderStep('add-related-application');
    await ready();
    fireEvent.click(screen.getByLabelText('Other'));
    expect(screen.getByLabelText('Type of application')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the type of application');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter how it is related');
  });

  it('adds a related application with optional reference and address left blank', async () => {
    stored.hasRelatedApplications = true;
    renderStep('add-related-application');
    await ready();
    fireEvent.click(screen.getByLabelText('Development consent order (DCO)'));
    fireEvent.change(screen.getByLabelText('How is it related to this order?'), { target: { value: 'Same project' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/cpo/application-id/order-details/related-applications-list'));
    expect(cpoOrderDetailsService.save).toHaveBeenCalledWith('application-id', 'related-applications-list', {
      relatedApplications: [expect.objectContaining({ type: 'DCO', reference: '', siteAddress: '', relationship: 'Same project' })],
    }, false);
  });

  it('edits an existing related application without duplicating it', async () => {
    stored.relatedApplications = [entry];
    renderStep('add-related-application', `?edit=${entry.id}`);
    await ready();
    expect(screen.getByLabelText('Reference number (optional)')).toHaveValue('EN010145');
    fireEvent.change(screen.getByLabelText('How is it related to this order?'), { target: { value: 'Depends on this order' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(stored.relatedApplications).toHaveLength(1));
    await waitFor(() => expect(stored.relatedApplications[0].relationship).toBe('Depends on this order'));
  });

  it('saves an incomplete related application for later without requiring a type or relationship', async () => {
    renderStep('add-related-application');
    await ready();
    fireEvent.change(screen.getByLabelText('Reference number (optional)'), { target: { value: 'EN010145' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save for later' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/cpo/application-id/task-list'));
    expect(cpoOrderDetailsService.save).toHaveBeenCalledWith('application-id', 'related-applications-list', {
      relatedApplications: [expect.objectContaining({ reference: 'EN010145', type: '', relationship: '' })],
    }, true);
  });

  it('shows only Change actions for related applications', async () => {
    const secondEntry = { ...entry, id: '22222222-2222-4222-8222-222222222222', reference: 'EN010146' };
    stored.relatedApplications = [entry, secondEntry];
    stored.hasRelatedApplications = true;
    renderStep('related-applications-list');
    await ready();
    expect(screen.getAllByRole('link', { name: /^Change related application/ })).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Change related application EN010145' })).toHaveAttribute('href', `/cpo/application-id/order-details/add-related-application?edit=${entry.id}`);
    expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Remove/ })).not.toBeInTheDocument();
  });

  it.each([['Yes', 'add-related-application'], ['No', 'check']])('handles adding another application: %s', async (answer, destination) => {
    stored.relatedApplications = [entry];
    stored.hasRelatedApplications = true;
    renderStep('related-applications-list');
    await ready();
    expect(screen.getByRole('heading', { name: 'You have added 1 related application' })).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(answer));
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith(`/cpo/application-id/order-details/${destination}`));
  });

  it('reviews only the title and purpose and completes without extra confirmation radios', async () => {
    stored.orderName = 'North Ridge CPO';
    stored.purpose = 'Acquire land and rights';
    renderStep('check');
    await ready();
    expect(screen.getByRole('link', { name: 'Change enter the order title' })).toHaveAttribute('href', '/cpo/application-id/order-details/name?from=check');
    expect(screen.getByRole('link', { name: 'Change explain what the order is for' })).toHaveAttribute('href', '/cpo/application-id/order-details/purpose?from=check');
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.getAllByRole('term')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/cpo/application-id/task-list'));
    expect(cpoOrderDetailsService.save).toHaveBeenCalledWith('application-id', 'check', {}, false);
  });

  it('can add an application after the last related application was removed', async () => {
    stored.hasRelatedApplications = true;
    renderStep('related-applications-list');
    await ready();
    fireEvent.click(screen.getByLabelText('Yes'));
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/cpo/application-id/order-details/add-related-application'));
    expect(cpoOrderDetailsService.save).toHaveBeenCalledWith('application-id', 'related-applications', { hasRelatedApplications: true }, false);
  });

  it('disables editing when the backend grants only view permission', async () => {
    vi.mocked(cpoOrderDetailsService.get).mockResolvedValue({ details: stored, documents: [], canEdit: false });
    renderStep();
    await screen.findByText('You can view these order details but cannot change them.');
    expect(screen.getByRole('button', { name: 'Save and continue' })).toBeDisabled();
  });

  it('returns a changed purpose directly to review', async () => {
    stored.purpose = 'Existing purpose';
    renderStep('purpose', '?from=check');
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/cpo/application-id/order-details/check'));
  });

  it('preserves the full application review path after changing the purpose', async () => {
    stored.purpose = 'Existing purpose';
    renderStep('purpose', '?from=check-and-submit'); await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/cpo/application-id/order-details/check?from=check-and-submit'));
  });

  it('returns confirmed order details to the full application review', async () => {
    stored.orderName = 'North Ridge CPO'; stored.purpose = 'Acquire land and rights';
    renderStep('check', '?from=check-and-submit'); await ready();
    expect(screen.getByRole('link', { name: 'Change enter the order title' })).toHaveAttribute('href', '/cpo/application-id/order-details/name?from=check-and-submit');
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/cpo/application-id/check-and-submit'));
  });

  it('links Back on the check page to the full application review when opened from it', async () => {
    stored.orderName = 'North Ridge CPO'; stored.purpose = 'Acquire land and rights';
    renderStep('check', '?from=check-and-submit'); await ready();
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/cpo/application-id/check-and-submit');
  });

  it('links Back on the check page to the purpose question in the section journey', async () => {
    stored.orderName = 'North Ridge CPO'; stored.purpose = 'Acquire land and rights';
    renderStep('check'); await ready();
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/cpo/application-id/order-details/purpose');
  });

  it('keeps the user on the page when saving fails', async () => {
    stored.orderName = 'Order';
    vi.mocked(cpoOrderDetailsService.save).mockRejectedValue(new Error('Unable to save'));
    renderStep();
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Unable to save'));
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it('prevents saving when loading fails', async () => {
    vi.mocked(cpoOrderDetailsService.get).mockRejectedValue(new Error('Unable to load'));
    renderStep();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Unable to load'));
    expect(screen.getByRole('alert')).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Save and continue' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save for later' })).toBeDisabled();
    expect(cpoOrderDetailsService.save).not.toHaveBeenCalled();
  });

  it('saves the purpose and proceeds directly to order review', async () => {
    stored.orderName = 'North Ridge CPO'; stored.purpose = 'Acquire land and rights';
    renderStep('purpose'); await ready();
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/cpo/application-id/order-details');
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/cpo/application-id/order-details/check'));
  });

  it('does not navigate on a failed review draft save', async () => {
    vi.mocked(cpoOrderDetailsService.save).mockRejectedValue(new Error('Unable to save'));
    renderStep('check'); await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Save for later' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to save');
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it('returns a completed common-land answer to the document journey', async () => {
    renderStep('special-land', '?from=order-documents'); await ready();
    fireEvent.click(screen.getByLabelText('No'));
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/cpo/application-id/order-documents'));
  });

  it('preserves the document return path through the exchange-land question', async () => {
    renderStep('special-land', '?from=order-documents&return=check-and-submit'); await ready();
    fireEvent.click(screen.getByLabelText('Yes'));
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/cpo/application-id/order-details/exchange-land?from=order-documents&return=check-and-submit'));
  });
});