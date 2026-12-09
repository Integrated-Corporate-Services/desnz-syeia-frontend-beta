import React, { useRef, useState, useEffect, useImperativeHandle, forwardRef } from "react";
import { downloadS3FileOnSameTab } from "../utils/s3DownloadUtil";
import "../styles/Fileupload.css";
import {
  getPresignedUrls,
  uploadFileToS3,
  extractUploadEtag,
  deleteFileCompletely,
  deleteDocument,
  confirmUpload,
} from "../services/s3ApiService";
import { createLogger } from "../utils/logger";
import { validateFiles, getMimeType } from "../utils/fileUploadValidation";

import { UploadedFile, ApplicationDocument } from "../types/fileUpload";
import { waitForScanResults } from "../utils/fileScanPolling";
import { useAuthUserContext } from "../context/AuthUserContext";
import type { AuthUser } from "../types/auth";

const logger = createLogger('FileUpload');

interface RejectedFile {
  id: string;
  s3Key: string;
  filename: string;
  reason: 'INFECTED' | 'FAILED' | 'PENDING';
  virusName?: string | null;
}


function getRejectedFileMessage(file: RejectedFile): string {
  const displayName = file.filename.split('/').pop() || file.filename;
  return file.reason === 'INFECTED'
    ? `${displayName} contains a virus${file.virusName ? ` (${file.virusName})` : ''} and could not be uploaded. Remove the file and try again.`
    : file.reason === 'PENDING'
      ? `${displayName} is still being checked for viruses. Check its status or remove the file.`
    : `${displayName} could not be checked for viruses. Try uploading it again.`;
}

const UPLOAD_CONCURRENCY = 10;

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function runNext(): Promise<void> {
    const currentIndex = nextIndex++;
    if (currentIndex >= items.length) {
      return;
    }
    results[currentIndex] = await worker(items[currentIndex], currentIndex);
    return runNext();
  }

  const workerCount = Math.min(concurrency, items.length);
  await Promise.all(Array.from({ length: workerCount }, () => runNext()));
  return results;
}

export interface FileUploadProps {
  title?: string;
  prefix?: string;
  uploadedFiles?: UploadedFile[];
  applicationDocuments?: ApplicationDocument[]; // Added: to filter files by category
  onFilesChange?: (files: File[]) => void;
  onRemoveFile?: (idx: number) => void;
  onDeleteFile?: (fileId: string) => void;
  applicationId?: string;
  category?: string;
  subCategory?: string;
  maxFiles?: number;
  maxFilesError?: string;
  showMaxFilesHint?: boolean;
  addedBy?: string;
  consultationId?: string;
  showDocumentsHeading?: boolean;
  showTitle?: boolean;
  titleHeadingLevel?: 'h2' | 'h3' | 'h4';
  hasExternalLabel?: boolean;
  onValidationErrors?: (errors: string[]) => void;
  onUploaded?: (
    uploadedFiles: UploadedFile[],
    applicationDocuments: ApplicationDocument[]
  ) => void;
  uploadImmediately?: boolean; // New prop to control upload timing
  onPendingFilesChange?: (files: File[]) => void; // New prop to notify parent of pending files
  uploadEndpoints?: { presignedUrl: string; confirm: string };
  disabled?: boolean;
  errors?: string[];
  onRemoveUploadedFile?: (fileId: string) => Promise<void>;
  blockOnSelectionErrors?: boolean;
  hideDownloadLinks?: boolean;
}

export interface FileUploadHandle {
  triggerUpload: () => Promise<{
    uploadedFiles: UploadedFile[];
    applicationDocuments: ApplicationDocument[];
    scanErrors: string[];
  }>;
  getPendingFiles: () => File[];
  isBusy: () => boolean;
  clearFailedSelection?: () => void;
}

