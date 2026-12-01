import React from 'react';
import { render, screen } from '@testing-library/react';
import { BreadcrumbProvider } from '../../../../context/BreadcrumbContext';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NoticesResponse } from '../types/notices';
import { cpoNoticesService } from '../services/cpoNoticesService';
import CpoNoticeInspectionPage from '../pages/CpoNoticeInspectionPage';

vi.mock('../../../../components/PageTitle', () => ({ default: () => null }));
// vite.config.js test.css processes cpo.css, so this checks the colour the page's own cpo.css import applies.
const GOVUK_LINK_COLOUR = 'rgb(29, 112, 184)';

const response = {
  reference: 'CPO00001', objectionsEmail: '', finalObjectionDate: null, documents: [],
  record: { inspection: { addresses: [{ id: 'a1', line1: '1 High Street', line2: '', townCity: 'Leeds', county: '', postcode: 'LS1 1AA', from: '2026-03-27' }] } },
} as unknown as NoticesResponse;

describe('Record order inspection addresses Remove link', () => {
  beforeEach(() => { vi.spyOn(cpoNoticesService, 'get').mockResolvedValue(response); });
  afterEach(() => vi.restoreAllMocks());

  it('shows Remove as a bold GOV.UK link-coloured action at the same 19px size as Change', async () => {
    render(
      <BreadcrumbProvider>
        <MemoryRouter initialEntries={['/cpo/app/record-notices/inspection']}>
          <Routes><Route path="/cpo/:applicationId/record-notices/inspection" element={<CpoNoticeInspectionPage />} /></Routes>
        </MemoryRouter>
      </BreadcrumbProvider>,
    );
    const remove = await screen.findByRole('button', { name: /^Remove/ });
    expect(remove).toHaveClass('govuk-link', 'govuk-!-font-size-19', 'govuk-!-font-weight-bold');
    expect(remove).toHaveAttribute('type', 'button');
    expect(getComputedStyle(remove).color).toBe(GOVUK_LINK_COLOUR);
    expect(screen.getAllByRole('link', { name: /^Change/ })[0]).toHaveClass('govuk-link');
  });
});