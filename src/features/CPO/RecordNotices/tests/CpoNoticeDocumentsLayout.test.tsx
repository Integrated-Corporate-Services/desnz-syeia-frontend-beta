import React from 'react';
import { render, screen } from '@testing-library/react';
import { BreadcrumbProvider } from '../../../../context/BreadcrumbContext';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NoticesResponse } from '../types/notices';
import { cpoNoticesService } from '../services/cpoNoticesService';
import { NOTICE_CATEGORIES } from '../constants/noticesConstants';
import CpoNoticeNewspapersPage from '../pages/CpoNoticeNewspapersPage';
import CpoNoticeSitePage from '../pages/CpoNoticeSitePage';
import CpoNoticePeoplePage from '../pages/CpoNoticePeoplePage';

vi.mock('../../../../components/PageTitle', () => ({ default: () => null }));
vi.mock('../../../../components/FileUpload', async () => {
  const react = await import('react');
  return { default: react.forwardRef(() => <input id="file-upload-input" type="file" />) };
});

describe('Public Notices documents uploaded layout', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['newspapers', CpoNoticeNewspapersPage],
    ['site', CpoNoticeSitePage],
    ['people', CpoNoticePeoplePage],
  ] as const)('separates the uploaded documents from the upload section on the %s page', async (step, Page) => {
    const response: NoticesResponse = {
      reference: 'CPO00001', objectionsEmail: '', finalObjectionDate: null, record: {},
      documents: [{ document_id: 'doc-1', file_id: 'doc-1', category: NOTICE_CATEGORIES[step] as string, filename: 'notice.pdf' }],
    };
    vi.spyOn(cpoNoticesService, 'get').mockResolvedValue(response);
    const { container } = render(
      <BreadcrumbProvider>
        <MemoryRouter initialEntries={[`/cpo/app/record-notices/${step}`]}>
          <Routes><Route path={`/cpo/:applicationId/record-notices/${step}`} element={<Page />} /></Routes>
        </MemoryRouter>
      </BreadcrumbProvider>,
    );
    expect(await screen.findByRole('link', { name: 'notice.pdf' })).toBeInTheDocument();
    const list = container.querySelector('ul.cpo-notice-documents');
    expect(list?.nextElementSibling).toHaveClass('govuk-section-break', 'govuk-section-break--xl', 'govuk-section-break--visible');
  });
});