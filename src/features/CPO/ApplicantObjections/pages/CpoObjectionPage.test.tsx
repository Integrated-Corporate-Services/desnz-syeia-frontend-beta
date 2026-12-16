import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BreadcrumbProvider, useBreadcrumbContext } from '../../../../context/BreadcrumbContext';
import CpoObjectionPage from './CpoObjectionPage';
import { applicantObjectionsService, ObjectionsLoadError } from '../services/applicantObjectionsService';
import type { ApplicantObjection } from '../types/applicantObjections';

vi.mock('../../../../components/PageTitle', () => ({ default: () => null }));

const BreadcrumbOutlet = () => <nav aria-label="Page navigation">{useBreadcrumbContext().breadcrumb}</nav>;

const renderPage = (state?: unknown) => render(
  <BreadcrumbProvider><MemoryRouter initialEntries={[{ pathname: '/cpo/app-1/objections/OBJ-000108', state }]}><BreadcrumbOutlet /><Routes>
    <Route path="/cpo/:applicationId/objections/:objectionReference" element={<CpoObjectionPage />} />
  </Routes></MemoryRouter></BreadcrumbProvider>
);

const objection = (overrides: Partial<ApplicantObjection> = {}): ApplicantObjection => ({
  reference: 'OBJ-000108',
  applicationReference: 'CPO00001',
  status: 'live',
  submissionType: 'online',
  objectionDate: '2026-10-07T10:00:00.000Z',
  withdrawalDate: null,
  withdrawalReason: null,
  fullName: 'Priya Shah',
  email: 'email@email.co.uk',
  address: { line1: 'Ridge Cottage', line2: 'Ridge Lane', town: 'Northtown', county: '', postcode: 'NT4 2PL' },
  objectorType: 'representative',
  organisationName: null,
  objectorName: 'Chuck Sanders Snr',
  objectionDetails: 'We object to the access track planned along Ridge Lane.',
  documents: [{ fileId: 'file-1', fileName: 'ridge-lane-photos.pdf', downloadable: true }],
  ...overrides,
});

const card = (title: string) => screen.getByRole('heading', { level: 2, name: title }).closest('.govuk-summary-card') as HTMLElement;
const value = (cardTitle: string, label: string) =>
  within(card(cardTitle)).getByText(label, { selector: 'dt' }).nextElementSibling as HTMLElement;

