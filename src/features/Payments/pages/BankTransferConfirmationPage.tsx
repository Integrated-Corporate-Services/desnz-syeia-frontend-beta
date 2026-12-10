import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import PageTitle from '../../../components/PageTitle';
import { S37_BASE_URL } from '../../../constants/s37';
import { NWL_BASE_URL } from '../../../constants/nwl';
import { buildBackendUrl } from '../../../utils/apiConfig';
import { getCsrfHeaders } from '../../../utils/csrf';
import { useGetApplicationId } from '../../../hooks/useGetApplicationId';
import { useAuthUser } from '../../../hooks/useAuthUser';
import { createLogger } from '../../../utils/logger';
import { FILE_CATEGORIES } from '../../../constants/fileCategoryConstants';
import { fetchFeeTotal, fetchInvoiceNumber, fetchPaymentProofDocuments } from '../services/paymentDetailsService';
import { useBreadcrumb } from '../../../context/BreadcrumbContext';
import { useProofOfPayment } from '../hooks/useProofOfPayment';
import ProofOfPaymentFields, { FILE_UPLOAD_SECTION_ID, TRANSACTION_NUMBER_FIELD_ID } from '../components/ProofOfPaymentFields';

const logger = createLogger('BankTransferConfirmationPage');

const focusErrorSummary = () => {
  setTimeout(() => {
    const errorSummary = document.querySelector('.govuk-error-summary');
    if (errorSummary) {
      (errorSummary as HTMLElement).focus?.();
      errorSummary.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, 0);
};

const BankTransferConfirmationPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const applicationId = useGetApplicationId();
  const { user } = useAuthUser();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resolvedInvoiceNumber, setResolvedInvoiceNumber] = useState<string | null>(null);
  const [resolvedTotalAmount, setResolvedTotalAmount] = useState<number | null>(null);

  const onFileValidationErrors = useCallback((errors: string[]) => {
    if (errors.length > 0) {
      focusErrorSummary();
    }
  }, []);
  const proof = useProofOfPayment({ onFileValidationErrors });
  const {
    transactionNumber,
    transactionNumberError,
    fileValidationErrors,
    setFileValidationErrors,
    setUploadedFiles,
    setApplicationDocuments,
    fileUploadRef,
  } = proof;

  const { invoiceNumber, totalAmount } = location.state || {};

  const effectiveInvoiceNumber = useMemo(
    () => invoiceNumber || resolvedInvoiceNumber || sessionStorage.getItem('invoiceNumber') || '',
    [invoiceNumber, resolvedInvoiceNumber]
  );

  const effectiveTotalAmount = useMemo(() => {
    if (typeof totalAmount === 'number' && !Number.isNaN(totalAmount)) {
      return totalAmount;
    }
    if (typeof resolvedTotalAmount === 'number' && !Number.isNaN(resolvedTotalAmount)) {
      return resolvedTotalAmount;
    }
    const storedAmount = sessionStorage.getItem('totalAmount');
    if (storedAmount) {
      const parsed = Number(storedAmount);
      if (!Number.isNaN(parsed)) {
        return parsed;
      }
    }
    return null;
  }, [totalAmount, resolvedTotalAmount]);

  const baseUrl = location.pathname.includes('/nwl/') ? NWL_BASE_URL : S37_BASE_URL;

  useEffect(() => {
    const loadInvoiceAndAmountIfNeeded = async () => {
      if (!applicationId) {
        return;
      }

      if (!invoiceNumber && !resolvedInvoiceNumber) {
        try {
          const invoiceNumberFromApi = await fetchInvoiceNumber(applicationId);
          if (invoiceNumberFromApi) {
            setResolvedInvoiceNumber(invoiceNumberFromApi);
            sessionStorage.setItem('invoiceNumber', invoiceNumberFromApi);
          }
        } catch (err) {
          logger.error('Failed to load invoice status', err);
        }
      } else if (invoiceNumber) {
        sessionStorage.setItem('invoiceNumber', invoiceNumber);
      }

      if (
        (typeof totalAmount !== 'number' || Number.isNaN(totalAmount)) &&
        resolvedTotalAmount == null
      ) {
        try {
          const feeTotal = await fetchFeeTotal(applicationId);
          if (feeTotal != null) {
            setResolvedTotalAmount(feeTotal);
            sessionStorage.setItem('totalAmount', feeTotal.toString());
          }
        } catch (err) {
          logger.error('Failed to load payment amount', err);
        }
      } else if (typeof totalAmount === 'number' && !Number.isNaN(totalAmount)) {
        sessionStorage.setItem('totalAmount', totalAmount.toString());
      }
    };

    loadInvoiceAndAmountIfNeeded();
  }, [applicationId, invoiceNumber, totalAmount, resolvedInvoiceNumber, resolvedTotalAmount]);

  useEffect(() => {
    if (!applicationId) {
      return;
    }

    let isMounted = true;

    const loadExistingProofOfPaymentFiles = async () => {
      try {
        const { uploadedFiles: existingUploadedFiles, applicationDocuments: existingApplicationDocuments } =
          await fetchPaymentProofDocuments(applicationId);

        if (!isMounted) {
          return;
        }

        // Merge (rather than overwrite) in case a file was uploaded via onUploaded
        // while this fetch was still in flight.
        if (existingUploadedFiles.length > 0) {
          setUploadedFiles(prev => {
            const existingIds = new Set(prev.map(f => f.id));
            return [...prev, ...existingUploadedFiles.filter(f => !existingIds.has(f.id))];
          });
        }
        if (existingApplicationDocuments.length > 0) {
          setApplicationDocuments(prev => {
            const existingIds = new Set(prev.map(d => d.documentId));
            return [...prev, ...existingApplicationDocuments.filter(d => !existingIds.has(d.documentId))];
          });
        }
      } catch (err) {
        logger.error('Failed to load existing proof-of-payment documents', err);
      }
    };

    loadExistingProofOfPaymentFiles();

    return () => {
      isMounted = false;
    };
  }, [applicationId, setUploadedFiles, setApplicationDocuments]);

  const handleSubmit = async () => {
    if (proof.guardScanInProgress()) {
      focusErrorSummary();
      return;
    }

    if (proof.validateTransactionNumber() === null) {
      setError('');
      focusErrorSummary();
      return;
    }

    if (!effectiveInvoiceNumber) {
      setError('Invoice number is not available. Please return to Pay and submit and try again.');
      setTimeout(() => {
        const errorSummary = document.querySelector('.govuk-error-summary');
        if (errorSummary) errorSummary.scrollIntoView();
      }, 0);
      return;
    }

    if (effectiveTotalAmount === undefined || effectiveTotalAmount === null) {
      setError('Payment amount is not available. Please return to Pay and submit and try again.');
      setTimeout(() => {
        const errorSummary = document.querySelector('.govuk-error-summary');
        if (errorSummary) errorSummary.scrollIntoView();
      }, 0);
      return;
    }

    // No explicit user confirmation required here — backend saves payment on page load

    setLoading(true);
    setError('');

    try {
      logger.info('Submitting application with bank transfer', {
        applicationId,
        invoiceNumber: effectiveInvoiceNumber,
        transactionNumber
      });

      // If there are pending files in the FileUpload component, trigger upload now
      let uploadedFiles: any[] = [];
      let applicationDocuments: any[] = [];
      if (fileUploadRef.current) {
        const uploadResult = await fileUploadRef.current.triggerUpload();
        if (uploadResult.scanErrors.length > 0) {
          setFileValidationErrors(uploadResult.scanErrors);
          setLoading(false);
          focusErrorSummary();
          return;
        }
        uploadedFiles = uploadResult.uploadedFiles || [];
        applicationDocuments = uploadResult.applicationDocuments || [];
      }

      // Prepare payload including both snake_case and camelCase keys
      const payload: any = {
        // snake_case
        payment_method: 'bank_transfer',
        invoice_number: effectiveInvoiceNumber,
        transaction_number: transactionNumber || null,
        amount: effectiveTotalAmount,
        user_id: user?.user_id || null,
        // camelCase (controller may expect these)
        paymentMethod: 'bank_transfer',
        invoiceNumber: effectiveInvoiceNumber,
        transactionNumber: transactionNumber || null,
        userId: user?.user_id || null,
      };

      if (Array.isArray(uploadedFiles) && uploadedFiles.length > 0) {
        // include both forms for uploaded files
        payload.uploaded_files = uploadedFiles.map((f: any) => ({
          id: f.id,
          storage_provider: f.storage_provider || f.storageProvider || null,
          s3_key: f.s3_key || f.s3Key || null,
          bucket_name: f.bucket_name || f.bucketName || null,
          virtual_folder: f.virtual_folder || f.virtualFolder || null,
          filename: f.filename || f.fileName || null,
          file_content_type: f.file_content_type || f.fileContentType || f.contentType || null,
          file_size_bytes: f.file_size_bytes || f.fileSizeBytes || f.fileSize || null,
          uploaded_at_timestamp: f.uploaded_at_timestamp || f.uploadedAtTimestamp || f.uploadedAt || null
        }));
        payload.uploadedFiles = uploadedFiles.map((f: any) => ({
          id: f.id,
          storageProvider: f.storage_provider || f.storageProvider || null,
          s3Key: f.s3_key || f.s3Key || null,
          bucketName: f.bucket_name || f.bucketName || null,
          virtualFolder: f.virtual_folder || f.virtualFolder || null,
          filename: f.filename || f.fileName || null,
          fileContentType: f.file_content_type || f.fileContentType || f.contentType || null,
          fileSizeBytes: f.file_size_bytes || f.fileSizeBytes || f.fileSize || null,
          uploadedAtTimestamp: f.uploaded_at_timestamp || f.uploadedAtTimestamp || f.uploadedAt || null
        }));
      }

      if (Array.isArray(applicationDocuments) && applicationDocuments.length > 0) {
        payload.application_documents = applicationDocuments.map((d: any) => ({
          document_id: d.document_id || d.documentId || null,
          application_id: d.application_id || d.applicationId || null,
          file_id: d.file_id || d.fileId || null,
          category: d.category || null,
          sub_category: d.sub_category || d.subCategory || null,
          title: d.title || null,
          virtual_folder: d.virtual_folder || d.virtualFolder || null,
          added_by: d.added_by || d.addedBy || null,
          added_at: d.added_at || d.addedAt || null,
          consultation_id: d.consultation_id || d.consultationId || null
        }));
        payload.applicationDocuments = applicationDocuments.map((d: any) => ({
          documentId: d.document_id || d.documentId || null,
          applicationId: d.application_id || d.applicationId || null,
          fileId: d.file_id || d.fileId || null,
          category: d.category || null,
          subCategory: d.sub_category || d.subCategory || null,
          title: d.title || null,
          virtualFolder: d.virtual_folder || d.virtualFolder || null,
          addedBy: d.added_by || d.addedBy || null,
          addedAt: d.added_at || d.addedAt || null,
          consultationId: d.consultation_id || d.consultationId || null
        }));
      }

      const response = await fetch(buildBackendUrl(`/api/application/${applicationId}/save-with-bank-transfer`), {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...getCsrfHeaders(),
        },
        credentials: 'include',
        body: JSON.stringify({ ...payload, action: 'create' }),
      });

      if (!response.ok) {
        const contentType = response.headers.get('content-type');
        let errorMessage = 'Failed to submit application with bank transfer';
        if (contentType?.includes('application/json')) {
          const errorData = await response.json();
          errorMessage = errorData.error || errorData.message || errorMessage;
          logger.error('[BankTransferConfirmationPage] Submission failed:', errorData);
        } else {
          logger.error('[BankTransferConfirmationPage] Non-JSON response:', { status: response.status, statusText: response.statusText });
        }
        throw new Error(errorMessage);
      }

      const result = await response.json();
      logger.info('Application submitted successfully:', result);
      navigate(`${baseUrl}/${applicationId}/bank-transfer-success`, {
        state: {
          invoiceNumber: effectiveInvoiceNumber,
          totalAmount: effectiveTotalAmount,
          desnz_ref: result.desnz_ref || result.desnzReference,
          transactionNumber: transactionNumber.trim() || null,
        }
      });
    } catch (err: any) {
      logger.error('Failed to submit application:', err);
      setError(err.message || 'Failed to submit application');
      setLoading(false);
    }
  };

  const handleBackToTaskList = () => {
    navigate(`${baseUrl}/${applicationId}/task-list`);
  };

  useBreadcrumb(
    <nav className="govuk-breadcrumbs" aria-label="Breadcrumb">
      <ol className="govuk-breadcrumbs__list">
        <li className="govuk-breadcrumbs__list-item">
          <Link className="govuk-breadcrumbs__link" to={`${baseUrl}/${applicationId}/task-list`}>
            Task list
          </Link>
        </li>
        <li className="govuk-breadcrumbs__list-item">
          <Link className="govuk-breadcrumbs__link" to={`${baseUrl}/${applicationId}/payment-method`}>
            Pay and submit
          </Link>
        </li>
      </ol>
    </nav>
  );

  return (
    <>
      <PageTitle title="Provide proof of payment" />
            <div className="govuk-width-container">

        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            {(error || transactionNumberError || fileValidationErrors.length > 0) && (
              <div
                className="govuk-error-summary"
                role="alert"
                aria-labelledby="error-summary-title"
                tabIndex={-1}
                data-module="govuk-error-summary"
              >
                <h2 className="govuk-error-summary__title" id="error-summary-title">
                  There is a problem
                </h2>
                <div className="govuk-error-summary__body">
                  <ul className="govuk-list govuk-error-summary__list">
                    {error && (
                      <li>
                        {error.includes('Invoice number') || error.includes('Payment amount') ? (
                          <a href={`${baseUrl}/${applicationId}/payment-method`}>{error}</a>
                        ) : (
                          <a href={`#${TRANSACTION_NUMBER_FIELD_ID}`}>{error}</a>
                        )}
                      </li>
                    )}
                    {transactionNumberError && (
                      <li>
                        <a href={`#${TRANSACTION_NUMBER_FIELD_ID}`}>{transactionNumberError}</a>
                      </li>
                    )}
                    {fileValidationErrors.map((validationError, index) => (
                      <li key={`file-validation-${index}`}>
                        <a href={`#${FILE_UPLOAD_SECTION_ID}`}>{validationError}</a>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            <ProofOfPaymentFields
              proof={proof}
              applicationId={applicationId}
              category={FILE_CATEGORIES.PAYMENT_PROOF}
              prefix={`${applicationId}/${FILE_CATEGORIES.PAYMENT_PROOF}`}
              addedBy={user?.user_id}
              onFieldChange={() => setError('')}
            />

            <div className={`govuk-form-group ${error ? 'govuk-form-group--error' : ''}`}>
              {/* No user-facing confirmation checkbox — backend-set PROCESSING_PAYMENT on entry */}
            </div>

            <div className="govuk-button-group">
              <button
                type="button"
                className="govuk-button"
                data-module="govuk-button"
                onClick={handleSubmit}
                disabled={loading}
                aria-busy={loading}
              >
                {loading ? 'Submitting...' : 'Submit Application'}
              </button>
              <button
                type="button"
                className="govuk-button govuk-button--secondary"
                data-module="govuk-button"
                onClick={handleBackToTaskList}
                disabled={loading}
              >
                Back to task list
              </button>
            </div>
          </div>
        </div>
          </div>
    </>
  );
};

export default BankTransferConfirmationPage;
