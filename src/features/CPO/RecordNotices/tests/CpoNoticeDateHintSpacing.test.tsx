import React from 'react';
import { render, screen } from '@testing-library/react';
import { BreadcrumbProvider } from '../../../../context/BreadcrumbContext';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NoticesResponse } from '../types/notices';
import { cpoNoticesService } from '../services/cpoNoticesService';
import CpoNoticeSitePage from '../pages/CpoNoticeSitePage';
import CpoNoticePeoplePage from '../pages/CpoNoticePeoplePage';

vi.mock('../../../../components/PageTitle', () => ({ default: () => null }));
vi.mock('../../../../components/FileUpload', async () => {
  const react = await import('react');
  return { default: react.forwardRef(() => <input id="file-upload-input" type="file" />) };
});

const response: NoticesResponse = { reference: 'CPO00001', objectionsEmail: '', finalObjectionDate: null, documents: [], record: {} };

describe('Public Notices date hint spacing', () => {
  beforeEach(() => {
    vi.spyOn(cpoNoticesService, 'get').mockResolvedValue(response);
  });
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['site', CpoNoticeSitePage],
    ['people', CpoNoticePeoplePage],
  ])('adds space between the example date and the date fields on the %s page', async (step, Page) => {
    render(
      <BreadcrumbProvider>
        <MemoryRouter initialEntries={[`/cpo/app/record-notices/${step}`]}>
          <Routes>
            <Route path={`/cpo/:applicationId/record-notices/${step}`} element={<Page />} />
          </Routes>
        </MemoryRouter>
      </BreadcrumbProvider>,
    );
    const hint = await screen.findByText('For example, 27 3 2026');
    expect(hint).toHaveClass('govuk-hint', 'govuk-!-margin-bottom-6');
  });
});