import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BankTransferInstructions from '../../Payments/components/BankTransferInstructions';
import { PAYMENT_ERROR_MESSAGES } from '../../../constants/payment';
import { AdditionalPaymentRequest } from '../services/additionalPaymentsService';
import { ADDITIONAL_PAYMENT_BUTTONS } from '../constants/additionalPayments';

interface AdditionalPaymentBankTransferProps {
  request: AdditionalPaymentRequest;
  proofPath: string;
  summaryPath: string;
  error?: string;
  onErrorChange: (message: string) => void;
}

const AdditionalPaymentBankTransfer: React.FC<AdditionalPaymentBankTransferProps> = ({
  request,
  proofPath,
  summaryPath,
  error,
  onErrorChange,
}) => {
  const navigate = useNavigate();
  const [confirmed, setConfirmed] = useState(false);

  const handleContinue = () => {
    if (!confirmed) {
      onErrorChange(PAYMENT_ERROR_MESSAGES.CONFIRM_BANK_TRANSFER_REQUIRED);
      return;
    }
    navigate(proofPath);
  };

  return (
    <BankTransferInstructions
      paymentReference={request.invoice_number || ''}
      confirmed={confirmed}
      onConfirmedChange={(checked) => {
        setConfirmed(checked);
        onErrorChange('');
      }}
      error={error}
      onContinue={handleContinue}
      secondaryAction={{
        label: ADDITIONAL_PAYMENT_BUTTONS.BACK_TO_APPLICATION_SUMMARY,
        onClick: () => navigate(summaryPath),
      }}
    />
  );
};

export default AdditionalPaymentBankTransfer;
