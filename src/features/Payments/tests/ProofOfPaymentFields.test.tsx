import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProofOfPaymentFields from '../components/ProofOfPaymentFields';
import { ProofOfPaymentState, useProofOfPayment } from '../hooks/useProofOfPayment';

interface MockUploadProps {
  category: string;
  subCategory?: string;
  prefix: string;
  uploadEndpoints?: { presignedUrl: string; confirm: string };
}

let uploadProps: MockUploadProps | null = null;
let uploadBusy = false;

vi.mock('../../../components/FileUpload', async () => {
  const ReactModule = await import('react');
  return {
    default: ReactModule.forwardRef((props: MockUploadProps, ref) => {
      uploadProps = props;
      ReactModule.useImperativeHandle(ref, () => ({
        triggerUpload: async () => ({ uploadedFiles: [], applicationDocuments: [], scanErrors: [] }),
        getPendingFiles: () => [],
        isBusy: () => uploadBusy,
      }));
      return <div data-testid="file-upload" />;
    }),
  };
});

let proofRef: ProofOfPaymentState | null = null;

const Harness: React.FC = () => {
  const proof = useProofOfPayment();
  proofRef = proof;
  return (
    <ProofOfPaymentFields
      proof={proof}
      applicationId="application-1"
      category="ADDITIONAL_PAYMENT_PROOF"
      subCategory="request-1"
      prefix="application-1/ADDITIONAL_PAYMENTS/request-1/ADDITIONAL_PAYMENT_PROOF"
      uploadEndpoints={{ presignedUrl: '/presigned', confirm: '/confirm' }}
    />
  );
};

describe('ProofOfPaymentFields', () => {
  beforeEach(() => {
    uploadProps = null;
    uploadBusy = false;
    proofRef = null;
  });

  it('shows the proof of payment content and passes the upload settings through', () => {
    render(<Harness />);

    expect(screen.getByRole('heading', { level: 1, name: 'Provide proof of payment' })).toBeInTheDocument();
    expect(screen.getByLabelText('Transaction number (optional)')).toBeInTheDocument();
    expect(uploadProps).toMatchObject({
      category: 'ADDITIONAL_PAYMENT_PROOF',
      subCategory: 'request-1',
      prefix: 'application-1/ADDITIONAL_PAYMENTS/request-1/ADDITIONAL_PAYMENT_PROOF',
      uploadEndpoints: { presignedUrl: '/presigned', confirm: '/confirm' },
    });
  });

  it('accepts an empty or valid transaction number', () => {
    render(<Harness />);

    let result: string | null = null;
    act(() => {
      result = proofRef!.validateTransactionNumber();
    });
    expect(result).toBe('');

    fireEvent.change(screen.getByLabelText('Transaction number (optional)'), { target: { value: ' TXN-123 ' } });
    act(() => {
      result = proofRef!.validateTransactionNumber();
    });
    expect(result).toBe('TXN-123');
  });

  it('rejects an invalid transaction number and shows the error next to the field', () => {
    render(<Harness />);

    fireEvent.change(screen.getByLabelText('Transaction number (optional)'), { target: { value: 'bad value!' } });
    let result: string | null = 'unset';
    act(() => {
      result = proofRef!.validateTransactionNumber();
    });

    expect(result).toBeNull();
    expect(document.getElementById('transaction-number-error')).toHaveTextContent(
      'Transaction number must contain only letters, numbers, and hyphens'
    );
  });

  it('blocks submission while a file scan is in progress', () => {
    render(<Harness />);
    uploadBusy = true;

    let blocked = false;
    act(() => {
      blocked = proofRef!.guardScanInProgress();
    });

    expect(blocked).toBe(true);
    expect(document.getElementById('file-upload-error-0')).toHaveTextContent(
      'File scan is in progress. Wait for the scan to finish before continuing.'
    );
  });
});
