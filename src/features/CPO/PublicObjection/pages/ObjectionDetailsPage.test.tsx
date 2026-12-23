import React from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ObjectionDetailsPage from './ObjectionDetailsPage';
import { ObjectionFieldErrors, publicObjectionService } from '../services/publicObjectionService';
import { journeyFixture, renderPage } from '../utils/testUtils';
import type { ObjectionDocument } from '../types/objectionJourney';
import { confirmUpload, getPresignedUrls, uploadFileToS3 } from '../../../../services/s3ApiService';
import { waitForScanResults } from '../../../../utils/fileScanPolling';
import { validateFiles } from '../../../../utils/fileUploadValidation';

const navigateMock = vi.fn();
vi.mock('../../../../components/PageTitle', () => ({ default: () => null }));
vi.mock('../../../../services/s3ApiService', () => ({
  getPresignedUrls: vi.fn(),
  uploadFileToS3: vi.fn(),
  extractUploadEtag: vi.fn().mockResolvedValue('etag'),
  confirmUpload: vi.fn(),
  deleteFileCompletely: vi.fn(),
  deleteDocument: vi.fn(),
}));
vi.mock('../../../../utils/fileScanPolling', () => ({ waitForScanResults: vi.fn() }));
vi.mock('../../../../utils/fileUploadValidation', () => ({
  validateFiles: vi.fn(async (files: File[]) => ({ validFiles: files, errors: [] })),
  getMimeType: (file: File) => file.type,
}));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => navigateMock };
});

const verified = (documents: ObjectionDocument[] = [], objectionDetails = '') =>
  journeyFixture({ emailVerified: true, documents, objectionDetails });
const photos: ObjectionDocument = { fileId: 'file-1', fileName: 'ridge-lane-photos.pdf', status: 'ready' };

