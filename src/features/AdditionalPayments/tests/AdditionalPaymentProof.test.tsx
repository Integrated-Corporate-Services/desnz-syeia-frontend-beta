import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdditionalPaymentProof from '../components/AdditionalPaymentProof';

const triggerUpload = vi.fn();

vi.mock('../hooks/useSavedAdditionalEvidence', () => ({ useSavedAdditionalEvidence: vi.fn() }));

vi.mock('../../Payments/components/ProofOfPaymentFields', () => ({
  FILE_UPLOAD_SECTION_ID: 'proof-file-upload',
  TRANSACTION_NUMBER_FIELD_ID: 'proof-transaction-number',
  default: ({ proof }: { proof: { fileUploadRef: { current: unknown } } }) => {
    proof.fileUploadRef.current = { triggerUpload, isBusy: () => false };
    return null;
  },
}));

const renderProof = () => {
  const onConfirm = vi.fn();
  const onFieldErrorsChange = vi.fn();
  render(
    <MemoryRouter>
      <AdditionalPaymentProof
        applicationId="app-1"
        requestId="req-1"
        attemptId="att-1"
        busy={false}
        summaryPath="/nwl/app-1/application-summary"
        onConfirm={onConfirm}
        onFieldErrorsChange={onFieldErrorsChange}
      />
    </MemoryRouter>
  );
  return { onConfirm, onFieldErrorsChange };
};

describe('AdditionalPaymentProof', () => {
  beforeEach(() => {
    triggerUpload.mockReset();
  });

  it('does not confirm the payment while a file has failed its virus scan', async () => {
    triggerUpload.mockResolvedValue({ uploadedFiles: [], applicationDocuments: [], scanErrors: ['The selected file contains a virus'] });
    const { onConfirm, onFieldErrorsChange } = renderProof();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm payment' }));

    await waitFor(() =>
      expect(onFieldErrorsChange).toHaveBeenLastCalledWith([
        { fieldId: 'proof-file-upload', message: 'The selected file contains a virus' },
      ])
    );
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('confirms the payment when every file is clean', async () => {
    triggerUpload.mockResolvedValue({ uploadedFiles: [], applicationDocuments: [], scanErrors: [] });
    const { onConfirm } = renderProof();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm payment' }));

    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('att-1', undefined));
  });
});
