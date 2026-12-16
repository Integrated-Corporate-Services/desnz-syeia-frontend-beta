import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BreadcrumbProvider, useBreadcrumbContext } from '../../../../context/BreadcrumbContext';
import CpoObjectionsPage from './CpoObjectionsPage';
import { applicantObjectionsService, ObjectionsLoadError } from '../services/applicantObjectionsService';
import type { ApplicantObjectionList, ObjectionsTab } from '../types/applicantObjections';

vi.mock('../../../../components/PageTitle', () => ({ default: () => null }));

const BreadcrumbOutlet = () => <nav aria-label="Page navigation">{useBreadcrumbContext().breadcrumb}</nav>;
const DetailRoute = () => <p>Objection page {JSON.stringify(useLocation().state)}</p>;

const renderPage = (url = '/cpo/app-1/objections') => render(
  <BreadcrumbProvider><MemoryRouter initialEntries={[url]}><BreadcrumbOutlet /><Routes>
    <Route path="/cpo/:applicationId/objections" element={<CpoObjectionsPage />} />
    <Route path="/cpo/:applicationId/objections/:objectionReference" element={<DetailRoute />} />
  </Routes></MemoryRouter></BreadcrumbProvider>
);

const list = (tab: ObjectionsTab, overrides: Partial<ApplicantObjectionList> = {}): ApplicantObjectionList => ({
  reference: 'CPO00001',
  tab,
  counts: { all: 23, live: 15, withdrawn: 8 },
  objections: [
    { reference: 'OBJ-000001', contact: 's.wander@example.co.uk', objectionDate: '2026-10-07T10:00:00.000Z', withdrawalDate: '2026-10-09T10:00:00.000Z', status: 'withdrawn' },
    { reference: 'OBJ-000003', contact: 'priya@example.com', objectionDate: '2026-10-07T10:00:00.000Z', withdrawalDate: null, status: 'live' },
  ],
  page: 1,
  totalPages: 3,
  ...overrides,
});

const headers = () => screen.getAllByRole('columnheader').map((header) => header.textContent);

