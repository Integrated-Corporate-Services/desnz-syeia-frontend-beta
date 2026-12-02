import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import { ContactDetailsSummary } from './ContactDetailsSummary';

it('marks the contact summary list so its labels stay on one line', () => {
  render(<MemoryRouter><ContactDetailsSummary
    contactDetails={{ applicantName: 'National Grid', contactName: 'Hannah Martin', address: {}, email: 'hannah@example.com', phone: '0123' }}
    reference="REF-1"
    changeUrl="/cpo/app/applicant-details"
  /></MemoryRouter>);
  const contactLabel = screen.getByText('Applicant contact name');
  expect(contactLabel.closest('dl')).toHaveClass('govuk-summary-list', 'cpo-contact-summary-list');
  expect(screen.getByText("Applicant's reference").closest('dl')).toBe(contactLabel.closest('dl'));
});