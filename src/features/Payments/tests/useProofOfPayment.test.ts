import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ApplicationDocument, UploadedFile } from '../../../types/fileUpload';
import { useProofOfPayment } from '../hooks/useProofOfPayment';

const file = (id: string): UploadedFile => ({
  id,
  storageProvider: 'S3',
  s3Key: `key/${id}.pdf`,
  bucketName: 'bucket',
  virtualFolder: 'folder',
  filename: `${id}.pdf`,
  fileContentType: 'application/pdf',
  fileSizeBytes: 1024,
  uploadedAtTimestamp: '2026-12-11T10:00:00.000Z',
});

const document = (id: string): ApplicationDocument => ({
  documentId: `doc-${id}`,
  applicationId: 'app-1',
  fileId: id,
  category: 'ADDITIONAL_PAYMENT_PROOF',
  addedBy: 'user-1',
} as ApplicationDocument);

describe('useProofOfPayment.restoreSavedFiles', () => {
  it('adds saved files without duplicating files already on the page', () => {
    const { result } = renderHook(() => useProofOfPayment());
    act(() => result.current.handleUploaded([file('a')], [document('a')]));
    act(() => result.current.restoreSavedFiles([file('a'), file('b')], [document('a'), document('b')]));
    expect(result.current.uploadedFiles.map((f) => f.id)).toEqual(['a', 'b']);
    expect(result.current.applicationDocuments.map((d) => d.documentId)).toEqual(['doc-a', 'doc-b']);
  });

  it('keeps upload errors shown when saved files are restored', () => {
    const { result } = renderHook(() => useProofOfPayment());
    act(() => result.current.handleFileValidationErrors(['The selected file is password protected']));
    act(() => result.current.restoreSavedFiles([file('a')], [document('a')]));
    expect(result.current.fileValidationErrors).toEqual(['The selected file is password protected']);
  });
});
