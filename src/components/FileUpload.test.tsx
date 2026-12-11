import React, { createRef } from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import FileUpload, { type FileUploadHandle } from './FileUpload';
import { confirmUpload, extractUploadEtag, getPresignedUrls, uploadFileToS3 } from '../services/s3ApiService';
import { waitForScanResults } from '../utils/fileScanPolling';
import type { UploadedFile } from '../types/fileUpload';

vi.mock('../context/AuthUserContext', () => ({ useAuthUserContext: () => ({ user: { user_id: 'user' } }) }));
vi.mock('../utils/fileUploadValidation', () => ({ validateFiles: async (files: File[]) => ({ validFiles: files, errors: [] }), getMimeType: () => 'application/pdf' }));
vi.mock('../utils/fileScanPolling', () => ({ waitForScanResults: vi.fn() }));
vi.mock('../services/s3ApiService', () => ({ getPresignedUrls: vi.fn(), uploadFileToS3: vi.fn(), extractUploadEtag: vi.fn(), deleteFileCompletely: vi.fn(), deleteDocument: vi.fn(), confirmUpload: vi.fn() }));

it('returns upload-URL failures to the save handler instead of reporting success', async () => {
  vi.mocked(getPresignedUrls).mockRejectedValue(new Error('Maximum 10 files allowed per batch upload'));
  const ref = createRef<FileUploadHandle>();
  const validation = vi.fn();
  const view = render(<FileUpload ref={ref} applicationId="app" category="CPO_NEWSPAPER_NOTICES" onValidationErrors={validation} />);
  fireEvent.change(view.container.querySelector('input[type="file"]')!, { target: { files: [new File(['pdf'], 'notice.pdf', { type: 'application/pdf' })] } });
  await waitFor(() => expect(ref.current?.getPendingFiles()).toHaveLength(1));
  await act(async () => {
    const result = await ref.current!.triggerUpload();
    expect(result.scanErrors).toEqual(['Maximum 10 files allowed per batch upload']);
    expect(result.uploadedFiles).toEqual([]);
  });
  expect(validation).toHaveBeenLastCalledWith(['Maximum 10 files allowed per batch upload']);
});

it.each(['picker', 'drop'])('rejects more files than the page limit through %s', async (method) => {
  const ref = createRef<FileUploadHandle>();
  const validation = vi.fn();
  const view = render(<FileUpload
    ref={ref}
    applicationId="app"
    category="CPO_SITE_NOTICES"
    maxFiles={1}
    maxFilesError="You can upload no more than 1 site notice document."
    onValidationErrors={validation}
  />);
  const files = [
    new File(['one'], 'notice-one.pdf', { type: 'application/pdf' }),
    new File(['two'], 'notice-two.pdf', { type: 'application/pdf' }),
  ];

  if (method === 'picker') {
    fireEvent.change(view.container.querySelector('input[type="file"]')!, { target: { files } });
  } else {
    fireEvent.drop(view.container.querySelector('.gds-upload-dropzone')!, { dataTransfer: { files } });
  }

  await waitFor(() => expect(validation).toHaveBeenLastCalledWith(['You can upload no more than 1 site notice document.']));
  expect(ref.current?.getPendingFiles()).toEqual([]);
});

it('counts documents already uploaded in the category against the page limit', async () => {
  const ref = createRef<FileUploadHandle>();
  const validation = vi.fn();
  const view = render(<FileUpload
    ref={ref}
    applicationId="app"
    category="CPO_SITE_NOTICES"
    maxFiles={1}
    maxFilesError="You can upload no more than 1 site notice document."
    uploadedFiles={[{
      id: 'existing', storageProvider: 'aws_s3', s3Key: '', bucketName: '', virtualFolder: '', filename: 'existing.pdf',
      fileContentType: 'application/pdf', fileSizeBytes: 3, uploadedAtTimestamp: '',
    }]}
    applicationDocuments={[{
      documentId: 'document', applicationId: 'app', fileId: 'existing', category: 'CPO_SITE_NOTICES', addedBy: 'user', addedAt: '',
    }]}
    onValidationErrors={validation}
  />);

  fireEvent.change(view.container.querySelector('input[type="file"]')!, {
    target: { files: [new File(['new'], 'new.pdf', { type: 'application/pdf' })] },
  });

  await waitFor(() => expect(validation).toHaveBeenLastCalledWith(['You can upload no more than 1 site notice document.']));
  expect(ref.current?.getPendingFiles()).toEqual([]);
});
it('hides the maximum files hint when the page asks for it but still enforces the limit', async () => {
  const validation = vi.fn();
  const view = render(<FileUpload
    applicationId="app"
    category="CPO_SITE_NOTICES"
    maxFiles={1}
    maxFilesError="You can upload no more than 1 site notice document."
    showMaxFilesHint={false}
    onValidationErrors={validation}
  />);
  expect(view.queryByText(/You can upload a maximum of 1 file/)).toBeNull();

  fireEvent.change(view.container.querySelector('input[type="file"]')!, {
    target: { files: [new File(['one'], 'one.pdf', { type: 'application/pdf' }), new File(['two'], 'two.pdf', { type: 'application/pdf' })] },
  });
  await waitFor(() => expect(validation).toHaveBeenLastCalledWith(['You can upload no more than 1 site notice document.']));
});

