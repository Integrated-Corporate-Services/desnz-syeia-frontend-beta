import React from 'react';

interface PaymentSummaryRowProps {
  label: string;
  value: React.ReactNode;
}

const PaymentSummaryRow: React.FC<PaymentSummaryRowProps> = ({ label, value }) => (
  <div className="govuk-summary-list__row">
    <dt className="govuk-summary-list__key">{label}</dt>
    <dd className="govuk-summary-list__value">{value}</dd>
  </div>
);

export default PaymentSummaryRow;
