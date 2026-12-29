import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CpoExecutiveSummaryPage from '../pages/CpoExecutiveSummaryPage';
import { cpoExecutiveSummaryService } from '../services/cpoExecutiveSummaryService';
import type { FileUploadProps } from '../../../../components/FileUpload';
import { BreadcrumbProvider, useBreadcrumbContext } from '../../../../context/BreadcrumbContext';
import { deleteDocument } from '../../../../services/s3ApiService';

const navigateMock = vi.fn();
const uploadState = vi.hoisted(() => ({ errors: [] as string[], props: undefined as FileUploadProps | undefined }));
vi.mock('../../../../components/PageTitle', () => ({ default: () => null }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => navigateMock };
});
vi.mock('../../../../components/FileUpload', async () => {
  const actual = await import('react');
  return { default: actual.forwardRef<unknown, FileUploadProps>((props, ref) => {
    uploadState.props = props;
    actual.useImperativeHandle(ref, () => ({
      isBusy: () => false,
      triggerUpload: async () => ({ scanErrors: uploadState.errors, uploadedFiles: [], applicationDocuments: [] }),
    }));
    return <input id="file-upload-input" type="file" aria-label="Upload your executive summary" />;
  }) };
});

vi.mock('../../../../services/s3ApiService', () => ({ deleteDocument: vi.fn().mockResolvedValue(undefined) }));
vi.mock('../../../../utils/s3DownloadUtil', () => ({ downloadS3FileOnSameTab: vi.fn().mockResolvedValue(undefined) }));

const uploadedDocument = { document_id: 'doc-1', file_id: 'file-1', filename: 'summary.docx', s3_key: 'application-id/CPO_EXECUTIVE_SUMMARY/summary.docx' };

const BreadcrumbOutlet = () => {
  const { breadcrumb } = useBreadcrumbContext();
  return <>{breadcrumb}</>;
};
const renderPage = (query = '') => render(
  <BreadcrumbProvider>
    <MemoryRouter initialEntries={[`/cpo/application-id/executive-summary${query}`]}>
      <BreadcrumbOutlet />
      <Routes><Route path="/cpo/:applicationId/executive-summary" element={<CpoExecutiveSummaryPage />} /></Routes>
    </MemoryRouter>
  </BreadcrumbProvider>
);
const ready = () => waitFor(() => expect(screen.getByRole('button', { name: 'Save and continue' })).toBeEnabled());

describe('CPO executive summary', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    uploadState.errors = [];
    vi.mocked(deleteDocument).mockResolvedValue(undefined as never);
    vi.spyOn(cpoExecutiveSummaryService, 'get').mockResolvedValue({ documents: [] });
    vi.spyOn(cpoExecutiveSummaryService, 'save').mockResolvedValue({ documents: [] });
  });

  it('does not continue when the scan fails', async () => {
    uploadState.errors = ['The file could not be checked for viruses'];
    renderPage();
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('could not be checked'));
    expect(cpoExecutiveSummaryService.save).not.toHaveBeenCalled();
  });

  it('does not clear an immediate upload error on Save', async () => {
    renderPage(); await ready();
    act(() => { uploadState.props?.onValidationErrors?.(['Upload service unavailable']); });
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Upload service unavailable');
    expect(cpoExecutiveSummaryService.save).not.toHaveBeenCalled();
  });

  it('shows the reference heading, guidance and task-list Back link', async () => {
    renderPage(); await ready();
    expect(screen.getByRole('heading', { name: 'Provide the executive summary' })).toBeInTheDocument();
    expect(screen.getByText('Executive summary')).toHaveClass('govuk-caption-l');
    expect(screen.getByText(/Use our executive summary template to provide an overview/)).toHaveClass('govuk-body');
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/cpo/application-id/task-list');
    expect(uploadState.props).toMatchObject({ uploadImmediately: true });
  });

  it('returns a saved executive summary directly to its task list', async () => {
    renderPage(); await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/cpo/application-id/task-list'));
    expect(cpoExecutiveSummaryService.save).toHaveBeenCalledWith('application-id', false);
  });

  it('preserves the check-and-submit Back and save destinations', async () => {
    renderPage('?from=check-and-submit'); await ready();
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/cpo/application-id/check-and-submit');
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/cpo/application-id/check-and-submit'));
  });

  it('does not show a Documents uploaded heading when nothing is uploaded', async () => {
    renderPage(); await ready();
    expect(screen.queryByRole('heading', { name: 'Documents uploaded' })).not.toBeInTheDocument();
  });

  it('shows one visible Documents uploaded heading and the file list after upload', async () => {
    vi.mocked(cpoExecutiveSummaryService.get).mockResolvedValue({ documents: [uploadedDocument] } as never);
    renderPage(); await ready();
    const headings = await screen.findAllByRole('heading', { name: 'Documents uploaded' });
    expect(headings).toHaveLength(1);
    expect(headings[0].tagName).toBe('H2');
    expect(headings[0]).toHaveClass('govuk-heading-s');
    expect(screen.getByRole('link', { name: 'summary.docx' })).toBeInTheDocument();
    expect(uploadState.props?.showDocumentsHeading).toBe(false);
  });

  it('deletes an uploaded document from the page list', async () => {
    vi.mocked(cpoExecutiveSummaryService.get).mockResolvedValue({ documents: [uploadedDocument] } as never);
    renderPage(); await ready();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete summary.docx' }));
    await waitFor(() => expect(deleteDocument).toHaveBeenCalledWith('doc-1'));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Documents uploaded' })).not.toBeInTheDocument());
  });

  it('saves for later without a required upload and returns to the task list', async () => {
    renderPage(); await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Save for later' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/cpo/application-id/task-list'));
    expect(cpoExecutiveSummaryService.save).toHaveBeenCalledWith('application-id', true);
  });

  it('shows an error when the template cannot be downloaded', async () => {
    vi.spyOn(cpoExecutiveSummaryService, 'downloadTemplate').mockRejectedValue(new Error('The executive summary template could not be downloaded. Try again.'));
    renderPage(); await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Download executive summary template' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('could not be downloaded'));
  });

  it('disables saving and focuses the error when loading fails', async () => {
    vi.mocked(cpoExecutiveSummaryService.get).mockRejectedValue(new Error('Unable to load'));
    renderPage();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Unable to load'));
    expect(screen.getByRole('button', { name: 'Save and continue' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save for later' })).toBeDisabled();
    expect(cpoExecutiveSummaryService.save).not.toHaveBeenCalled();
  });
});
