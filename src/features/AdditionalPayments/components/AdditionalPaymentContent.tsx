import React from 'react';
import InvoiceGeneratingBanner from '../../Payments/components/InvoiceGeneratingBanner';
import { AdditionalPaymentView } from '../utils/additionalPaymentView';
import { useAdditionalPayment } from '../hooks/useAdditionalPayment';
import { ADDITIONAL_PAYMENT_COPY, ADDITIONAL_PAYMENT_TITLES } from '../constants/additionalPayments';
import AdditionalPaymentInvoice from './AdditionalPaymentInvoice';
import AdditionalPaymentMethod from './AdditionalPaymentMethod';
import AdditionalPaymentBankTransfer from './AdditionalPaymentBankTransfer';
import AdditionalPaymentProof from './AdditionalPaymentProof';
import AdditionalPaymentReceipt from './AdditionalPaymentReceipt';
import AdditionalPaymentResult from './AdditionalPaymentResult';

interface AdditionalPaymentContentProps {
  view: AdditionalPaymentView;
  hook: ReturnType<typeof useAdditionalPayment>;
  summaryPath: string;
  invoicePath: string;
  paymentMethodPath: string;
  bankTransferPath: string;
  proofPath: string;
}

const AdditionalPaymentContent: React.FC<AdditionalPaymentContentProps> = ({
  view,
  hook,
  summaryPath,
  paymentMethodPath,
  bankTransferPath,
  proofPath,
}) => {
  const { applicationId, requestId, request, busy, liveAttempt, pending } = hook;

  switch (view) {
    case 'loading':
      return (
        <p className="govuk-body" role="status">
          Loading...
        </p>
      );

    case 'unavailable':
      return (
        <>
          <h1 className="govuk-heading-xl">{ADDITIONAL_PAYMENT_TITLES.UNAVAILABLE}</h1>
          <p className="govuk-body">{ADDITIONAL_PAYMENT_COPY.UNAVAILABLE_BODY}</p>
        </>
      );

    case 'withdrawn':
      return (
        <>
          <h1 className="govuk-heading-xl">{ADDITIONAL_PAYMENT_TITLES.WITHDRAWN}</h1>
          <p className="govuk-body">{ADDITIONAL_PAYMENT_COPY.WITHDRAWN_BODY}</p>
        </>
      );

    case 'receipt':
      return request ? (
        <AdditionalPaymentReceipt
          applicationId={applicationId}
          request={request}
          attempt={liveAttempt}
          summaryPath={summaryPath}
        />
      ) : null;

    case 'generating':
      return <InvoiceGeneratingBanner />;

    case 'invoice':
    case '/invoice':
      return request ? (
        <AdditionalPaymentInvoice
          applicationId={applicationId}
          request={request}
          summaryPath={summaryPath}
          paymentMethodPath={paymentMethodPath}
          busy={busy}
          onGenerateInvoice={hook.handleGenerateInvoice}
        />
      ) : null;

    case '/payment-method':
      return request ? (
        <>
          {pending && (
            <div className="govuk-notification-banner" role="status" aria-label="Payment status">
              <div className="govuk-notification-banner__content">
                <p className="govuk-notification-banner__heading">{ADDITIONAL_PAYMENT_COPY.PENDING_PREVIOUS_PAYMENT_BANNER}</p>
              </div>
            </div>
          )}
          <AdditionalPaymentMethod
            request={request}
            summaryPath={summaryPath}
            bankTransferPath={bankTransferPath}
            busy={busy}
            disabled={pending}
            onPayByCard={hook.handlePayByCard}
            onSelectBankTransfer={hook.handleSelectBankTransfer}
          />
        </>
      ) : null;

    case '/bank-transfer':
      return request ? <AdditionalPaymentBankTransfer request={request} proofPath={proofPath} /> : null;

    case '/proof':
      return (
        <AdditionalPaymentProof
          applicationId={applicationId}
          requestId={requestId}
          attemptId={liveAttempt?.attempt_id ?? null}
          busy={busy}
          onConfirm={hook.handleConfirmBankTransfer}
        />
      );

    case '/result':
      return (
        <AdditionalPaymentResult summaryPath={summaryPath} busy={busy} onRetry={hook.handlePayByCard} />
      );

    case '/processing':
      return request ? (
        <AdditionalPaymentReceipt
          applicationId={applicationId}
          request={request}
          attempt={liveAttempt}
          summaryPath={summaryPath}
        />
      ) : (
        <p className="govuk-body" role="status" aria-live="polite">
          Checking your payment...
        </p>
      );

    default:
      return null;
  }
};

export default AdditionalPaymentContent;
