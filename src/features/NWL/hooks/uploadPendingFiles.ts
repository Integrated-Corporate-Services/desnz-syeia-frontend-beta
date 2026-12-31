import type { FileUploadHandle } from '../../../components/FileUpload';
import type { ApplicationDocument, UploadedFile } from '../../../types/fileUpload';

const SCAN_IN_PROGRESS = 'File scan is in progress. Wait for the scan to finish before continuing.';
const UPLOAD_FAILED = 'Failed to upload files. Please try again.';

/**
 * Uploads any files still selected, before the page is saved for later.
 * Returns false, after reporting why, when the applicant needs to stay on the page.
 */
export async function uploadPendingFiles(
  upload: FileUploadHandle | null,
  onError: (errors: string[]) => void
): Promise<false | { uploadedFiles: UploadedFile[]; applicationDocuments: ApplicationDocument[] }> {
  const fail = (errors: string[]) => {
    onError(errors);
    window.scrollTo(0, 0);
    return false as const;
  };

  if (!upload) return { uploadedFiles: [], applicationDocuments: [] };
  if (upload.isBusy()) return fail([SCAN_IN_PROGRESS]);

  try {
    const result = await upload.triggerUpload();
    return result.scanErrors.length > 0 ? fail(result.scanErrors) : result;
  } catch {
    return fail([UPLOAD_FAILED]);
  }
}
