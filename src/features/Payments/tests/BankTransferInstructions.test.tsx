import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import BankTransferInstructions from '../components/BankTransferInstructions';
import { BANK_DETAILS } from '../../../constants/payment';

const renderInstructions = (overrides: Partial<React.ComponentProps<typeof BankTransferInstructions>> = {}) => {
  const props = {
    paymentReference: 'INV02/NWL00004',
    confirmed: false,
    onConfirmedChange: vi.fn(),
    onContinue: vi.fn(),
    secondaryAction: { label: 'Back to application summary', onClick: vi.fn() },
    ...overrides,
  };
  render(<BankTransferInstructions {...props} />);
  return props;
};

describe('BankTransferInstructions', () => {
  it('shows the bank details with the invoice number as the payment reference', () => {
    renderInstructions();

    expect(screen.getByRole('heading', { level: 1, name: 'Pay by bank transfer' })).toBeInTheDocument();
    expect(screen.getByText(BANK_DETAILS.ACCOUNT_NAME, { exact: false })).toBeInTheDocument();
    expect(screen.getByText(BANK_DETAILS.SORT_CODE, { exact: false })).toBeInTheDocument();
    expect(screen.getByText(BANK_DETAILS.ACCOUNT_NUMBER, { exact: false })).toBeInTheDocument();
    expect(screen.getByText('INV02/NWL00004', { exact: false })).toBeInTheDocument();
  });

  it('shows Loading... while the payment reference is not known', () => {
    renderInstructions({ paymentReference: '' });

    expect(screen.getByText('Loading...', { exact: false })).toBeInTheDocument();
  });

  it('reports checkbox changes and the two actions', () => {
    const props = renderInstructions();

    fireEvent.click(screen.getByLabelText('I confirm I want to pay by bank transfer'));
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back to application summary' }));

    expect(props.onConfirmedChange).toHaveBeenCalledWith(true);
    expect(props.onContinue).toHaveBeenCalledTimes(1);
    expect(props.secondaryAction.onClick).toHaveBeenCalledTimes(1);
  });

  it('links the inline error to the checkbox', () => {
    renderInstructions({ error: 'You must confirm you want to pay by bank transfer' });

    const checkbox = screen.getByLabelText('I confirm I want to pay by bank transfer');
    expect(checkbox).toHaveAttribute('aria-describedby', 'confirm-bank-transfer-error');
    expect(document.getElementById('confirm-bank-transfer-error')).toHaveTextContent(
      'You must confirm you want to pay by bank transfer'
    );
  });
});
