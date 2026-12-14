import { useCallback, useEffect, useRef, useState } from 'react';
import type { FileUploadHandle } from '../../../components/FileUpload';
import { isValidTransactionNumber, PAYMENT_ERROR_MESSAGES } from '../../../constants/payment';
import type { ApplicationDocument, UploadedFile } from '../../../types/fileUpload';

const SCAN_MESSAGE_DISPLAY_MS = 6000;

export interface ProofOfPaymentOptions {
  onFileValidationErrors?: (errors: string[]) => void;
}

export function useProofOfPayment({ onFileValidationErrors }: ProofOfPaymentOptions = {}) {
  const [transactionNumber, setTransactionNumber] = useState('');
  const [transactionNumberError, setTransactionNumberError] = useState('');
  const [fileValidationErrors, setFileValidationErrors] = useState<string[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [applicationDocuments, setApplicationDocuments] = useState<ApplicationDocument[]>([]);
  const fileUploadRef = useRef<FileUploadHandle>(null);
  const scanMessageTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (scanMessageTimer.current) clearTimeout(scanMessageTimer.current);
    },
    []
  );

  const changeTransactionNumber = useCallback((value: string) => {
    setTransactionNumber(value);
    setTransactionNumberError('');
  }, []);

  const handleFileValidationErrors = useCallback(
    (errors: string[]) => {
      setFileValidationErrors(errors);
      onFileValidationErrors?.(errors);
    },
    [onFileValidationErrors]
  );

  const handleUploaded = useCallback((newUploadedFiles: UploadedFile[], newDocuments: ApplicationDocument[]) => {
    if (newUploadedFiles.length === 0 && newDocuments.length === 0) {
      return;
    }
    setUploadedFiles((prev) => [...prev, ...newUploadedFiles]);
    setApplicationDocuments((prev) => [...prev, ...newDocuments]);
  }, []);

  const restoreSavedFiles = useCallback((savedFiles: UploadedFile[], savedDocuments: ApplicationDocument[]) => {
    setUploadedFiles((prev) => {
      const known = new Set(prev.map((file) => file.id));
      return [...prev, ...savedFiles.filter((file) => !known.has(file.id))];
    });
    setApplicationDocuments((prev) => {
      const known = new Set(prev.map((document) => document.documentId));
      return [...prev, ...savedDocuments.filter((document) => !known.has(document.documentId))];
    });
  }, []);

  const handleDeleteFile = useCallback((fileId: string) => {
    setFileValidationErrors([]);
    setUploadedFiles((prev) => prev.filter((file) => file.id !== fileId));
    setApplicationDocuments((prev) => prev.filter((doc) => doc.fileId !== fileId));
  }, []);

  const guardScanInProgress = useCallback((): boolean => {
    if (!fileUploadRef.current?.isBusy()) {
      return false;
    }
    const message = PAYMENT_ERROR_MESSAGES.FILE_SCAN_IN_PROGRESS;
    setFileValidationErrors([message]);
    if (scanMessageTimer.current) clearTimeout(scanMessageTimer.current);
    scanMessageTimer.current = setTimeout(() => {
      setFileValidationErrors((prev) => (prev.length === 1 && prev[0] === message ? [] : prev));
    }, SCAN_MESSAGE_DISPLAY_MS);
    return true;
  }, []);

  const validateTransactionNumber = useCallback((): string | null => {
    const trimmed = transactionNumber.trim();
    if (trimmed && !isValidTransactionNumber(trimmed)) {
      setTransactionNumberError(PAYMENT_ERROR_MESSAGES.TRANSACTION_NUMBER_INVALID);
      return null;
    }
    setTransactionNumberError('');
    return trimmed;
  }, [transactionNumber]);

  return {
    transactionNumber,
    changeTransactionNumber,
    transactionNumberError,
    fileValidationErrors,
    setFileValidationErrors,
    handleFileValidationErrors,
    uploadedFiles,
    setUploadedFiles,
    applicationDocuments,
    setApplicationDocuments,
    handleUploaded,
    restoreSavedFiles,
    handleDeleteFile,
    fileUploadRef,
    guardScanInProgress,
    validateTransactionNumber,
  };
}

export type ProofOfPaymentState = ReturnType<typeof useProofOfPayment>;