describe('CpoObjectionsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('lists the objections with their status on the All tab, under the CPO reference (SYEIA-2791 AC1, AC3)', async () => {
    const listSpy = vi.spyOn(applicantObjectionsService, 'list').mockResolvedValue(list('all'));
    renderPage();

    expect(await screen.findByRole('heading', { level: 1, name: 'Objections' })).toBeInTheDocument();
    expect(screen.getByText('CPO00001')).toHaveClass('govuk-caption-l');
    expect(listSpy).toHaveBeenCalledWith('app-1', 'all', 1);
    expect(headers()).toEqual(['Reference', 'Contact', 'Objection date', 'Status']);
    const row = screen.getAllByRole('row')[1];
    expect(within(row).getByRole('link', { name: 'OBJ-000001' })).toHaveAttribute('href', '/cpo/app-1/objections/OBJ-000001');
    expect(within(row).getByText('s.wander@example.co.uk')).toBeInTheDocument();
    expect(within(row).getByText('7 October 2026')).toBeInTheDocument();
    expect(within(row).getByText('Withdrawn')).toHaveClass('govuk-tag', 'govuk-tag--green');
    expect(within(screen.getAllByRole('row')[2]).getByText('Live')).toHaveClass('govuk-tag', 'govuk-tag--red');
    expect(screen.getByRole('link', { name: 'All (23)' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Live (15)' })).toHaveAttribute('href', '/cpo/app-1/objections?status=live');
    expect(screen.getByRole('link', { name: 'Withdrawn (8)' })).toHaveAttribute('href', '/cpo/app-1/objections?status=withdrawn');
    expect(within(screen.getByRole('navigation', { name: 'Page navigation' })).getByRole('link', { name: 'Back' }))
      .toHaveAttribute('href', '/cpo/app-1/application-summary');
  });

  it('shows a dash as the contact of a letter objection recorded without an email', async () => {
    vi.spyOn(applicantObjectionsService, 'list').mockResolvedValue(list('live', {
      objections: [{ reference: 'OBJ-000005', contact: null, objectionDate: '2026-12-14T00:00:00.000Z', withdrawalDate: null, status: 'live' }],
    }));
    renderPage('/cpo/app-1/objections?status=live');

    const reference = await screen.findByRole('link', { name: 'OBJ-000005' });
    expect(reference.closest('tr')!.querySelectorAll('td')[1]).toHaveTextContent('-');
  });

  it('shows the Live tab without a Status column (SYEIA-2794 AC1, AC2)', async () => {
    const listSpy = vi.spyOn(applicantObjectionsService, 'list').mockResolvedValue(list('live'));
    renderPage('/cpo/app-1/objections?status=live');

    expect(await screen.findByRole('link', { name: 'Live (15)' })).toHaveAttribute('aria-current', 'page');
    expect(listSpy).toHaveBeenCalledWith('app-1', 'live', 1);
    expect(headers()).toEqual(['Reference', 'Contact', 'Objection date']);
    expect(screen.getByRole('link', { name: 'Live (15)' }).closest('li')).toHaveClass('govuk-tabs__list-item--selected');
  });

  it('shows the withdrawal date on the Withdrawn tab (SYEIA-2795 AC1, AC2)', async () => {
    vi.spyOn(applicantObjectionsService, 'list').mockResolvedValue(list('withdrawn'));
    renderPage('/cpo/app-1/objections?status=withdrawn');

    expect(await screen.findByRole('link', { name: 'Withdrawn (8)' })).toHaveAttribute('aria-current', 'page');
    expect(headers()).toEqual(['Reference', 'Contact', 'Objection date', 'Withdrawal date']);
    expect(within(screen.getAllByRole('row')[1]).getByText('9 October 2026')).toBeInTheDocument();
  });

  it('opens an objection, remembering the tab and page it came from (SYEIA-2791 AC4)', async () => {
    vi.spyOn(applicantObjectionsService, 'list').mockResolvedValue(list('live', { page: 2 }));
    renderPage('/cpo/app-1/objections?status=live&page=2');

    fireEvent.click(await screen.findByRole('link', { name: 'OBJ-000003' }));
    expect(screen.getByText(/Objection page/)).toHaveTextContent('{"from":"/cpo/app-1/objections?status=live&page=2"}');
  });

  it('pages through the objections on the tab (SYEIA-2791 AC5)', async () => {
    const listSpy = vi.spyOn(applicantObjectionsService, 'list').mockResolvedValue(list('withdrawn'));
    renderPage('/cpo/app-1/objections?status=withdrawn');

    const next = await screen.findByRole('link', { name: 'Go to next page, page 2 of 3' });
    expect(screen.getByRole('link', { name: 'Go to page 2 of 3' })).toHaveAttribute('href', '?status=withdrawn&page=2');
    fireEvent.click(next);
    expect(await screen.findByRole('link', { name: 'Withdrawn (8)' })).toBeInTheDocument();
    expect(listSpy).toHaveBeenLastCalledWith('app-1', 'withdrawn', 2);
  });

  it('keeps the tabs but shows loading, not the last tab\'s rows, while another tab loads', async () => {
    let resolveLive: (value: ApplicantObjectionList) => void = () => undefined;
    vi.spyOn(applicantObjectionsService, 'list')
      .mockResolvedValueOnce(list('withdrawn'))
      .mockReturnValueOnce(new Promise((resolve) => { resolveLive = resolve; }));
    renderPage('/cpo/app-1/objections?status=withdrawn');

    fireEvent.click(await screen.findByRole('link', { name: 'Live (15)' }));

    expect(screen.getByRole('link', { name: 'Live (15)' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('status')).toHaveTextContent('Loading objections...');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'OBJ-000001' })).not.toBeInTheDocument();
    // The Withdrawn tab's pages do not apply to the Live tab.
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument();

    resolveLive(list('live'));
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(headers()).toEqual(['Reference', 'Contact', 'Objection date']);
  });

  it('keeps the pagination, and the focused link, while the next page loads', async () => {
    let resolvePage2: (value: ApplicantObjectionList) => void = () => undefined;
    vi.spyOn(applicantObjectionsService, 'list')
      .mockResolvedValueOnce(list('withdrawn'))
      .mockReturnValueOnce(new Promise((resolve) => { resolvePage2 = resolve; }));
    renderPage('/cpo/app-1/objections?status=withdrawn');

    const next = await screen.findByRole('link', { name: 'Go to next page, page 2 of 3' });
    next.focus();
    fireEvent.click(next);

    expect(screen.getByRole('status')).toHaveTextContent('Loading objections...');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toBeInTheDocument();
    expect(document.activeElement).toHaveAccessibleName('Go to next page, page 3 of 3');

    resolvePage2(list('withdrawn', { page: 2 }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  it('moves focus to the results when Next to the last page removes the Next link', async () => {
    vi.spyOn(applicantObjectionsService, 'list')
      .mockResolvedValueOnce(list('withdrawn', { page: 2 }))
      .mockResolvedValueOnce(list('withdrawn', { page: 3 }));
    renderPage('/cpo/app-1/objections?status=withdrawn&page=2');

    const next = await screen.findByRole('link', { name: 'Go to next page, page 3 of 3' });
    next.focus();
    fireEvent.click(next);

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Go to next page/ })).not.toBeInTheDocument();
    await waitFor(() => expect(document.activeElement).toBe(document.getElementById('objections-panel')));
  });

  it('has no pagination when everything fits on one page', async () => {
    vi.spyOn(applicantObjectionsService, 'list').mockResolvedValue(list('all', { totalPages: 1 }));
    renderPage();

    await screen.findByRole('table');
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument();
  });

  it.each([
    ['all', 'No objections have been received.'],
    ['live', 'No live objections have been received.'],
    ['withdrawn', 'No withdrawn objections have been recorded.'],
  ] as const)('says when there are no objections on the %s tab (SYEIA-2791 AC6, SYEIA-2794 AC5, SYEIA-2795 AC5)', async (tab, message) => {
    vi.spyOn(applicantObjectionsService, 'list').mockResolvedValue(list(tab, { objections: [], totalPages: 1 }));
    renderPage(`/cpo/app-1/objections?status=${tab}`);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('says when the objections could not be loaded', async () => {
    vi.spyOn(applicantObjectionsService, 'list').mockRejectedValue(new ObjectionsLoadError(403));
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('You do not have permission to view these objections.');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
