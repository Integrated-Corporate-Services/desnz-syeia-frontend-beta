import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WorksOverview from './WorksOverview';
import { WORKS_OVERVIEW_VALIDATION_MESSAGES } from '../validations';
import * as worksOverviewApiService from '../../../services/worksOverviewApiService';
import { BreadcrumbProvider } from '../../../context/BreadcrumbContext';

vi.mock('../../../hooks/useGetApplicationId', () => ({
  useGetApplicationId: () => 'test-application-id',
}));

vi.mock('../../../hooks/useAuthUser', () => ({
  useAuthUser: () => ({ user: { user_id: 'user-1' } }),
}));

vi.mock('../../../services/worksOverviewApiService', () => ({
  getWorksOverview: vi.fn().mockResolvedValue(null),
  createWorksOverview: vi.fn(),
  updateWorksOverview: vi.fn(),
}));

vi.mock('../../../components/SkipLink', () => ({
  default: () => null,
}));

vi.mock('../../../components/FileUpload', () => ({
  default: React.forwardRef(() => <div data-testid="file-upload" />),
}));

const renderPage = () =>
  render(
    <BreadcrumbProvider>
      <MemoryRouter initialEntries={['/s-37/test-application-id/works-overview']}>
        <Routes>
          <Route path="/s-37/:applicationId/works-overview" element={<WorksOverview />} />
          <Route path="/s-37/:applicationId/task-list" element={<h1>Task list</h1>} />
        </Routes>
      </MemoryRouter>
    </BreadcrumbProvider>
  );

describe('WorksOverview validation clearing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows validation errors when required yes/no fields are empty', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Works Overview' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));

    expect(screen.getByText('There is a problem')).toBeInTheDocument();
    expect(screen.getAllByText(WORKS_OVERVIEW_VALIDATION_MESSAGES.ADDING_OR_REPLACING_POLES_REQUIRED).length).toBeGreaterThan(0);
    expect(worksOverviewApiService.createWorksOverview).not.toHaveBeenCalled();
  });

  it('clears yes/no validation after selecting an option', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Works Overview' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(document.getElementById('addingOrReplacingPoles-error')).toBeInTheDocument();

    fireEvent.click(document.getElementById('addingOrReplacingPoles-no')!);

    expect(document.getElementById('addingOrReplacingPoles-error')).not.toBeInTheDocument();
    expect(document.querySelector('a[href="#addingOrReplacingPoles"]')).not.toBeInTheDocument();
  });

  it('clears conditional field errors when selecting no', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Works Overview' })).toBeInTheDocument();

    fireEvent.click(document.getElementById('addingOrReplacingPoles-yes')!);
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));

    expect(document.getElementById('poleMaterial-error')).toBeInTheDocument();

    fireEvent.click(document.getElementById('addingOrReplacingPoles-no')!);

    expect(document.getElementById('poleMaterial-error')).not.toBeInTheDocument();
    expect(document.querySelector('a[href="#poleMaterial"]')).not.toBeInTheDocument();
  });

  it('keeps other field errors when clearing one yes/no field', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Works Overview' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));

    expect(document.getElementById('addingOrReplacingPoles-error')).toBeInTheDocument();
    expect(document.getElementById('addingOrReplacingLines-error')).toBeInTheDocument();

    fireEvent.click(document.getElementById('addingOrReplacingPoles-no')!);

    expect(document.getElementById('addingOrReplacingPoles-error')).not.toBeInTheDocument();
    expect(document.getElementById('addingOrReplacingLines-error')).toBeInTheDocument();
    expect(document.querySelector('a[href="#addingOrReplacingLines"]')).toBeInTheDocument();
  });

  it('saves an empty draft with null unanswered numbers and returns to the task list', async () => {
    vi.mocked(worksOverviewApiService.createWorksOverview).mockResolvedValue({});
    renderPage();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save for later' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Save for later' }));
    await waitFor(() => expect(worksOverviewApiService.createWorksOverview).toHaveBeenCalledWith(expect.objectContaining({
      saveForLater: true,
      worksOverview: expect.objectContaining({ addingOrReplacingPoles: null, polesAdded: null, polesReplaced: null, tallestNewPoleHeight: null }),
    })));
    expect(await screen.findByRole('heading', { name: 'Task list' })).toBeInTheDocument();
  });

  it('does not navigate when a draft save fails', async () => {
    vi.mocked(worksOverviewApiService.createWorksOverview).mockRejectedValue(new Error('Draft save failed'));
    renderPage();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save for later' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Save for later' }));
    expect((await screen.findAllByText('Draft save failed')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: 'Task list' })).not.toBeInTheDocument();
  });

  it('does not overwrite existing data when loading fails', async () => {
    vi.mocked(worksOverviewApiService.getWorksOverview).mockRejectedValueOnce(new Error('Unable to load works'));
    renderPage();
    expect((await screen.findAllByText('Unable to load works')).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Save for later' })).toBeDisabled();
    expect(worksOverviewApiService.createWorksOverview).not.toHaveBeenCalled();
  });

  it('resumes null draft numbers as blank fields rather than zero or a crash', async () => {
    vi.mocked(worksOverviewApiService.getWorksOverview).mockResolvedValueOnce({
      applicationId: 'test-application-id', addingOrReplacingPoles: true,
      polesAdded: null, polesReplaced: null, tallestNewPoleHeight: null,
    });
    renderPage();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save for later' })).toBeEnabled());
    expect(document.getElementById('polesAdded')).toHaveValue('');
    expect(document.getElementById('polesReplaced')).toHaveValue('');
    expect(document.getElementById('tallestNewPoleHeight')).toHaveValue('');
  });
});
