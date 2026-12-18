import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { FurtherInformationSubmittedPage } from './FurtherInformationSubmittedPage';

vi.mock('../services', () => ({
  getFurtherInformationRequest: vi.fn().mockResolvedValue({ desnzRef: 'REF00001' }),
}));

const renderAt = (base: '/cpo' | '/nwl' | '/s-37') =>
  render(
    <MemoryRouter initialEntries={[`${base}/app-1/further-information-requests/req-1/submitted`]}>
      <Routes>
        <Route path={`${base}/:applicationId/further-information-requests/:requestId/submitted`} element={<FurtherInformationSubmittedPage />} />
      </Routes>
    </MemoryRouter>,
  );

// SYEIA-3009: the confirmation page gives the mailbox of the team that handles the application type.
describe('FurtherInformationSubmittedPage - contact email', () => {
  it.each([
    ['/cpo', 'compulsorypurchaseorders@energysecurity.gov.uk'],
    ['/nwl', 'necessarywayleaves@energysecurity.gov.uk'],
    ['/s-37', 's37consents@energysecurity.gov.uk'],
  ] as const)('%s shows %s', async (base, email) => {
    renderAt(base);

    const link = await screen.findByRole('link', { name: email });
    expect(link).toHaveAttribute('href', `mailto:${email}`);
  });
});
