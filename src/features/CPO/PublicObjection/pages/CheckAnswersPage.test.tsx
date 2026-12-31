import React from 'react';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CheckAnswersPage from './CheckAnswersPage';
import ObjectorNamePage from './ObjectorNamePage';
import WhoIsObjectingPage from './WhoIsObjectingPage';
import ObjectionDetailsPage from './ObjectionDetailsPage';
import ObjectorNamesPage from './ObjectorNamesPage';
import FindAddressPage from './FindAddressPage';
import { ObjectionFieldErrors, publicObjectionService } from '../services/publicObjectionService';
import { journeyFixture, renderPage } from '../utils/testUtils';

const navigateMock = vi.fn();
vi.mock('../../../../components/PageTitle', () => ({ default: () => null }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => navigateMock };
});

const address = { line1: '10 Mill Lane', line2: '', town: 'Northtown', county: '', postcode: 'NT1 2AB' };
const answered = journeyFixture({
  fullName: 'Priya Shah',
  email: 'priya@example.com',
  emailVerified: true,
  address,
  objectorType: 'myself',
  objectionDetails: 'The route crosses our farm.',
  documents: [{ fileId: 'f1', fileName: 'objection.pdf', status: 'ready' }],
});

const card = (title: string) => screen.getByRole('heading', { level: 2, name: title }).closest('.govuk-summary-card') as HTMLElement;