describe('ObjectionDetailsPage (SYEIA-2932)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    navigateMock.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it('shows the guidance, keeps saved text and goes on to check your answers', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(verified([], 'Saved text'));
    const save = vi.spyOn(publicObjectionService, 'saveObjectionDetails').mockResolvedValue(verified([], 'Saved text'));
    renderPage(<ObjectionDetailsPage />);

    const textarea = await screen.findByLabelText('Enter the objection');
    await waitFor(() => expect(textarea).toHaveValue('Saved text'));
    expect(screen.getByRole('heading', { level: 1, name: 'Provide the objection' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Read the guidance on objecting to a CPO (opens in a new tab)' }))
      .toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'Read the guidance on objecting to a CPO (opens in a new tab)' }))
      .toHaveClass('govuk-link--no-visited-state');
    expect(screen.getByRole('link', { name: 'Read the guidance on objecting to a CPO (opens in a new tab)' }))
      .toHaveAttribute('href', 'https://www.gov.uk/guidance/compulsory-purchase-and-compensation-guide-1-procedure#objecting-to-a-cpo');
    expect(screen.getByText('Enter the objection')).toHaveClass('govuk-!-margin-bottom-3');
    expect(screen.getByText('You have 3,990 characters remaining')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/object-to-a-cpo/check-your-answers'));
    expect(save).toHaveBeenCalledWith('Saved text');
  });

  it('counts characters over the 4,000 limit', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(verified());
    renderPage(<ObjectionDetailsPage />);

    fireEvent.change(await screen.findByLabelText('Enter the objection'), { target: { value: 'a'.repeat(4002) } });
    expect(screen.getByText('You have 2 characters too many')).toHaveClass('govuk-error-message');
  });

  it('shows the error when there is no text and no document', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(verified());
    vi.spyOn(publicObjectionService, 'saveObjectionDetails').mockRejectedValue(new ObjectionFieldErrors([
      { field: 'objectionDetails', message: 'Enter the details of your objection or upload a supporting document' },
    ]));
    renderPage(<ObjectionDetailsPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
    expect(await screen.findByRole('link', { name: 'Enter the details of your objection or upload a supporting document' }))
      .toHaveAttribute('href', '#objection-details');
    expect(navigateMock).not.toHaveBeenCalled();
  });

  const key = 'CPO/app/APPLICANT_DOCUMENTS/PUBLIC_OBJECTIONS/journey/file-1/ridge-lane-photos.pdf';
  const mockUploadFlow = () => {
    vi.mocked(getPresignedUrls).mockResolvedValue({ urls: [{ s3Key: key, url: `/api/upload/stream/public-objection/${key}` }] });
    vi.mocked(uploadFileToS3).mockResolvedValue(new Response('{}', { status: 200 }));
    vi.mocked(confirmUpload).mockResolvedValue({
      documentId: 'file-1', fileId: 'file-1', fileName: 'ridge-lane-photos.pdf', s3Key: key, bucketName: 'bucket',
      virtualFolder: '', contentType: 'application/pdf', fileSizeBytes: 4, uploadedAt: '', status: 'UPLOADED',
    });
  };
  const scanResult = (scanResult: 'CLEAN' | 'INFECTED') =>
    vi.mocked(waitForScanResults).mockResolvedValue(new Map([['file-1', { fileId: 'file-1', scanStatus: 'COMPLETED', scanResult, virusName: null }]]));

  it('uploads a chosen file with the shared S37 and NWL upload and lists it', async () => {
    const get = vi.spyOn(publicObjectionService, 'get').mockResolvedValueOnce(verified()).mockResolvedValue(verified([photos]));
    mockUploadFlow();
    scanResult('CLEAN');
    renderPage(<ObjectionDetailsPage />);

    const file = new File(['%PDF'], 'ridge-lane-photos.pdf', { type: 'application/pdf' });
    expect(await screen.findByRole('heading', { level: 2, name: 'Upload documents (optional)' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Upload documents (optional)'), { target: { files: [file] } });

    expect(await screen.findByRole('link', { name: 'ridge-lane-photos.pdf' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Documents uploaded' })).toHaveClass('govuk-heading-s');
    expect(screen.getByRole('link', { name: 'Delete ridge-lane-photos.pdf' })).toBeInTheDocument();
    expect(getPresignedUrls).toHaveBeenCalledWith(
      [{ filename: 'ridge-lane-photos.pdf', contentType: 'application/pdf', size: 4 }], undefined, '/api/cpo/public-objection/journey/documents/presigned-url',
    );
    expect(confirmUpload).toHaveBeenCalledWith(expect.objectContaining({ s3Key: key }), '/api/cpo/public-objection/journey/documents/confirm');
    expect(waitForScanResults).toHaveBeenCalledWith(['file-1'], '/api/cpo/public-objection/journey/documents/status');
    expect(get).toHaveBeenCalledTimes(2);
    expect(screen.getByText(/You can upload \.pdf, \.jpg, \.jpeg, \.png, \.msg, \.doc, \.docx, \.xls, and\s+\.xlsx files of up to 25MB each\. Files cannot be password protected\./)).toBeInTheDocument();
    expect(screen.getByLabelText('Upload documents (optional)')).toHaveAttribute('accept', '.pdf,.jpg,.jpeg,.png,.msg,.doc,.docx,.xls,.xlsx');
  });

  it('uploads a file dropped on the drop zone', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValueOnce(verified()).mockResolvedValue(verified([photos]));
    mockUploadFlow();
    scanResult('CLEAN');
    renderPage(<ObjectionDetailsPage />);

    const file = new File(['%PDF'], 'ridge-lane-photos.pdf', { type: 'application/pdf' });
    const dropZone = (await screen.findByText('or drop file')).closest('.gds-upload-dropzone') as HTMLElement;
    fireEvent.drop(dropZone, { dataTransfer: { files: [file] } });

    expect(await screen.findByRole('link', { name: 'ridge-lane-photos.pdf' })).toBeInTheDocument();
  });

  it('shows the shared file validation errors in the error summary, linked to the upload', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(verified());
    vi.mocked(validateFiles).mockResolvedValueOnce({
      validFiles: [],
      errors: [{ fileName: 'map.gif', message: 'The selected file must be a PDF, JPG, JPEG, PNG, MSG, DOC, DOCX, XLS or XLSX' }],
    } as never);
    renderPage(<ObjectionDetailsPage />);

    const file = new File(['gif'], 'map.gif', { type: 'image/gif' });
    fireEvent.change(await screen.findByLabelText('Upload documents (optional)'), { target: { files: [file] } });

    expect(await screen.findByRole('link', { name: 'The selected file must be a PDF, JPG, JPEG, PNG, MSG, DOC, DOCX, XLS or XLSX' }))
      .toHaveAttribute('href', '#file-upload-input');
    expect(getPresignedUrls).not.toHaveBeenCalled();
  });

  it('keeps a file that failed the virus scan in the list so it can be deleted', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(verified());
    mockUploadFlow();
    scanResult('INFECTED');
    renderPage(<ObjectionDetailsPage />);

    const file = new File(['%PDF'], 'ridge-lane-photos.pdf', { type: 'application/pdf' });
    fireEvent.change(await screen.findByLabelText('Upload documents (optional)'), { target: { files: [file] } });

    expect(await screen.findByText('Infected')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Delete ridge-lane-photos.pdf' })).toBeInTheDocument();
    expect(screen.getAllByText(/ridge-lane-photos\.pdf contains a virus/).length).toBeGreaterThan(0);
  });

  it('does not continue while a file is still being scanned', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(verified([], 'Saved text'));
    const save = vi.spyOn(publicObjectionService, 'saveObjectionDetails');
    mockUploadFlow();
    vi.mocked(waitForScanResults).mockReturnValue(new Promise(() => undefined));
    renderPage(<ObjectionDetailsPage />);

    const file = new File(['%PDF'], 'ridge-lane-photos.pdf', { type: 'application/pdf' });
    fireEvent.change(await screen.findByLabelText('Upload documents (optional)'), { target: { files: [file] } });
    await waitFor(() => expect(waitForScanResults).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect((await screen.findAllByText('File scan is in progress. Wait for the scan to finish before continuing.')).length).toBeGreaterThan(0);
    expect(save).not.toHaveBeenCalled();
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it('does not continue while a chosen file is still being checked, before its upload starts', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(verified([], 'Saved text'));
    const save = vi.spyOn(publicObjectionService, 'saveObjectionDetails');
    vi.mocked(validateFiles).mockReturnValueOnce(new Promise(() => undefined) as never);
    renderPage(<ObjectionDetailsPage />);

    const file = new File(['%PDF'], 'ridge-lane-photos.pdf', { type: 'application/pdf' });
    fireEvent.change(await screen.findByLabelText('Upload documents (optional)'), { target: { files: [file] } });
    await waitFor(() => expect(validateFiles).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect((await screen.findAllByText('File scan is in progress. Wait for the scan to finish before continuing.')).length).toBeGreaterThan(0);
    expect(save).not.toHaveBeenCalled();
    expect(getPresignedUrls).not.toHaveBeenCalled();
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it('leaves focus in the text box while scan checks repeat the same rejected-file error', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const documents = [{ ...photos, status: 'rejected' as const }, { fileId: 'file-2', fileName: 'map.pdf', status: 'checking' as const }];
    // Like the API, every check returns new objects.
    const get = vi.spyOn(publicObjectionService, 'get').mockImplementation(async () => verified(documents.map((document) => ({ ...document }))));
    renderPage(<ObjectionDetailsPage />);

    // The first time the error is shown it takes focus, as it should; the repeats after this must not.
    await screen.findByRole('link', { name: /ridge-lane-photos\.pdf contains a virus/ });
    await waitFor(() => expect(document.activeElement).toHaveClass('govuk-error-summary'));
    const textarea = screen.getByLabelText('Enter the objection');
    textarea.focus();
    await act(async () => { await vi.advanceTimersByTimeAsync(3100); });
    await act(async () => { await vi.advanceTimersByTimeAsync(3100); });

    expect(get.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(document.activeElement).toBe(textarea);
  });

  it('lists the journey documents again when an upload fails, so a file the backend kept is shown', async () => {
    const get = vi.spyOn(publicObjectionService, 'get').mockResolvedValueOnce(verified()).mockResolvedValue(verified([{ ...photos, status: 'checking' }]));
    mockUploadFlow();
    vi.mocked(waitForScanResults).mockRejectedValue(new Error('timed out'));
    renderPage(<ObjectionDetailsPage />);

    const file = new File(['%PDF'], 'ridge-lane-photos.pdf', { type: 'application/pdf' });
    fireEvent.change(await screen.findByLabelText('Upload documents (optional)'), { target: { files: [file] } });

    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });

  it('lists a file whose scan timed out here once, as checking, when the backend still has it', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValueOnce(verified()).mockResolvedValue(verified([{ ...photos, status: 'checking' }]));
    mockUploadFlow();
    vi.mocked(waitForScanResults).mockResolvedValue(new Map());
    renderPage(<ObjectionDetailsPage />);

    const file = new File(['%PDF'], 'ridge-lane-photos.pdf', { type: 'application/pdf' });
    fireEvent.change(await screen.findByLabelText('Upload documents (optional)'), { target: { files: [file] } });

    expect(await screen.findByText('Checking for viruses')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(/could not be checked for viruses/)).not.toBeInTheDocument());
    expect(screen.getAllByRole('link', { name: 'Delete ridge-lane-photos.pdf' })).toHaveLength(1);
  });

  it('takes a file whose scan timed out off the page when it is deleted', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(verified());
    const remove = vi.spyOn(publicObjectionService, 'removeDocument').mockResolvedValue(verified());
    mockUploadFlow();
    vi.mocked(waitForScanResults).mockResolvedValue(new Map());
    renderPage(<ObjectionDetailsPage />);

    const file = new File(['%PDF'], 'ridge-lane-photos.pdf', { type: 'application/pdf' });
    fireEvent.change(await screen.findByLabelText('Upload documents (optional)'), { target: { files: [file] } });
    fireEvent.click(await screen.findByRole('link', { name: 'Delete ridge-lane-photos.pdf' }));

    await waitFor(() => expect(remove).toHaveBeenCalledWith('file-1'));
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Delete ridge-lane-photos.pdf' })).not.toBeInTheDocument());
  });

  it('deletes a document', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(verified([photos]));
    const remove = vi.spyOn(publicObjectionService, 'removeDocument').mockResolvedValue(verified());
    renderPage(<ObjectionDetailsPage />);

    fireEvent.click(await screen.findByRole('link', { name: 'Delete ridge-lane-photos.pdf' }));

    await waitFor(() => expect(screen.queryByRole('link', { name: 'ridge-lane-photos.pdf' })).not.toBeInTheDocument());
    expect(remove).toHaveBeenCalledWith('file-1');
  });

  it('keeps a rejected file and its Delete link when the delete fails', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(verified([{ ...photos, status: 'rejected' }]));
    const remove = vi.spyOn(publicObjectionService, 'removeDocument').mockRejectedValue(new Error('Sorry, there is a problem with the service'));
    renderPage(<ObjectionDetailsPage />);

    fireEvent.click(await screen.findByRole('link', { name: 'Delete ridge-lane-photos.pdf' }));

    expect(await screen.findByText('Sorry, there is a problem with the service')).toBeInTheDocument();
    expect(remove).toHaveBeenCalledWith('file-1');
    expect(screen.getByRole('link', { name: 'Delete ridge-lane-photos.pdf' })).toBeInTheDocument();
  });

  it('leaves focus in the text box while the user corrects it, with an upload error also shown', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(verified());
    vi.spyOn(publicObjectionService, 'saveObjectionDetails').mockRejectedValue(new ObjectionFieldErrors([
      { field: 'objectionDetails', message: 'Enter the details of your objection or upload a supporting document' },
    ]));
    vi.mocked(validateFiles).mockResolvedValueOnce({
      validFiles: [],
      errors: [{ fileName: 'map.gif', message: 'The selected file must be a PDF, JPG, JPEG, PNG, MSG, DOC, DOCX, XLS or XLSX' }],
    } as never);
    renderPage(<ObjectionDetailsPage />);

    const file = new File(['gif'], 'map.gif', { type: 'image/gif' });
    fireEvent.change(await screen.findByLabelText('Upload documents (optional)'), { target: { files: [file] } });
    await screen.findByRole('link', { name: 'The selected file must be a PDF, JPG, JPEG, PNG, MSG, DOC, DOCX, XLS or XLSX' });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByRole('link', { name: 'Enter the details of your objection or upload a supporting document' });

    const textarea = screen.getByLabelText('Enter the objection');
    textarea.focus();
    fireEvent.change(textarea, { target: { value: 'T' } });

    await waitFor(() => expect(screen.queryByRole('link', { name: 'Enter the details of your objection or upload a supporting document' })).not.toBeInTheDocument());
    expect(document.activeElement).toBe(textarea);
  });

  it('checks again until the virus scan has finished, then lists a rejected file as failed', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const get = vi.spyOn(publicObjectionService, 'get')
      .mockResolvedValueOnce(verified([{ ...photos, status: 'checking' }]))
      .mockResolvedValue(verified([{ ...photos, status: 'rejected' }]));
    renderPage(<ObjectionDetailsPage />);

    // While the scan runs the file is listed with its status, without a download link.
    expect(await screen.findByText('Checking for viruses')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'ridge-lane-photos.pdf' })).not.toBeInTheDocument();
    await act(async () => { await vi.advanceTimersByTimeAsync(3100); });

    expect(await screen.findByText('Infected')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'ridge-lane-photos.pdf' })).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(2);
  });
});
