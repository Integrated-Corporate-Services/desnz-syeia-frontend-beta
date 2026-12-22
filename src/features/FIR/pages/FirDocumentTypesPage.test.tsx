import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getFurtherInformationRequest } from '../services';
import type { FurtherInformationRequest } from '../types';
import { FirDocumentTypesPage } from './FirDocumentTypesPage';

vi.mock('../../../context/BreadcrumbContext', () => ({ useBreadcrumb: vi.fn() }));
vi.mock('../services', () => ({
  getFurtherInformationRequest: vi.fn(),
  saveFurtherInformationUploadChoice: vi.fn(),
}));

const CPO_TYPES = [
  'Executive summary',
  'The order documents',
  'Statement of reasons and related documents',
  'Newspaper notice',
  'Site notice',
  'Statement of service',
  'Additional documents',
];

const request = (requestedDocumentCategories: string[]): FurtherInformationRequest => ({
  id: 'req-1',
  requestText: 'Please send the documents',
  createdAt: '2026-12-01T00:00:00Z',
  deadlineAt: '2026-12-31',
  status: 'OPEN',
  requestedDocumentCategories,
  desnzRef: 'CPO03009',
} as unknown as FurtherInformationRequest);

const renderAt = async (base: '/cpo' | '/nwl' | '/s-37') => {
  render(
    <MemoryRouter initialEntries={[`${base}/app-1/further-information-requests/req-1/document-types`]}>
      <Routes>
        <Route path={`${base}/:applicationId/further-information-requests/:requestId/document-types`} element={<FirDocumentTypesPage />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByRole('heading', { name: 'Select the type of documents you will provide' });
};

const offeredTypes = () => screen.queryAllByRole('checkbox').map((box) => box.closest('.govuk-checkboxes__item')?.textContent?.trim());

// SYEIA-3009: a CPO request raised in Salesforce has no requested document types; the applicant must still be able to
// choose any CPO type (as NWL does since SYEIA-3018), instead of being shown no options at all.
describe('FirDocumentTypesPage - CPO document types', () => {
  beforeEach(() => vi.clearAllMocks());

  it('offers every CPO document type when the request has no requested types (Salesforce-raised)', async () => {
    vi.mocked(getFurtherInformationRequest).mockResolvedValue(request([]));
    await renderAt('/cpo');

    expect(await screen.findAllByRole('checkbox')).toHaveLength(CPO_TYPES.length);
    expect(offeredTypes()).toEqual(CPO_TYPES);
  });

  it('offers only the requested CPO types when the case officer chose some', async () => {
    vi.mocked(getFurtherInformationRequest).mockResolvedValue(request(['FIR_CPO_ORDER_DOCUMENTS', 'FIR_CPO_SITE_NOTICE']));
    await renderAt('/cpo');

    expect(await screen.findAllByRole('checkbox')).toHaveLength(2);
    expect(offeredTypes()).toEqual(['The order documents', 'Site notice']);
  });

  it('still offers every NWL type for a Salesforce-raised NWL request', async () => {
    vi.mocked(getFurtherInformationRequest).mockResolvedValue(request([]));
    await renderAt('/nwl');

    expect(await screen.findAllByRole('checkbox')).toHaveLength(11);
  });
});
