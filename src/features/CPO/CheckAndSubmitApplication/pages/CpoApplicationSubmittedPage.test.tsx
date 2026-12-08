import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applicationApiService } from '../../../../services/applicationApiService';
import CpoApplicationSubmittedPage from './CpoApplicationSubmittedPage';

vi.mock('../../../../components/PageTitle', () => ({ default: () => null }));
vi.mock('../../../../services/applicationApiService', () => ({ applicationApiService: { getApplicationById: vi.fn() } }));

const renderPage = () => render(<MemoryRouter initialEntries={['/cpo/app/application-submitted']}><Routes>
  <Route path="/cpo/:applicationId/application-submitted" element={<CpoApplicationSubmittedPage />} />
  <Route path="/cpo/:applicationId/check-and-submit" element={<h1>Check your answers</h1>} />
</Routes></MemoryRouter>);

describe('CPO application submitted', () => {
  beforeEach(() => vi.clearAllMocks());

  it('confirms the submission with the DESNZ reference', async () => {
    vi.mocked(applicationApiService.getApplicationById).mockResolvedValue({ type: 'CPO', status: 'SUBMITTED', desnz_ref: 'CPO000001' });
    renderPage();
    expect(await screen.findByRole('heading', { level: 1, name: 'Application submitted' })).toBeInTheDocument();
    expect(screen.getByText('Your application number is', { exact: false })).toHaveTextContent('Your application number isCPO000001');
    expect(screen.getByRole('heading', { level: 2, name: 'What happens next' })).toHaveClass('govuk-heading-s');
    expect(screen.getByText('You will receive an email to confirm your application has been submitted.')).toBeInTheDocument();
    expect(screen.getByText('A case officer will contact you in due course with any follow up actions.')).toBeInTheDocument();
    expect(screen.getByText('You can continue to see any objections received on your application summary.')).toBeInTheDocument();
    const summary = screen.getByRole('link', { name: 'View application summary' });
    expect(summary).toHaveAttribute('href', '/cpo/app/application-summary');
    expect(summary).toHaveClass('govuk-button', 'govuk-button--secondary');
    expect(screen.queryByRole('link', { name: 'Go to your applications' })).not.toBeInTheDocument();
  });

  it('sends a draft back to check your answers', async () => {
    vi.mocked(applicationApiService.getApplicationById).mockResolvedValue({ type: 'CPO', status: 'DRAFT', desnz_ref: 'CPO000001' });
    renderPage();
    expect(await screen.findByRole('heading', { level: 1, name: 'Check your answers' })).toBeInTheDocument();
    expect(screen.queryByText('Application submitted')).not.toBeInTheDocument();
  });

  it('does not confirm the submission when the application cannot be loaded', async () => {
    vi.mocked(applicationApiService.getApplicationById).mockRejectedValue(new Error('offline'));
    renderPage();
    expect(await screen.findByRole('heading', { level: 1, name: 'Check your answers' })).toBeInTheDocument();
    expect(screen.queryByText('Application submitted')).not.toBeInTheDocument();
  });
});
