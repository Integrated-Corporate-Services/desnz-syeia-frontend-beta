import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SupportingInfo from './SupportingInfo';
import { BreadcrumbProvider } from '../../../context/BreadcrumbContext';

const saveSupportingInfoMock = vi.fn();

vi.mock('../../../hooks/useAuthUser', () => ({
  useAuthUser: () => ({ user: { user_id: 'user-1' } }),
}));

vi.mock('../../../hooks/useSupportingInfo', () => ({
  useSupportingInfo: () => ({
    supportingInfo: null,
    fetchSupportingInfo: vi.fn().mockResolvedValue(true),
    saveSupportingInfo: saveSupportingInfoMock,
    loading: false,
  }),
}));

vi.mock('../../../components/FileUpload', () => ({
  default: React.forwardRef(() => <div data-testid="file-upload" />),
}));

const renderPage = () =>
  render(
    <BreadcrumbProvider>
      <MemoryRouter initialEntries={['/s-37/test-application-id/supporting-info']}>
        <Routes>
          <Route path="/s-37/:applicationId/supporting-info" element={<SupportingInfo />} />
          <Route path="/s-37/:applicationId/task-list" element={<h1>Task list</h1>} />
        </Routes>
      </MemoryRouter>
    </BreadcrumbProvider>
  );

describe('SupportingInfo validation clearing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
  });

  it('clears wayleaves validation after selecting yes or no', async () => {
    renderPage();

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Supporting information' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(document.getElementById('wayleaves-error')).toBeInTheDocument();

    fireEvent.click(document.getElementById('wayleaves-yes')!);

    expect(document.getElementById('wayleaves-error')).not.toBeInTheDocument();
  });

  it('clears supporting documents validation after selecting an option', async () => {
    renderPage();

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Supporting information' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(document.getElementById('supportingDocs-error')).toBeInTheDocument();

    fireEvent.click(document.getElementById('hasSupportingDocuments-no')!);

    expect(document.getElementById('supportingDocs-error')).not.toBeInTheDocument();
  });

  it('saves an unanswered draft without converting unanswered radios to no', async () => {
    saveSupportingInfoMock.mockResolvedValue({ application_id: 'test-application-id' });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Save for later' }));
    await waitFor(() => expect(saveSupportingInfoMock).toHaveBeenCalledWith(expect.objectContaining({
      saveForLater: true, wayleaves_obtained: null, has_additional_supporting_documents: null,
    })));
    expect(await screen.findByRole('heading', { name: 'Task list' })).toBeInTheDocument();
  });

  it('keeps a failed draft on the page and allows a retry', async () => {
    saveSupportingInfoMock.mockRejectedValue(new Error('Unable to save draft'));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Save for later' }));
    expect(await screen.findByText('Unable to save draft')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Task list' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save for later' })).toBeEnabled();
  });
});