describe('CpoObjectionPage (SYEIA-3001)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('shows a live objection without a withdrawal section (AC1, AC2, AC5)', async () => {
    const getSpy = vi.spyOn(applicantObjectionsService, 'get').mockResolvedValue(objection());
    renderPage();

    expect(await screen.findByRole('heading', { level: 2, name: 'Overview' })).toBeInTheDocument();
    expect(getSpy).toHaveBeenCalledWith('app-1', 'OBJ-000108');
    expect(screen.getByRole('heading', { level: 1, name: 'Objection OBJ-000108' })).toBeInTheDocument();
    expect(within(value('Overview', 'Status')).getByText('Live')).toHaveClass('govuk-tag--red');
    expect(value('Overview', 'Submission type')).toHaveTextContent('Online form');
    expect(value('Overview', 'Objection date')).toHaveTextContent('7 October 2026');
    expect(value('Overview', 'Withdrawal date')).toHaveTextContent('-');
    expect(screen.queryByRole('heading', { name: 'Withdrawal' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Withdrawal details' })).not.toBeInTheDocument();
  });

  it('shows the withdrawal date and details of a withdrawn objection (AC3, AC4)', async () => {
    vi.spyOn(applicantObjectionsService, 'get').mockResolvedValue(objection({
      status: 'withdrawn', withdrawalDate: '2026-10-09T10:00:00.000Z', withdrawalReason: 'Agreed with the council',
    }));
    renderPage();

    expect(await screen.findByRole('heading', { level: 2, name: 'Withdrawal' })).toBeInTheDocument();
    expect(within(value('Overview', 'Status')).getByText('Withdrawn')).toHaveClass('govuk-tag--green');
    expect(value('Overview', 'Withdrawal date')).toHaveTextContent('9 October 2026');
    expect(value('Withdrawal details', 'Withdrawal confirmation')).toHaveTextContent('Yes');
    expect(value('Withdrawal details', 'Reason given')).toHaveTextContent('Agreed with the council');
  });

  it.each([
    ['email', 'Email'],
    ['letter', 'Letter'],
  ] as const)('shows an objection a case officer recorded from an %s (AC1)', async (submissionType, label) => {
    vi.spyOn(applicantObjectionsService, 'get').mockResolvedValue(objection({ submissionType, email: null }));
    renderPage();

    await screen.findByRole('heading', { level: 2, name: 'Overview' });
    expect(value('Overview', 'Submission type')).toHaveTextContent(label);
    expect(value('Contact details', 'Email address')).toHaveTextContent('-');
  });

  it('shows a dash when no withdrawal reason was given (AC4)', async () => {
    vi.spyOn(applicantObjectionsService, 'get').mockResolvedValue(objection({ status: 'withdrawn', withdrawalDate: '2026-10-09T10:00:00.000Z' }));
    renderPage();

    await screen.findByRole('heading', { level: 2, name: 'Withdrawal details' });
    expect(value('Withdrawal details', 'Reason given')).toHaveTextContent('-');
  });

  it('shows the contact details and the objection of a representative (AC6, AC7, AC8)', async () => {
    vi.spyOn(applicantObjectionsService, 'get').mockResolvedValue(objection());
    renderPage();

    await screen.findByRole('heading', { level: 2, name: 'Contact details' });
    expect(value('Contact details', 'Full name')).toHaveTextContent('Priya Shah');
    expect(value('Contact details', 'Email address')).toHaveTextContent('email@email.co.uk');
    expect(value('Contact details', 'Postal address').innerHTML).toBe('Ridge Cottage<br>Ridge Lane<br>Northtown<br>NT4 2PL');
    expect(value('Contact details', 'Objector type')).toHaveTextContent('A person, group or organisation I represent');
    expect(within(card('Contact details')).queryByText('Organisation name')).not.toBeInTheDocument();
    expect(value('The objection', 'Objector')).toHaveTextContent('Chuck Sanders Snr');
    expect(value('The objection', 'Objection summary')).toHaveTextContent('We object to the access track planned along Ridge Lane.');
    expect(within(value('The objection', 'Documents')).getByRole('link', { name: /ridge-lane-photos.pdf/ }))
      .toHaveAttribute('href', '/api/cpo/app-1/objections/OBJ-000108/documents/file-1/download');
  });

  it('shows the organisation name instead of an objector for an organisation', async () => {
    vi.spyOn(applicantObjectionsService, 'get').mockResolvedValue(objection({
      objectorType: 'organisation', organisationName: 'Sanders Co.', objectorName: 'Sanders Co.', fullName: 'Chuck Sanders Snr',
    }));
    renderPage();

    await screen.findByRole('heading', { level: 2, name: 'Contact details' });
    expect(value('Contact details', 'Objector type')).toHaveTextContent('An organisation I own or work for');
    expect(value('Contact details', 'Organisation name')).toHaveTextContent('Sanders Co.');
    expect(within(card('The objection')).queryByText('Objector', { selector: 'dt' })).not.toBeInTheDocument();
  });

  it('does not link a document that has not passed the virus scan', async () => {
    vi.spyOn(applicantObjectionsService, 'get').mockResolvedValue(objection({
      documents: [{ fileId: 'file-2', fileName: 'plan.pdf', downloadable: false }],
    }));
    renderPage();

    await screen.findByRole('heading', { level: 2, name: 'The objection' });
    expect(value('The objection', 'Documents')).toHaveTextContent('plan.pdf');
    expect(within(value('The objection', 'Documents')).queryByRole('link')).not.toBeInTheDocument();
  });

  it('goes back to the tab and page the objection was opened from (AC10)', async () => {
    vi.spyOn(applicantObjectionsService, 'get').mockResolvedValue(objection());
    renderPage({ from: '/cpo/app-1/objections?status=withdrawn&page=2' });

    await screen.findByRole('heading', { level: 2, name: 'Overview' });
    expect(within(screen.getByRole('navigation', { name: 'Page navigation' })).getByRole('link', { name: 'Back' }))
      .toHaveAttribute('href', '/cpo/app-1/objections?status=withdrawn&page=2');
  });

  it('goes back to the objections list when opened directly (AC10)', async () => {
    vi.spyOn(applicantObjectionsService, 'get').mockResolvedValue(objection());
    renderPage();

    await screen.findByRole('heading', { level: 2, name: 'Overview' });
    expect(within(screen.getByRole('navigation', { name: 'Page navigation' })).getByRole('link', { name: 'Back' }))
      .toHaveAttribute('href', '/cpo/app-1/objections');
  });

  it('drops the last objection when another reference is opened and cannot be loaded', async () => {
    vi.spyOn(applicantObjectionsService, 'get')
      .mockResolvedValueOnce(objection())
      .mockRejectedValueOnce(new ObjectionsLoadError(404));
    render(
      <BreadcrumbProvider><MemoryRouter initialEntries={['/cpo/app-1/objections/OBJ-000108']}>
        <Link to="/cpo/app-1/objections/OBJ-000200">Next objection</Link>
        <Routes><Route path="/cpo/:applicationId/objections/:objectionReference" element={<CpoObjectionPage />} /></Routes>
      </MemoryRouter></BreadcrumbProvider>
    );

    await screen.findByRole('heading', { level: 2, name: 'Overview' });
    fireEvent.click(screen.getByRole('link', { name: 'Next objection' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Objection not found.');
    expect(screen.getByRole('heading', { level: 1, name: 'Objection OBJ-000200' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'Overview' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /ridge-lane-photos.pdf/ })).not.toBeInTheDocument();
  });

  it('says when the objection is not found', async () => {
    vi.spyOn(applicantObjectionsService, 'get').mockRejectedValue(new ObjectionsLoadError(404));
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Objection not found.');
  });
});
