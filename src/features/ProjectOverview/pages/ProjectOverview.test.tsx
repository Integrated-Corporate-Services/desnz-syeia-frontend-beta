import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProjectOverview from './ProjectOverview';
import { BreadcrumbProvider } from '../../../context/BreadcrumbContext';

const { saveProject, fetchProjectOverview } = vi.hoisted(() => ({
  saveProject: vi.fn(), fetchProjectOverview: vi.fn(),
}));
vi.mock('../../../hooks/useProjectOverview', () => ({
  useProjectOverview: () => ({ projectOverview: null, saveProject, fetchProjectOverview, loading: false }),
}));
vi.mock('../../../hooks/useGetApplicationId', () => ({ useGetApplicationId: () => 'app-1' }));
vi.mock('../../../hooks/useAuthUser', () => ({ useAuthUser: () => ({ user: { user_id: 'user-1' } }) }));
vi.mock('../../../components/FileUpload', () => ({
  default: React.forwardRef(() => <div data-testid="file-upload" />),
}));

const renderPage = () => render(
  <BreadcrumbProvider>
    <MemoryRouter initialEntries={['/s-37/app-1/project-overview']}>
      <Routes>
        <Route path="/s-37/:applicationId/project-overview" element={<ProjectOverview />} />
        <Route path="/s-37/:applicationId/task-list" element={<h1>Task list</h1>} />
      </Routes>
    </MemoryRouter>
  </BreadcrumbProvider>
);

describe('S37 project drafts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
    Element.prototype.scrollIntoView = vi.fn();
    fetchProjectOverview.mockResolvedValue(true);
    saveProject.mockResolvedValue({ applicationId: 'app-1' });
  });

  it('saves an empty draft and exits only after success', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Save for later' }));
    await waitFor(() => expect(saveProject).toHaveBeenCalledWith(expect.objectContaining({
      applicationId: 'app-1', projectName: '', projectDescription: '', saveForLater: true,
    })));
    expect(await screen.findByRole('heading', { name: 'Task list' })).toBeInTheDocument();
  });

  it('keeps final-save required validation and draft numeric validation', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(saveProject).not.toHaveBeenCalled();
    fireEvent.change(document.getElementById('tallestPoleHeight-inputValue')!, { target: { value: '-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save for later' }));
    expect(saveProject).not.toHaveBeenCalled();
    expect(screen.getByText('There is a problem')).toBeInTheDocument();
  });

  it('does not navigate on a failed draft and enables retry', async () => {
    saveProject.mockRejectedValue(new Error('Draft save failed'));
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Save for later' }));
    expect(await screen.findByText('Draft save failed')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save for later' })).toBeEnabled();
  });
});
