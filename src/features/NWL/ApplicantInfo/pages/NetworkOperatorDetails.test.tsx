import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import NetworkOperatorDetails from './NetworkOperatorDetails';

const mocks = vi.hoisted(() => ({
  fetchApplication: vi.fn().mockResolvedValue(undefined),
  saveNetworkOperator: vi.fn(),
  updateProgress: vi.fn(),
  application: {
    application_id: 'app-1',
    type: 'NWL',
    application_party: { organisation_id: 'org-1', organisation_name: 'Network operator' },
  },
  coordinators: [{
    organisation_id: 'org-1',
    person_id: 'person-1',
    first_name: 'Alex',
    last_name: 'Smith',
  }],
}));

vi.mock('../../../../components/PageTitle', () => ({ default: () => null }));
vi.mock('../../../../context/BreadcrumbContext', () => ({ useBreadcrumb: () => undefined }));
vi.mock('../../../../context/AuthUserContext', () => ({ useAuthUserContext: () => ({ user: null }) }));
vi.mock('../../../../hooks/useApplication', () => ({
  useApplication: () => ({ application: mocks.application, fetchApplication: mocks.fetchApplication }),
}));
vi.mock('../hooks/useRoleBasedNetworkOperators', () => ({
  useRoleBasedNetworkOperators: () => ({ coordinators: mocks.coordinators, loading: false }),
}));
vi.mock('../../hooks/useNWLProgress', () => ({
  useNWLProgress: () => ({ updateProgress: mocks.updateProgress }),
}));
vi.mock('../../../../services/applicationApiService', () => ({
  applicationApiService: { saveNetworkOperator: mocks.saveNetworkOperator },
}));

const renderPage = () => render(
  <MemoryRouter initialEntries={['/nwl/app-1/applicant-details']}>
    <Routes>
      <Route path="/nwl/:applicationId/applicant-details" element={<NetworkOperatorDetails />} />
      <Route path="/nwl/:applicationId/network-operator-contact-details" element={<p>Contact details destination</p>} />
    </Routes>
  </MemoryRouter>
);

describe('NetworkOperatorDetails', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.saveNetworkOperator.mockResolvedValue({ application: mocks.application });
    mocks.updateProgress.mockResolvedValue(undefined);
  });

  it('does not offer save for later and retains continue validation', () => {
    renderPage();

    expect(screen.queryByRole('button', { name: /save for later/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('alert')).toHaveTextContent('contact name');
    expect(mocks.saveNetworkOperator).not.toHaveBeenCalled();
  });

  it('continues to save applicant details and navigate to contact details', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('combobox', { name: /applicant contact name/i }));
    fireEvent.click(screen.getByRole('option', { name: 'Alex Smith' }));
    fireEvent.change(screen.getByLabelText("Applicant's reference (optional)"), { target: { value: 'REF-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    await screen.findByText('Contact details destination');
    expect(mocks.saveNetworkOperator).toHaveBeenCalledWith(expect.objectContaining({
      application_id: 'app-1',
      organisation_id: 'org-1',
      person_id: 'person-1',
      operator_ref: 'REF-1',
    }));
    await waitFor(() => expect(mocks.updateProgress).toHaveBeenCalledWith('Applicant details', 'Completed'));
  });
});
