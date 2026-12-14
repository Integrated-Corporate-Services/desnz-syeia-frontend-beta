import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

const lookupState = vi.hoisted(() => ({ result: null as Record<string, unknown> | null }));

vi.mock('./SubmittedApplicationsSummary', () => ({ default: () => <div>Submitted applications summary</div> }));
vi.mock('../hooks/useApplicationStatusLookup', () => ({
  useApplicationStatusLookup: () => ({
    reference: '',
    setReference: vi.fn(),
    result: lookupState.result,
    loading: false,
    error: null,
    search: vi.fn(),
  }),
}));

import OperationalTasks from './OperationalTasks';

const LocationProbe: React.FC = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

const renderTasks = (url = '/admin/reporting') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/admin/reporting" element={<OperationalTasks />} />
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>
  );

describe('OperationalTasks migration sub-tab', () => {
  it('shows the Migration sub-tab with its links', () => {
    renderTasks();
    fireEvent.click(screen.getByRole('button', { name: 'Migration' }));
    expect(screen.getByRole('link', { name: 'Start a migration batch' })).toHaveAttribute('href', '/admin/migration/batches/new');
    expect(screen.getByRole('link', { name: 'View migration batches' })).toHaveAttribute('href', '/admin/migration/batches');
    expect(screen.getByLabelText('DESNZ reference or application ID')).toBeInTheDocument();
  });


  it('opens on the Migration sub-tab from ?subTab=migration', () => {
    renderTasks('/admin/reporting?subTab=migration');
    expect(screen.getByRole('heading', { name: 'Find a migrated application' })).toBeInTheDocument();
  });

  it('validates the find form with a focused error summary', async () => {
    renderTasks('/admin/reporting?subTab=migration');
    fireEvent.click(screen.getByRole('button', { name: 'Find application' }));
    const summary = await screen.findByRole('alert');
    expect(screen.getByRole('link', { name: 'Enter a DESNZ reference or application ID' })).toHaveAttribute(
      'href',
      '#migrated-application-reference'
    );
    await waitFor(() => expect(summary).toHaveFocus());
  });

  it('goes to the migrated application page', () => {
    renderTasks('/admin/reporting?subTab=migration');
    fireEvent.change(screen.getByLabelText('DESNZ reference or application ID'), { target: { value: ' NWL-2025-000123 ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Find application' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/migration/applications/NWL-2025-000123');
  });
});

describe('OperationalTasks application summary recovery', () => {
  const lookupResult = (applicationType: string, applicationStatus: string) => ({
    applicationId: 'c691b9ad-8144-447e-8edd-06b6a66b6697',
    desnzRef: `${applicationType}-REF`,
    applicationType,
    applicationStatus,
    startedAt: '2026-10-01T09:00:00Z',
    submittedAt: null,
    documentCount: 0,
    payment: null,
    canVerifyPayment: false,
    applicationSummaryPdf: { generated: false, generatedAt: null },
  });

  const openLookup = () => {
    renderTasks();
    fireEvent.click(screen.getByRole('button', { name: 'One application' }));
  };

  afterEach(() => {
    lookupState.result = null;
  });

  it.each(['NWL', 'S37', 'CPO'])('shows summary recovery for a submitted %s application', (applicationType) => {
    lookupState.result = lookupResult(applicationType, 'SUBMITTED');
    openLookup();
    expect(screen.getByRole('heading', { name: 'Application summary recovery' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generate application summary PDF' })).toBeInTheDocument();
  });

  it.each(['NWL', 'S37', 'CPO'])('hides summary recovery for a DRAFT %s application', (applicationType) => {
    lookupState.result = lookupResult(applicationType, 'DRAFT');
    openLookup();
    expect(screen.queryByRole('heading', { name: 'Application summary recovery' })).not.toBeInTheDocument();
  });

  it('hides summary recovery for an unsupported application type', () => {
    lookupState.result = lookupResult('OTHER', 'SUBMITTED');
    openLookup();
    expect(screen.queryByRole('heading', { name: 'Application summary recovery' })).not.toBeInTheDocument();
  });
});
