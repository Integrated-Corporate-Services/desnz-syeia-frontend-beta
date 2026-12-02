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
  ] as const)('lays out dated uploaded documents and separates them from the upload section on the %s page', async (step, Page) => {
    const category = NOTICE_CATEGORIES[step] as string;
    const documents = step === 'newspapers'
      ? [
        { document_id: 'doc-1', file_id: 'doc-1', category, filename: 'notice-week-1.pdf' },
        { document_id: 'doc-2', file_id: 'doc-2', category, filename: 'notice-week-2.pdf' },
      ]
      : [{ document_id: 'doc-1', file_id: 'doc-1', category, filename: 'notice.pdf' }];
    const record = step === 'newspapers'
      ? { newspapers: { firstDate: '2026-03-27', secondDate: '2026-04-03' } }
      : { [step]: { completionDate: '2026-03-27' } };
    const response: NoticesResponse = {
      reference: 'CPO00001', objectionsEmail: '', finalObjectionDate: null, record, documents,
    };
    vi.spyOn(cpoNoticesService, 'get').mockResolvedValue(response);
    const { container } = render(
      <BreadcrumbProvider>
        <MemoryRouter initialEntries={[`/cpo/app/record-notices/${step}`]}>
          <Routes><Route path={`/cpo/:applicationId/record-notices/${step}`} element={<Page />} /></Routes>
        </MemoryRouter>
      </BreadcrumbProvider>,
    );
    expect(await screen.findByRole('link', { name: documents[0].filename })).toBeInTheDocument();
    const list = container.querySelector('ul.cpo-notice-documents');
    const items = list?.querySelectorAll('.govuk-task-list__item') ?? [];
    expect(items).toHaveLength(documents.length);
    const first = getComputedStyle(items[0]);
    expect(first.display).toBe('grid');
    expect(first.columnGap).toBe('30px');
    expect(first.gridTemplateColumns).toBe('41% minmax(0, 1fr) max-content');
    expect(first.borderTopWidth).toBe('0px');
    const date = items[0].querySelector('.cpo-notice-documents__date');
    expect(date).toHaveTextContent(step === 'newspapers' ? 'Published 27 March 2026' : step === 'people' ? 'Served 27 March 2026' : '27 March 2026');
    expect(getComputedStyle(date!).overflowWrap).toBe('anywhere');
    expect(getComputedStyle(items[0].querySelector('.govuk-task-list__status')!).textAlign).toBe('right');
    if (step === 'newspapers') {
      expect(items[1]).toHaveTextContent('Published 3 April 2026');
      expect(screen.getByRole('link', { name: 'notice-week-2.pdf' })).toBeInTheDocument();
    }
    expect(list?.nextElementSibling).toHaveClass('govuk-section-break', 'govuk-section-break--xl', 'govuk-section-break--visible');
  });
});