const FileUpload = forwardRef<FileUploadHandle, FileUploadProps>(({
  title = "Upload a file",
  prefix = "",
  uploadedFiles,
  applicationDocuments,
  onFilesChange,
  onRemoveFile,
  onDeleteFile,
  applicationId,
  category,
  subCategory,
  maxFiles,
  maxFilesError,
  showMaxFilesHint = true,
  addedBy, // eslint-disable-line @typescript-eslint/no-unused-vars
  consultationId,
  showDocumentsHeading = true,
  showTitle = true,
  titleHeadingLevel = 'h2',
  hasExternalLabel = false,
  onValidationErrors,
  onUploaded,
  uploadImmediately = false, // Changed: Wait for "Save and Continue" by default
  onPendingFilesChange,
  uploadEndpoints,
  disabled = false,
  errors = [],
  onRemoveUploadedFile,
  blockOnSelectionErrors = false,
  hideDownloadLinks = false,
}, ref) => {
  // Get user from auth context
  const { user } = useAuthUserContext();
  const userId = (user as AuthUser)?.user_id || "";
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [internalFiles, setInternalFiles] = useState<File[]>([]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]); // New state for files awaiting upload
  const [rejectedFiles, setRejectedFiles] = useState<RejectedFile[]>([]); // Infected/failed-scan files - kept visible so the user can delete them
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [isValidating, setIsValidating] = useState(false);
  const validating = useRef(false);
  const selectionErrors = useRef<string[]>([]);
  const locked = disabled || isScanning || isValidating;

  const onValidationErrorsRef = useRef(onValidationErrors);
  const onPendingFilesChangeRef = useRef(onPendingFilesChange);
  const clearFailedSelection = () => {
    if (validating.current || isScanning) return;
    selectionErrors.current = [];
    onValidationErrorsRef.current?.(rejectedFiles.map(getRejectedFileMessage));
  };

  useEffect(() => {
    onValidationErrorsRef.current = onValidationErrors;
  }, [onValidationErrors]);

  useEffect(() => {
    onPendingFilesChangeRef.current = onPendingFilesChange;
  }, [onPendingFilesChange]);

  const files = internalFiles;

  // Expose methods to parent component via ref
  useImperativeHandle(ref, () => ({
    triggerUpload: async () => {
      if (validating.current) {
        return { uploadedFiles: [], applicationDocuments: [], scanErrors: ['File validation is in progress. Please wait and try again.'] };
      }
      if (blockOnSelectionErrors && selectionErrors.current.length) {
        return { uploadedFiles: [], applicationDocuments: [], scanErrors: selectionErrors.current };
      }
      const staleInfectedFiles: RejectedFile[] = (uploadedFiles || [])
        .filter((f: UploadedFile) => f.scanResult === 'INFECTED')
        .map((f: UploadedFile) => ({ id: f.id, s3Key: f.s3Key, filename: f.filename, reason: 'INFECTED' as const, virusName: f.virusName }));
      const unresolvedRejectedErrors = [...rejectedFiles, ...staleInfectedFiles].map(getRejectedFileMessage);

      if (pendingFiles.length > 0) {
        logger.info('Manually triggering upload for pending files', {
          pendingFilesCount: pendingFiles.length
        });

        const result = await uploadFiles(pendingFiles);
        setPendingFiles([]); // Clear pending files after upload
        if (onPendingFilesChangeRef.current) {
          onPendingFilesChangeRef.current([]);
        }
        return {
          ...result,
          scanErrors: [...unresolvedRejectedErrors, ...result.scanErrors],
        };
      }
      return { uploadedFiles: [], applicationDocuments: [], scanErrors: unresolvedRejectedErrors };
    },
    getPendingFiles: () => pendingFiles,
    isBusy: () => isScanning || validating.current,
    clearFailedSelection,
  }));

  // Notify parent when pending files change
  useEffect(() => {
    if (onPendingFilesChangeRef.current) {
      onPendingFilesChangeRef.current(pendingFiles);
    }
  }, [pendingFiles]);

  useEffect(() => {
    const infectedFiles: RejectedFile[] = (uploadedFiles || [])
      .filter((f: UploadedFile) => f.scanResult === 'INFECTED')
      .map((f: UploadedFile) => ({
        id: f.id,
        s3Key: f.s3Key,
        filename: f.filename,
        reason: 'INFECTED' as const,
        virusName: f.virusName,
      }));

    const retained = rejectedFiles.filter(file => uploadEndpoints || file.reason === 'FAILED');
    const restored = uploadEndpoints ? (uploadedFiles || [])
        .filter(file => file.scanStatus !== 'COMPLETED' || file.scanResult !== 'CLEAN')
        .map(file => ({ id: file.id, s3Key: file.s3Key, filename: file.filename,
          reason: file.scanResult === 'INFECTED' ? 'INFECTED' as const
            : file.scanStatus === 'FAILED' ? 'FAILED' as const : 'PENDING' as const, virusName: file.virusName })) : infectedFiles;
    const rejected = [...retained.filter(file => !restored.some(next => next.id === file.id)), ...restored];
    setRejectedFiles(rejected);
    
    if (onValidationErrorsRef.current) {
      const allErrors = rejected.map(getRejectedFileMessage);
      if (allErrors.length > 0) {
        onValidationErrorsRef.current(allErrors);
      }
    }
  }, [uploadedFiles]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    logger.debug('[FileUpload.tsx][handleFileChange] STARTs');
    if (locked || validating.current || !e.target.files) {
      logger.debug('[FileUpload.tsx][handleFileChange] ENDs');
      return;
    }

    const newFiles = Array.from(e.target.files);
    validating.current = true;
    setIsValidating(true);
    try {

    if (onValidationErrorsRef.current) {
      onValidationErrorsRef.current([]);
    }

    const fileIdsForThisCategory = applicationDocuments
      ?.filter(doc => doc.category === category)
      .map(doc => doc.fileId) || [];

    const uploadedFilesForThisCategory = uploadedFiles?.filter(
      file => fileIdsForThisCategory.includes(file.id)
    ) || [];

    if (maxFiles !== undefined && newFiles.length + uploadedFilesForThisCategory.length + Math.max(files.length, pendingFiles.length) > maxFiles) {
      onValidationErrorsRef.current?.([maxFilesError || `You can upload a maximum of ${maxFiles} files`]);
      e.target.value = '';
      return;
    }

    const uploadedFilesSize = uploadedFilesForThisCategory.reduce((sum, f) => sum + Number(f.fileSizeBytes), 0);

    const pendingFilesSize = pendingFiles.reduce((sum, f) => sum + f.size, 0);

    logger.info('Starting file validation - Per Page Limit', {
      page: prefix,
      category,
      newFilesCount: newFiles.length,
      totalUploadedFiles: uploadedFiles?.length || 0,
      uploadedFilesOnThisCategory: uploadedFilesForThisCategory.length,
      uploadedFilesSizeThisCategory: uploadedFilesSize,
      pendingFilesCount: pendingFiles.length,
      pendingFilesSize,
      totalExistingSize: uploadedFilesSize + pendingFilesSize,
      files: newFiles.map(f => ({ name: f.name, size: f.size, type: f.type }))
    });

    const allExistingFiles = [...uploadedFilesForThisCategory, ...pendingFiles];
    const result = await validateFiles(newFiles, allExistingFiles);
    selectionErrors.current = result.errors.map(error => error.message);

    logger.info('File validation completed', {
      validFilesCount: result.validFiles.length,
      errorsCount: result.errors.length,
      errors: result.errors
    });




    if (result.errors.length > 0) {
      const errorMessages = result.errors.map(error => error.message);
      if (onValidationErrorsRef.current) {
        onValidationErrorsRef.current(errorMessages);
      }
    } else {
      if (onValidationErrorsRef.current) {
        onValidationErrorsRef.current([]);
      }
    }

    if (result.validFiles.length > 0 && result.errors.length === 0) {
      const allFiles = [...files, ...result.validFiles];

      if (onFilesChange) {
        onFilesChange(allFiles);
      } else {
        setInternalFiles(allFiles);
      }

      if (uploadImmediately) {
        setTimeout(() => {
          uploadFiles(result.validFiles);
        }, 0);
      } else {
        // Store files for later upload
        const newPendingFiles = [...pendingFiles, ...result.validFiles];
        setPendingFiles(newPendingFiles);
        logger.info('Files validated and queued for upload on form submission', {
          newFilesCount: result.validFiles.length,
          totalPendingCount: newPendingFiles.length
        });
      }
    }

    e.target.value = "";
    logger.debug('[FileUpload.tsx][handleFileChange] ENDs');
    } catch (error) {
      logger.error('File validation failed', { error });
      selectionErrors.current = ['File validation failed. Remove the selection and try again.'];
      onValidationErrorsRef.current?.(selectionErrors.current);
    } finally { validating.current = false; setIsValidating(false); }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    logger.debug('[FileUpload.tsx][handleDrop] STARTs');
    e.preventDefault();
    if (locked || validating.current) return;

    const droppedFiles = Array.from(e.dataTransfer.files);
    validating.current = true;
    setIsValidating(true);
    try {

    // Immediately clear parent errors when validation starts
    if (onValidationErrorsRef.current) {
      onValidationErrorsRef.current([]);
    }

    const fileIdsForThisCategory = applicationDocuments
      ?.filter(doc => doc.category === category)
      .map(doc => doc.fileId) || [];

    const uploadedFilesForThisCategory = uploadedFiles?.filter(
      file => fileIdsForThisCategory.includes(file.id)
    ) || [];

    if (maxFiles !== undefined && droppedFiles.length + uploadedFilesForThisCategory.length + Math.max(files.length, pendingFiles.length) > maxFiles) {
      onValidationErrorsRef.current?.([maxFilesError || `You can upload a maximum of ${maxFiles} files`]);
      return;
    }

    const uploadedFilesSize = uploadedFilesForThisCategory.reduce((sum, f) => sum + Number(f.fileSizeBytes), 0);
    const pendingFilesSize = pendingFiles.reduce((sum, f) => sum + f.size, 0);

    logger.info('Starting file validation (drop) - Per Page Limit', {
      page: prefix,
      droppedFilesCount: droppedFiles.length,
      uploadedFilesOnThisPage: uploadedFilesForThisCategory.length,
      uploadedFilesSize,
      pendingFilesSize,
      totalExistingSize: uploadedFilesSize + pendingFilesSize
    });

    const allExistingFiles = [...uploadedFilesForThisCategory, ...pendingFiles];
    const result = await validateFiles(droppedFiles, allExistingFiles);
    selectionErrors.current = result.errors.map(error => error.message);

    // Handle validation errors
    if (result.errors.length > 0) {
      const errorMessages = result.errors.map(error => error.message);
      if (onValidationErrorsRef.current) {
        onValidationErrorsRef.current(errorMessages);
      }
    } else {
      if (onValidationErrorsRef.current) {
        onValidationErrorsRef.current([]);
      }
    }

    if (result.validFiles.length > 0 && result.errors.length === 0) {
      const allFiles = [...files, ...result.validFiles];

      if (onFilesChange) {
        onFilesChange(allFiles);
      } else {
        setInternalFiles(allFiles);
      }

      if (uploadImmediately) {
        setTimeout(() => {
          uploadFiles(result.validFiles);
        }, 0);
      } else {
        // Store files for later upload
        const newPendingFiles = [...pendingFiles, ...result.validFiles];
        setPendingFiles(newPendingFiles);
        logger.info('Files dropped, validated and queued for upload on form submission', {
          newFilesCount: result.validFiles.length,
          totalPendingCount: newPendingFiles.length
        });
      }
    }
    logger.debug('[FileUpload.tsx][handleDrop] ENDs');
    } catch (error) {
      logger.error('File validation failed', { error });
      selectionErrors.current = ['File validation failed. Remove the selection and try again.'];
      onValidationErrorsRef.current?.(selectionErrors.current);
    } finally { validating.current = false; setIsValidating(false); }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  // Core upload logic, called instantly after file select/drop
  const uploadFiles = async (uploadFiles: File[]): Promise<{
    uploadedFiles: UploadedFile[];
    applicationDocuments: ApplicationDocument[];
    scanErrors: string[];
  }> => {
    logger.debug('[FileUpload.tsx][uploadFiles] STARTs');

    if (uploadFiles.length === 0) {
      logger.debug('[FileUpload.tsx][uploadFiles] ENDs');
      return { uploadedFiles: [], applicationDocuments: [], scanErrors: [] };
    }
    setIsScanning(true);

    try {
      const fileMetas = uploadFiles.map((f) => ({
        filename: prefix ? `${prefix}/${f.name}` : f.name,
        contentType: getMimeType(f),
        ...(uploadEndpoints ? { size: f.size } : {}),
      }));

      const data = await getPresignedUrls(fileMetas, applicationId, uploadEndpoints?.presignedUrl);

      if (!data.urls || data.urls.length !== uploadFiles.length) {
        logger.error('[FileUpload.tsx][uploadFiles] Presigned URL response count mismatch', {
          expectedCount: uploadFiles.length,
          actualCount: data.urls?.length ?? 0,
        });
        logger.debug('[FileUpload.tsx][uploadFiles] ENDs');
        return {
          uploadedFiles: [],
          applicationDocuments: [],
          scanErrors: ['Failed to upload files. Please try again.'],
        };
      }
      const uploadedFiles: UploadedFile[] = [];
      const applicationDocuments: ApplicationDocument[] = [];
      const scanErrors: string[] = [];
      const newRejectedFiles: RejectedFile[] = [];

      type ConfirmResponse = Awaited<ReturnType<typeof confirmUpload>>;
      interface UploadConfirmOutcome {
        file: File;
        confirmResponse?: ConfirmResponse;
        error?: string;
      }

      const uploadAndConfirm = async (file: File, index: number): Promise<UploadConfirmOutcome> => {
        const urlObj = data.urls[index];
        if (!urlObj.url) {
          logger.warn('Missing presigned upload URL', { fileName: file.name, index });
          return { file, error: `Failed to upload ${file.name}. Please try again.` };
        }

        const phaseStartedAt = Date.now();
        logger.debug('[FileUpload.tsx][uploadFiles] Upload phase starting', {
          fileName: file.name,
          index,
          startedAt: phaseStartedAt,
        });

        try {
          const uploadRes = await uploadFileToS3(urlObj.url, file, getMimeType(file));

          if (!uploadRes.ok) {
            logger.warn('Upload failed', { fileName: file.name, index });
            return { file, error: `Failed to upload ${file.name}. Please try again.` };
          }

          const s3Key = urlObj.s3Key;
          const etag = await extractUploadEtag(uploadRes);

          logger.info('S3 upload successful, calling confirm endpoint', {
            s3Key,
            etag,
            fileName: file.name
          });

          const confirmResponse = await confirmUpload({
            s3Key,
            fileName: file.name,
            contentType: getMimeType(file),
            fileSize: file.size,
            etag: etag || undefined,
            applicationId: applicationId || '',
            category: category || '',
            addedBy: userId,
            subCategory: subCategory,
            consultationId: consultationId
          }, uploadEndpoints?.confirm);

          logger.info('Upload confirmed by server', {
            documentId: confirmResponse.documentId,
            fileId: confirmResponse.fileId,
            s3Key: confirmResponse.s3Key
          });

          logger.debug('[FileUpload.tsx][uploadFiles] Upload phase completed', {
            fileName: file.name,
            index,
            uploadPhaseDurationMs: Date.now() - phaseStartedAt,
          });

          return { file, confirmResponse };
        } catch (err) {
          logger.error('Upload or confirm failed', {
            fileName: file.name,
            error: err
          });
          return { file, error: `Failed to upload ${file.name}. Please try again.` };
        }
      };

      const uploadOutcomes = await mapWithConcurrency(
        uploadFiles,
        UPLOAD_CONCURRENCY,
        uploadAndConfirm
      );

      const confirmedOutcomes = uploadOutcomes.filter(
        (outcome): outcome is UploadConfirmOutcome & { confirmResponse: ConfirmResponse } =>
          !!outcome.confirmResponse
      );

      const failedOutcomes = uploadOutcomes.filter((outcome) => !outcome.confirmResponse);
      if (failedOutcomes.length > 0) {
        failedOutcomes.forEach((outcome) => {
          scanErrors.push(outcome.error || `Failed to upload ${outcome.file.name}. Please try again.`);
        });
        setInternalFiles((prevFiles: File[]) =>
          prevFiles.filter(
            (prevFile) =>
              !failedOutcomes.some(
                (outcome) => outcome.file.name === prevFile.name && outcome.file.size === prevFile.size
              )
          )
        );
      }

      const scanWaitStartedAt = Date.now();
      logger.debug('[FileUpload.tsx][uploadFiles] Scan wait phase starting', {
        fileCount: confirmedOutcomes.length,
        startedAt: scanWaitStartedAt,
      });

      let scanOutcomes: Awaited<ReturnType<typeof waitForScanResults>>;
      try {
        scanOutcomes = await waitForScanResults(
          confirmedOutcomes.map(({ confirmResponse }) => confirmResponse.fileId)
        );
      } catch {
        const unresolvedFiles: UploadedFile[] = [];
        const unresolvedDocuments: ApplicationDocument[] = [];
        for (const { confirmResponse } of confirmedOutcomes) {
          unresolvedFiles.push({
            id: confirmResponse.fileId,
            storageProvider: "aws_s3",
            s3Key: confirmResponse.s3Key,
            bucketName: confirmResponse.bucketName,
            virtualFolder: confirmResponse.virtualFolder,
            filename: confirmResponse.fileName,
            fileContentType: confirmResponse.contentType,
            fileSizeBytes: confirmResponse.fileSizeBytes,
            uploadedAtTimestamp: confirmResponse.uploadedAt,
            scanStatus: 'PENDING',
            scanResult: null,
            virusName: null,
          });
          unresolvedDocuments.push({
            documentId: confirmResponse.documentId,
            applicationId: applicationId || "",
            fileId: confirmResponse.fileId,
            category: category || "",
            subCategory: subCategory || "",
            title: confirmResponse.fileName,
            virtualFolder: confirmResponse.virtualFolder,
            addedBy: userId,
            addedAt: confirmResponse.uploadedAt,
            consultationId: consultationId || undefined,
          });
        }
        const error = 'Could not check the uploaded files for viruses. Check their status or remove them before continuing.';
        setRejectedFiles(prev => [...prev, ...unresolvedFiles.map(file => ({
          id: file.id, s3Key: file.s3Key, filename: file.filename, reason: 'PENDING' as const,
        }))]);
        onValidationErrorsRef.current?.([...scanErrors, error]);
        onUploaded?.(unresolvedFiles, unresolvedDocuments);
        return {
          uploadedFiles: unresolvedFiles,
          applicationDocuments: unresolvedDocuments,
          scanErrors: [...scanErrors, error],
        };
      }

      logger.debug('[FileUpload.tsx][uploadFiles] Scan wait phase completed', {
        fileCount: confirmedOutcomes.length,
        scanWaitDurationMs: Date.now() - scanWaitStartedAt,
      });

      for (const { file, confirmResponse } of confirmedOutcomes) {
        const scanOutcome = scanOutcomes.get(confirmResponse.fileId) ?? {
          fileId: confirmResponse.fileId,
          scanStatus: 'TIMED_OUT' as const,
          scanResult: null,
          virusName: null,
        };

        const uploadedFile: UploadedFile = {
          id: confirmResponse.fileId,
          storageProvider: "aws_s3",
          s3Key: confirmResponse.s3Key,
          bucketName: confirmResponse.bucketName,
          virtualFolder: confirmResponse.virtualFolder,
          filename: confirmResponse.fileName,
          fileContentType: confirmResponse.contentType,
          fileSizeBytes: confirmResponse.fileSizeBytes,
          uploadedAtTimestamp: confirmResponse.uploadedAt,
          scanStatus: scanOutcome.scanStatus === 'TIMED_OUT' ? 'PENDING' : scanOutcome.scanStatus,
          scanResult: scanOutcome.scanResult,
          virusName: scanOutcome.virusName,
        };
        const applicationDocument: ApplicationDocument = {
          documentId: confirmResponse.documentId,
          applicationId: applicationId || "",
          fileId: confirmResponse.fileId,
          category: category || "",
          subCategory: subCategory || "",
          title: confirmResponse.fileName,
          virtualFolder: confirmResponse.virtualFolder,
          addedBy: userId,
          addedAt: confirmResponse.uploadedAt,
          consultationId: consultationId || undefined,
        };
        if (scanOutcome.scanStatus === 'COMPLETED' && scanOutcome.scanResult === 'INFECTED') {
          logger.warn('Uploaded file failed virus scan', {
            fileId: confirmResponse.fileId,
            fileName: confirmResponse.fileName,
            virusName: scanOutcome.virusName,
          });
          const rejectedFile: RejectedFile = {
            id: confirmResponse.fileId,
            s3Key: confirmResponse.s3Key,
            filename: confirmResponse.fileName,
            reason: 'INFECTED',
            virusName: scanOutcome.virusName,
          };
          scanErrors.push(getRejectedFileMessage(rejectedFile));
          newRejectedFiles.push(rejectedFile);
        } else if (scanOutcome.scanStatus !== 'COMPLETED' || scanOutcome.scanResult !== 'CLEAN') {
          logger.warn('Uploaded file scan did not complete', {
            fileName: confirmResponse.fileName,
            scanStatus: scanOutcome.scanStatus,
          });
          const rejectedFile: RejectedFile = {
            id: confirmResponse.fileId,
            s3Key: confirmResponse.s3Key,
            filename: confirmResponse.fileName,
            reason: scanOutcome.scanStatus === 'TIMED_OUT' ? 'PENDING' : 'FAILED',
          };
          scanErrors.push(getRejectedFileMessage(rejectedFile));
          newRejectedFiles.push(rejectedFile);
          if (scanOutcome.scanStatus === 'TIMED_OUT') {
            uploadedFiles.push(uploadedFile);
            applicationDocuments.push(applicationDocument);
          }
        } else {
          uploadedFiles.push(uploadedFile);
          applicationDocuments.push(applicationDocument);
        }

        setInternalFiles((prevFiles: File[]) => {
          const idxToRemove = prevFiles.findIndex(
            (prevFile: File) =>
              prevFile.name === file.name &&
              prevFile.size === file.size
          );
          if (idxToRemove !== -1) {
            return prevFiles.filter(
              (_, idx: number) => idx !== idxToRemove
            );
          }
          return prevFiles;
        });
      }

      if (newRejectedFiles.length > 0) {
        setRejectedFiles((prev) => [...prev, ...newRejectedFiles]);
      }

      if (onValidationErrorsRef.current) {
        onValidationErrorsRef.current(scanErrors);
      }

      if (onUploaded) {
        onUploaded(uploadedFiles, applicationDocuments);
      }
      logger.debug('[FileUpload.tsx][uploadFiles] ENDs');
      return { uploadedFiles, applicationDocuments, scanErrors };
    } catch (err) {
      logger.error('[FileUpload.tsx][uploadFiles] Upload batch failed', { error: err });

      const failedFileKeys = new Set(uploadFiles.map((f) => `${f.name}:${f.size}`));
      setInternalFiles((prevFiles: File[]) =>
        prevFiles.filter((file) => !failedFileKeys.has(`${file.name}:${file.size}`))
      );

      const message = err instanceof Error ? err.message : 'Failed to upload files. Please try again.';
      if (onValidationErrorsRef.current) {
        onValidationErrorsRef.current([message]);
      }

      logger.debug('[FileUpload.tsx][uploadFiles] ENDs');
      return { uploadedFiles: [], applicationDocuments: [], scanErrors: uploadEndpoints ? [message] : [] };
    } finally {
      setIsScanning(false);
    }
  };

  // Handle file deletion from S3
  const handleDeleteFile = async (fileId: string, s3Key: string) => {
    if (locked) return;
    try {
      if (onRemoveUploadedFile) {
        await onRemoveUploadedFile(fileId);
        return;
      }
      if (!applicationId) {
        const msg = 'Application ID is required to delete files';
        onValidationErrors?.([msg]);
        logger.error(msg, { fileId, s3Key });
        return;
      }
      const documentId = applicationDocuments?.find((doc) => doc.fileId === fileId)?.documentId;
      if (documentId) {
        await deleteDocument(documentId);
      } else {
        await deleteFileCompletely(fileId, s3Key, applicationId);
      }
      if (onDeleteFile) {
        onDeleteFile(fileId);
      }

      if (onValidationErrorsRef.current) {
        onValidationErrorsRef.current([]);
      }

    } catch (error) {
      const err = error as Error & { response?: { data?: { error?: string }, status?: number }, status?: number };

      logger.error('File Deletion Error Details:', {
        fileId,
        s3Key,
        errorName: err?.name,
        errorMessage: err?.message,
        errorStatus: err?.status || err?.response?.status,
        errorData: err?.response?.data,
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent,
        url: window.location.href
      });


      const errorMsg = err?.response?.data?.error || err?.message || 'Unknown error occurred';
      logger.error('Failed to delete file completely', {
        fileId,
        s3Key,
        errorMessage: errorMsg,
        error: err
      });
      onValidationErrorsRef.current?.(['Could not remove the file. Please try again.']);
    }
  };

  // Handle deletion of an infected/failed-scan file (same S3+DB delete as a clean file)
  const handleDeleteRejectedFile = async (fileId: string, s3Key: string) => {
    if (locked) return;
    try {
      if (!applicationId) {
        const msg = 'Application ID is required to delete files';
        onValidationErrorsRef.current?.([msg]);
        logger.error(msg, { fileId, s3Key });
        return;
      }
      if (onRemoveUploadedFile) await onRemoveUploadedFile(fileId);
      else await deleteFileCompletely(fileId, s3Key, applicationId);
      setRejectedFiles((prev) => prev.filter((f) => f.id !== fileId));

      if (onValidationErrorsRef.current) {
        onValidationErrorsRef.current([]);
      }
    } catch (error) {
      const err = error as Error;
      logger.error('Failed to delete rejected file', {
        fileId,
        s3Key,
        errorMessage: err?.message,
        error: err,
      });
      onValidationErrorsRef.current?.(['Could not remove the rejected file. Please try again.']);
    }
  };

  const handleRefreshScan = async (file: RejectedFile) => {
    if (locked) return;
    setIsScanning(true);
    try {
      const outcome = (await waitForScanResults([file.id])).get(file.id);
      if (!outcome) throw new Error('The scan status is unavailable.');
      const uploadedFile = uploadedFiles?.find(uploaded => uploaded.id === file.id);
      if (uploadedFile) {
        const updatedFile: UploadedFile = {
          ...uploadedFile,
          scanStatus: outcome.scanStatus === 'TIMED_OUT' ? 'PENDING' : outcome.scanStatus,
          scanResult: outcome.scanResult,
          virusName: outcome.virusName,
        };
        const document = applicationDocuments?.filter(item => item.fileId === file.id) || [];
        onUploaded?.([updatedFile], document);
      }

      if (outcome.scanStatus === 'COMPLETED' && outcome.scanResult === 'CLEAN') {
        setRejectedFiles(current => current.filter(item => item.id !== file.id));
        onValidationErrorsRef.current?.(rejectedFiles.filter(item => item.id !== file.id).map(getRejectedFileMessage));
      } else {
        const updatedRejected: RejectedFile = {
          ...file,
          reason: outcome.scanStatus === 'TIMED_OUT' ? 'PENDING'
            : outcome.scanStatus === 'COMPLETED' && outcome.scanResult === 'INFECTED' ? 'INFECTED' : 'FAILED',
          virusName: outcome.virusName,
        };
        setRejectedFiles(current => current.map(item => item.id === file.id ? updatedRejected : item));
        onValidationErrorsRef.current?.([
          ...rejectedFiles.filter(item => item.id !== file.id).map(getRejectedFileMessage),
          getRejectedFileMessage(updatedRejected),
        ]);
      }
    } catch {
      onValidationErrorsRef.current?.([
        ...rejectedFiles.map(getRejectedFileMessage),
        'Could not refresh the virus scan status. Try again or remove the file.',
      ]);
    } finally {
      setIsScanning(false);
    }
  };

  const TitleHeading = titleHeadingLevel;

  return (
    <div className="gds-upload-container" tabIndex={-1}>
      {/* Documents Uploaded Section - Show uploaded files first */}
      {showDocumentsHeading && Array.isArray(uploadedFiles) && uploadedFiles.length > 0 && (
        <div className="govuk-!-margin-bottom-6">
          <h3 className="govuk-visually-hidden">Documents uploaded</h3>
          <ul className="govuk-task-list">
              {uploadedFiles.filter(file => !uploadEndpoints || file.scanStatus === 'COMPLETED' && file.scanResult === 'CLEAN').map((file: UploadedFile, idx: number) => (
                <li key={file.id} className="govuk-task-list__item">
                  <span className="govuk-task-list__name-and-hint">
                    {hideDownloadLinks ? <span>{file.filename.split('/').pop()}</span> : <a
                      href="#"
                      className="govuk-link"
                      onClick={async (e) => {
                        e.preventDefault();
                        if (file.s3Key) {
                          try {
                            const documentId = applicationDocuments?.find((doc) => doc.fileId === file.id)?.documentId;
                            await downloadS3FileOnSameTab(file.s3Key, file.id, applicationId, documentId);
                          } catch (error) {
                            logger.error('Failed to download file', {
                              s3Key: file.s3Key,
                              filename: file.filename,
                              error
                            });
                          }
                        }
                      }}
                    >
                      {file.filename ? file.filename.split("/").pop() : ""}
                    </a>}
                  </span>
                  <span className="govuk-task-list__status">
                    <a
                      href="#"
                      className="govuk-link"
                      aria-disabled={locked}
                      onClick={async (e) => {
                        e.preventDefault();
                        if (locked) return;
                        if (onRemoveUploadedFile) { await handleDeleteFile(file.id, file.s3Key); return; }
                        if (onDeleteFile) {
                          await handleDeleteFile(file.id, file.s3Key);
                        } else if (onRemoveFile) {
                          onRemoveFile(idx);
                        }
                      }}
                    >
                      {uploadEndpoints ? 'Remove' : 'Delete'}<span className="govuk-visually-hidden"> {file.filename ? file.filename.split('/').pop() : 'file'}</span>
                    </a>
                  </span>
                </li>
              ))}
          </ul>
        </div>
      )}

      {rejectedFiles.length > 0 && (
        <div className="govuk-!-margin-bottom-6" role="status" aria-live="polite">
          <h3 className="govuk-visually-hidden">Files that failed the virus scan</h3>
          <ul className="govuk-task-list">
              {rejectedFiles.map((file) => (
                <li key={file.id} className="govuk-task-list__item">
                  <span className="govuk-task-list__name-and-hint">
                    <span>{file.filename ? file.filename.split("/").pop() : ""}</span>
                    <span className="govuk-task-list__hint">
                      {file.reason === 'INFECTED' ? 'Infected' : file.reason === 'PENDING' ? 'Scan pending' : 'Scan failed'}
                    </span>
                  </span>
                  <span className="govuk-task-list__status">
                    {file.reason === 'PENDING' && <a
                      href="#"
                      className="govuk-link"
                      aria-disabled={locked}
                      onClick={async (e) => {
                        e.preventDefault();
                        await handleRefreshScan(file);
                      }}
                    >
                      Check scan status<span className="govuk-visually-hidden"> for {file.filename ? file.filename.split('/').pop() : 'file'}</span>
                    </a>}
                    <a
                      href="#"
                      className="govuk-link"
                      aria-disabled={locked}
                      onClick={async (e) => {
                        e.preventDefault();
                        if (locked) return;
                        await handleDeleteRejectedFile(file.id, file.s3Key);
                      }}
                    >
                      {uploadEndpoints ? 'Remove' : 'Delete'}<span className="govuk-visually-hidden"> {file.filename ? file.filename.split("/").pop() : "file"}</span>
                    </a>
                  </span>
                </li>
              ))}
          </ul>
        </div>
      )}

      {/* Pending Files Section - Show files waiting to be uploaded */}
      {pendingFiles.length > 0 && (
        <div className="govuk-!-margin-bottom-6">
          <h3 className="govuk-visually-hidden">Files to be uploaded</h3>
          <ul className="govuk-task-list">
              {pendingFiles.map((file: File, idx: number) => (
                <li key={`pending-${idx}`} className="govuk-task-list__item">
                  <span className="govuk-task-list__name-and-hint">
                    <a
                      href="#"
                      className="govuk-link"
                      onClick={(e) => {
                        e.preventDefault();
                        if (locked) return;
                        // Create a blob URL and open in new tab for viewing
                        const blobUrl = URL.createObjectURL(file);
                        const link = document.createElement('a');
                        link.href = blobUrl;
                        link.target = '_blank';
                        link.click();
                        // Clean up the blob URL after a delay
                        setTimeout(() => URL.revokeObjectURL(blobUrl), 100);
                      }}
                    >
                      {file.name}
                    </a>
                  </span>
                  <span className="govuk-task-list__status">
                    <a
                      href="#"
                      className="govuk-link"
                      aria-disabled={locked}
                      onClick={(e) => {
                        e.preventDefault();
                        if (locked) return;
                        const updatedPendingFiles = pendingFiles.filter((_, i) => i !== idx);
                        setPendingFiles(updatedPendingFiles);

                        if (onValidationErrorsRef.current) {
                          onValidationErrorsRef.current([]);
                        }

                        if (onPendingFilesChangeRef.current) {
                          onPendingFilesChangeRef.current(updatedPendingFiles);
                        }
                      }}
                    >
                      Remove<span className="govuk-visually-hidden"> {file.name}</span>
                    </a>
                  </span>
                </li>
              ))}
          </ul>
        </div>
      )}

      {/* File Upload Section - Upload controls appear after uploaded files */}
      {showTitle && (
        <TitleHeading className="govuk-heading-s govuk-!-margin-bottom-2">
          {title}
        </TitleHeading>
      )}
      <p className="govuk-hint govuk-!-margin-bottom-4">
        You can upload .pdf, .jpg, .jpeg, .png, .msg, .doc, .docx, .xls, and
        .xlsx files of up to 25MB each. Files cannot be password protected.
        {showMaxFilesHint && maxFiles !== undefined && ` You can upload a maximum of ${maxFiles} ${maxFiles === 1 ? 'file' : 'files'}.`}
      </p>
      {errors.length > 0 && <div id="file-upload-error" className="govuk-error-message">{errors.join(' ')}</div>}
      {blockOnSelectionErrors && selectionErrors.current.length > 0 && (
        <button type="button" className="govuk-button govuk-button--secondary" disabled={locked}
          onClick={clearFailedSelection}>
          Clear failed selection
        </button>
      )}

      {isScanning && (
        <div
          className="gds-upload-status govuk-!-margin-bottom-4"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          <span className="gds-upload-spinner" aria-hidden="true"></span>
          <strong className="govuk-body govuk-!-font-weight-bold govuk-!-margin-0">
            Uploading your files and checking them for viruses. This can take a few moments.
          </strong>
        </div>
      )}

      <div
        className={`gds-upload-dropzone${locked ? ' gds-upload-dropzone--disabled' : ''}`}
        aria-disabled={locked}
        onDrop={(e) => {
          if (locked) {
            e.preventDefault();
            return;
          }
          handleDrop(e);
        }}
        onDragOver={(e) => {
          if (locked) {
            e.preventDefault();
            return;
          }
          handleDragOver(e);
        }}
        onClick={() => {
          if (locked) {
            return;
          }
          if (!uploadEndpoints) onValidationErrorsRef.current?.([]);
          fileInputRef.current?.click();
        }}
      >
        {!hasExternalLabel && (
          <label htmlFor="file-upload-input" className="govuk-visually-hidden">
            {title}
          </label>
        )}
        <input
          type="file"
          multiple
          ref={fileInputRef}
          id="file-upload-input"
          className="govuk-visually-hidden"
          onChange={handleFileChange}
          accept=".pdf,.jpg,.jpeg,.png,.msg,.doc,.docx,.xls,.xlsx"
          disabled={locked}
          aria-invalid={errors.length ? true : undefined}
          aria-describedby={errors.length ? 'file-upload-error' : undefined}
        />
        <div className="gds-upload-dropzone-content">
          <span>No file chosen</span>
          <button type="button" className="gds-upload-choose" disabled={locked}>
            {isScanning ? 'Uploading…' : 'Choose file'}
          </button>
          <span>or drop file</span>
        </div>
      </div>
    </div>
  );
});

FileUpload.displayName = 'FileUpload';

export default FileUpload;