it('shows the maximum files hint by default', () => {
  const view = render(<FileUpload applicationId="app" category="CPO_NEWSPAPER_NOTICES" maxFiles={2} />);
  expect(view.getByText(/You can upload a maximum of 2 files\./)).toBeInTheDocument();
});

const scanning = {
  id: 'file-1', storageProvider: 'aws_s3', s3Key: 'key', bucketName: 'bucket', virtualFolder: '', filename: 'objection.pdf',
  fileContentType: 'application/pdf', fileSizeBytes: 4, uploadedAtTimestamp: '', scanStatus: 'PENDING' as const,
};

it('lists a file still being scanned without a download link when the page handles its own files', () => {
  const view = render(<FileUpload applicationId="app" category="CPO_OBJECTION" uploadedFiles={[scanning]} fileActions={{ download: vi.fn(), delete: vi.fn() }} />);
  expect(view.getByText('Checking for viruses')).toBeInTheDocument();
  expect(view.queryByRole('link', { name: 'objection.pdf' })).not.toBeInTheDocument();
  expect(view.getByRole('link', { name: 'Delete objection.pdf' })).toBeInTheDocument();
});

it('keeps the download link for a file being scanned on S37 and NWL pages', () => {
  const view = render(<FileUpload applicationId="app" category="CPO_SITE_NOTICES" uploadedFiles={[scanning]} />);
  expect(view.getByRole('link', { name: 'objection.pdf' })).toBeInTheDocument();
  expect(view.queryByText('Checking for viruses')).not.toBeInTheDocument();
});

it('runs one delete at a time, so overlapping deletes cannot finish out of order', async () => {
  const clean = (id: string, name: string): UploadedFile => ({ ...scanning, id, filename: name, scanStatus: 'COMPLETED', scanResult: 'CLEAN' });
  let finish: () => void = () => undefined;
  const remove = vi.fn(() => new Promise<void>((resolve) => { finish = resolve; }));
  const view = render(<FileUpload applicationId="app" category="CPO_OBJECTION" uploadedFiles={[clean('a', 'a.pdf'), clean('b', 'b.pdf')]} fileActions={{ download: vi.fn(), delete: remove }} />);

  fireEvent.click(view.getByRole('link', { name: 'Delete a.pdf' }));
  await waitFor(() => expect(view.getByRole('link', { name: 'Delete b.pdf' })).toHaveAttribute('aria-disabled', 'true'));
  fireEvent.click(view.getByRole('link', { name: 'Delete b.pdf' }));
  expect(remove).toHaveBeenCalledTimes(1);

  await act(async () => finish());
  expect(view.getByRole('link', { name: 'Delete b.pdf' })).not.toHaveAttribute('aria-disabled');
  fireEvent.click(view.getByRole('link', { name: 'Delete b.pdf' }));
  expect(remove).toHaveBeenLastCalledWith('b');
});

describe('a file whose virus scan timed out here', () => {
  const TIMED_OUT = 'notice.pdf could not be checked for viruses. Try uploading it again.';
  const listed = (scanStatus?: UploadedFile['scanStatus']): UploadedFile[] => [{
    id: 'file-1', storageProvider: 'aws_s3', s3Key: '', bucketName: '', virtualFolder: '', filename: 'notice.pdf',
    fileContentType: '', fileSizeBytes: 0, uploadedAtTimestamp: '', scanStatus,
  }];

  const uploadWithTimedOutScan = async () => {
    vi.mocked(getPresignedUrls).mockResolvedValue({ urls: [{ s3Key: 'app/notice.pdf', url: 'https://s3.example/put' }] } as never);
    vi.mocked(uploadFileToS3).mockResolvedValue(new Response('{}', { status: 200 }));
    vi.mocked(extractUploadEtag).mockResolvedValue('etag');
    vi.mocked(confirmUpload).mockResolvedValue({
      documentId: 'file-1', fileId: 'file-1', fileName: 'notice.pdf', s3Key: 'app/notice.pdf', bucketName: 'bucket',
      virtualFolder: '', contentType: 'application/pdf', fileSizeBytes: 3, uploadedAt: '', status: 'UPLOADED',
    } as never);
    vi.mocked(waitForScanResults).mockResolvedValue(new Map());
    const validation = vi.fn();
    const props = { applicationId: 'app', category: 'CPO_NEWSPAPER_NOTICES', uploadImmediately: true, onValidationErrors: validation };
    const view = render(<FileUpload {...props} uploadedFiles={[]} />);
    fireEvent.change(view.container.querySelector('input[type="file"]')!, { target: { files: [new File(['pdf'], 'notice.pdf', { type: 'application/pdf' })] } });
    await waitFor(() => expect(validation).toHaveBeenLastCalledWith([TIMED_OUT]));
    return { validation, rerenderWith: (files: UploadedFile[]) => view.rerender(<FileUpload {...props} uploadedFiles={files} />) };
  };

  it('keeps its error when the page lists the file without a scan state (as the CPO notices pages do)', async () => {
    const { validation, rerenderWith } = await uploadWithTimedOutScan();
    rerenderWith(listed());
    await act(async () => undefined);
    expect(validation).toHaveBeenLastCalledWith([TIMED_OUT]);
  });

  it('drops its error when the page lists the file as still being checked (as the public objection journey does)', async () => {
    const { validation, rerenderWith } = await uploadWithTimedOutScan();
    rerenderWith(listed('PENDING'));
    await waitFor(() => expect(validation).toHaveBeenLastCalledWith([]));
  });
});