describe('CheckAnswersPage (SYEIA-2933 / SYEIA-2939)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    navigateMock.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it('shows every answer with Change links that return here', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(answered);
    renderPage(<CheckAnswersPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Check your answers before you submit your objection' })).toBeInTheDocument();
    expect(within(card('Compulsory purchase order')).getByText(answered.title)).toBeInTheDocument();

    const details = card('Your details');
    expect(within(details).getByText('Priya Shah')).toBeInTheDocument();
    expect(within(details).getByText('priya@example.com')).toBeInTheDocument();
    expect(within(details).getByText(/10 Mill Lane/)).toHaveTextContent('10 Mill LaneNorthtownNT1 2AB');
    expect(within(details).getByText('Myself')).toBeInTheDocument();
    expect(within(details).getAllByRole('term').map((term) => term.textContent)).toEqual(['Email address', 'Full name', 'Postal address', 'Objector type']);
    expect(within(details).getByRole('link', { name: 'Change full name' })).toHaveAttribute('href', '/object-to-a-cpo/your-name?change=true');
    expect(within(details).getByRole('link', { name: 'Change postal address' })).toHaveAttribute('href', '/object-to-a-cpo/find-your-address?change=true');
    expect(within(details).queryByRole('link', { name: 'Change email address' })).not.toBeInTheDocument();

    const objection = card('The objection');
    expect(within(objection).getByText('The route crosses our farm.')).toBeInTheDocument();
    expect(within(objection).getByText('objection.pdf')).toBeInTheDocument();
    expect(within(objection).getByRole('link', { name: 'Change the objection' })).toHaveAttribute('href', '/object-to-a-cpo/your-objection?change=true');

    // SYEIA-3139 / SYEIA-3145: Change links stay blue once visited.
    expect(within(objection).getByRole('link', { name: 'Change the objection' })).toHaveClass('govuk-link--no-visited-state');
    expect(within(details).getByRole('link', { name: 'Change full name' })).toHaveClass('govuk-link--no-visited-state');
    // SYEIA-3145: the order title card has no Change links, so it has no empty actions column; Your details keeps one
    // for the email row, which has no Change link while other rows do.
    expect(card('Compulsory purchase order').querySelector('.govuk-summary-list__row--no-actions')).toBeNull();
    expect(within(details).getByText('Email address').closest('.govuk-summary-list__row')).toHaveClass('govuk-summary-list__row--no-actions');

    expect(screen.queryByRole('heading', { name: 'Objector names' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/object-to-a-cpo/your-objection');
  });

  it('says a rejected upload could not be uploaded, without a download link', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue({
      ...answered,
      documents: [
        { fileId: 'f1', fileName: 'objection.pdf', status: 'ready' },
        { fileId: 'f2', fileName: 'locked.pdf', status: 'rejected' },
      ],
    });
    renderPage(<CheckAnswersPage />);

    await screen.findByRole('heading', { level: 2, name: 'The objection' });
    const objection = card('The objection');
    expect(within(objection).getByRole('link', { name: /^objection\.pdf/ })).toBeInTheDocument();
    expect(within(objection).queryByRole('link', { name: /locked\.pdf/ })).not.toBeInTheDocument();
    expect(within(objection).getByText('locked.pdf')).toBeInTheDocument();
    expect(within(objection).getByText('Could not be uploaded')).toHaveClass('govuk-error-message');
  });

  it('keeps checking a document that is still being virus scanned, then shows it could not be uploaded', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const get = vi.spyOn(publicObjectionService, 'get')
      .mockResolvedValueOnce({ ...answered, documents: [{ fileId: 'f1', fileName: 'objection.pdf', status: 'checking' }] })
      .mockResolvedValue({ ...answered, documents: [{ fileId: 'f1', fileName: 'objection.pdf', status: 'rejected' }] });
    renderPage(<CheckAnswersPage />);

    await screen.findByRole('heading', { level: 2, name: 'The objection' });
    // While the scan runs: the status, no download link, in a list that announces the result when it changes.
    expect(within(card('The objection')).getByText('Checking for viruses')).toBeInTheDocument();
    expect(within(card('The objection')).queryByRole('link', { name: /objection.pdf/ })).not.toBeInTheDocument();
    expect(within(card('The objection')).getByText('objection.pdf').closest('ul')).toHaveAttribute('aria-live', 'polite');
    await act(async () => { await vi.advanceTimersByTimeAsync(3100); });

    expect(await within(card('The objection')).findByText('Could not be uploaded')).toBeInTheDocument();
    expect(within(card('The objection')).queryByRole('link', { name: /objection\.pdf/ })).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('shows the organisation name, and no objector names card, for an organisation', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue({ ...answered, objectorType: 'organisation', objectorOrganisationName: 'Sanders Co.' });
    renderPage(<CheckAnswersPage />);

    await screen.findByRole('heading', { level: 2, name: 'Your details' });
    const details = card('Your details');
    expect(within(details).getByText('Organisation name')).toBeInTheDocument();
    expect(within(details).getByText('Sanders Co.')).toBeInTheDocument();
    expect(within(details).getByRole('link', { name: 'Change organisation name' })).toHaveAttribute('href', '/object-to-a-cpo/who-is-objecting?change=true');
    expect(screen.queryByRole('heading', { name: 'Objector names' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/object-to-a-cpo/your-objection');
  });

  it('submits and shows the confirmation', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(answered);
    const submit = vi.spyOn(publicObjectionService, 'submit').mockResolvedValue({
      reference: 'CPO00001',
      objections: [{ objectorName: 'Priya Shah', objectionReference: 'OBJ-000107' }],
    });
    renderPage(<CheckAnswersPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'Submit objection' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/object-to-a-cpo/objection-submitted'));
    expect(submit).toHaveBeenCalledTimes(1);
    // Ties the submit to the answers on this page.
    expect(submit).toHaveBeenCalledWith('revision-1');
  });

  it('shows the latest answers when they changed since the page opened', async () => {
    const changed = { ...answered, revision: 'revision-2', objectionDetails: 'Changed in another tab.' };
    vi.spyOn(publicObjectionService, 'get').mockResolvedValueOnce(answered).mockResolvedValueOnce(changed);
    vi.spyOn(publicObjectionService, 'submit').mockRejectedValue(new ObjectionFieldErrors([
      { field: 'revision', message: 'Your answers have changed since this page was opened. Check them again, then submit.' },
    ]));
    renderPage(<CheckAnswersPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'Submit objection' }));
    expect(await screen.findByText('Your answers have changed since this page was opened. Check them again, then submit.')).toBeInTheDocument();
    expect(await screen.findByText('Changed in another tab.')).toBeInTheDocument();
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it('flags an email already used for a Myself objection to this CPO, linked to the objector type (SYEIA-2957 AC6)', async () => {
    const message = 'An objection has already been submitted using this email address';
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(answered);
    vi.spyOn(publicObjectionService, 'submit').mockRejectedValue(
      new ObjectionFieldErrors([{ field: 'objectorType', message }]),
    );
    renderPage(<CheckAnswersPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'Submit objection' }));
    expect(await screen.findByRole('link', { name: message })).toHaveAttribute('href', '#objector-type');
    expect(document.getElementById('objector-type')).toHaveTextContent('Objector type');
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it('links each missing answer to its row', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue({ ...answered, address: null });
    vi.spyOn(publicObjectionService, 'submit').mockRejectedValue(
      new ObjectionFieldErrors([{ field: 'address', message: 'Enter your postal address' }]),
    );
    renderPage(<CheckAnswersPage />);

    fireEvent.click(await screen.findByRole('button', { name: 'Submit objection' }));
    expect(await screen.findByRole('link', { name: 'Enter your postal address' })).toHaveAttribute('href', '#address');
    expect(document.getElementById('address')).toHaveTextContent('Not provided');
    expect(navigateMock).not.toHaveBeenCalled();
  });
});

describe('Change links return to check your answers (SYEIA-2933 AC5)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    navigateMock.mockClear();
  });

  it.each([
    ['name', <ObjectorNamePage />, '/object-to-a-cpo/your-name?change=true'],
    ['address', <FindAddressPage />, '/object-to-a-cpo/find-your-address?change=true'],
    ['who is objecting', <WhoIsObjectingPage />, '/object-to-a-cpo/who-is-objecting?change=true'],
    ['objection', <ObjectionDetailsPage />, '/object-to-a-cpo/your-objection?change=true'],
    ['objector names', <ObjectorNamesPage />, '/object-to-a-cpo/names-of-objectors?change=true'],
  ])('Back from the %s page goes to check your answers', async (_page, page, url) => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue({ ...answered, objectorType: 'organisation', objectorNames: ['Chuck Sanders Snr'] });
    renderPage(page, url);
    await waitFor(() => expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/object-to-a-cpo/check-your-answers'));
  });

  it('returns after changing the name', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(answered);
    vi.spyOn(publicObjectionService, 'saveFullName').mockResolvedValue({ ...answered, fullName: 'Priya Patel' });
    renderPage(<ObjectorNamePage />, '/object-to-a-cpo/your-name?change=true');

    fireEvent.change(await screen.findByLabelText('Enter your full name'), { target: { value: 'Priya Patel' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/object-to-a-cpo/check-your-answers'));
  });

  it('returns to check your answers after changing to an organisation', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(answered);
    vi.spyOn(publicObjectionService, 'chooseObjectorType').mockResolvedValue({ ...answered, objectorType: 'organisation', objectorOrganisationName: 'Sanders Co.' });
    renderPage(<WhoIsObjectingPage />, '/object-to-a-cpo/who-is-objecting?change=true');

    fireEvent.click(await screen.findByLabelText('An organisation I own or work for'));
    fireEvent.change(screen.getByLabelText('Enter the organisation name'), { target: { value: 'Sanders Co.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/object-to-a-cpo/check-your-answers'));
  });

  it('asks for objector names when changing to a representative that has none', async () => {
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(answered);
    vi.spyOn(publicObjectionService, 'chooseObjectorType').mockResolvedValue({ ...answered, objectorType: 'representative' });
    renderPage(<WhoIsObjectingPage />, '/object-to-a-cpo/who-is-objecting?change=true');

    fireEvent.click(await screen.findByLabelText('A person, group or organisation I represent'));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/object-to-a-cpo/names-of-objectors?change=true'));
  });

  it('returns after changing the objection when the names are already given', async () => {
    const organisation = { ...answered, objectorType: 'organisation' as const, objectorNames: ['Chuck Sanders Snr'] };
    vi.spyOn(publicObjectionService, 'get').mockResolvedValue(organisation);
    vi.spyOn(publicObjectionService, 'saveObjectionDetails').mockResolvedValue(organisation);
    renderPage(<ObjectionDetailsPage />, '/object-to-a-cpo/your-objection?change=true');

    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/object-to-a-cpo/check-your-answers'));
  });
});
