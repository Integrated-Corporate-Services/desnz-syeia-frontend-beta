import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import NetworkOperatorContactDetails from './NetworkOperatorContactDetails';

vi.mock('../../../../components/PageTitle', () => ({ default: () => null }));
vi.mock('../../../../context/BreadcrumbContext', () => ({ useBreadcrumb: () => undefined }));
vi.mock('../../../../hooks/useApplication', () => ({
  useApplication: () => ({ application: null, fetchApplication: vi.fn() }),
}));

describe('NetworkOperatorContactDetails', () => {
  it('does not offer save for later and retains continue validation', async () => {
    render(
      <MemoryRouter initialEntries={['/nwl/app-1/network-operator-contact-details']}>
        <Routes>
          <Route path="/nwl/:applicationId/network-operator-contact-details" element={<NetworkOperatorContactDetails />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.queryByRole('button', { name: 'Save for later' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(await screen.findByRole('heading', { name: 'There is a problem' })).toBeInTheDocument();
  });
});
