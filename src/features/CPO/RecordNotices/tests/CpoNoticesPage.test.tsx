import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BreadcrumbProvider } from '../../../../context/BreadcrumbContext';
import { deleteDocument } from '../../../../services/s3ApiService';
import CpoNoticesPage from '../pages/CpoNoticesPage';
import { cpoNoticesService } from '../services/cpoNoticesService';
import type { NoticesResponse } from '../types/notices';
import type { FileUploadProps } from '../../../../components/FileUpload';

const navigate = vi.fn();
const upload = vi.hoisted(() => ({ pending: false, busy: false, scanErrors: [] as string[], files: ['new-file'], props: undefined as FileUploadProps | undefined }));
vi.mock('../../../../components/PageTitle', () => ({ default: () => null }));
vi.mock('../../../../services/s3ApiService', () => ({ deleteDocument: vi.fn().mockResolvedValue({}) }));
vi.mock('react-router-dom', async () => ({ ...await vi.importActual<typeof import('react-router-dom')>('react-router-dom'), useNavigate: () => navigate }));
vi.mock('../../../../components/FileUpload', async () => {
  const react = await import('react');
  return { default: react.forwardRef<unknown, FileUploadProps>((props, ref) => {
    upload.props = props;
    react.useImperativeHandle(ref, () => ({ getPendingFiles: () => upload.pending ? [{}] : [], isBusy: () => upload.busy, triggerUpload: async () => ({ scanErrors: upload.scanErrors, uploadedFiles: upload.scanErrors.length ? [] : upload.files.map(id => ({ id })), applicationDocuments: [] }) }));
    return <input id="file-upload-input" type="file" aria-label={props.title} />;
  }) };
});
let stored: NoticesResponse;
const renderStep = (step: string, query = '') => render(<BreadcrumbProvider><MemoryRouter initialEntries={[step === 'legacy' ? `/cpo/app/notice-requirements${query}` : `/cpo/app/record-notices${step ? `/${step}` : ''}${query}`]}><Routes>
  <Route path="/cpo/:applicationId/notice-requirements" element={<CpoNoticesPage />} />
  <Route path="/cpo/:applicationId/record-notices" element={<CpoNoticesPage />} />
  <Route path="/cpo/:applicationId/record-notices/:noticeStep" element={<CpoNoticesPage />} />
</Routes></MemoryRouter></BreadcrumbProvider>);
const ready = () => waitFor(() => expect(screen.getByRole('button', { name: 'Save and continue' })).toBeEnabled());
const setDate = (id: string, day = '7', month = '10', year = '2026') => {
  for (const [part, value] of [['day', day], ['month', month], ['year', year]]) fireEvent.change(document.getElementById(`${id}-${part}`)!, { target: { value } });
};
describe('CPO notices journey', () => {
  beforeEach(() => {
    vi.restoreAllMocks(); vi.clearAllMocks(); upload.pending = false; upload.busy = false; upload.scanErrors = []; upload.files = ['new-file'];
    stored = { reference: 'CPO00001', objectionsEmail: '', finalObjectionDate: '2026-11-09', documents: [], record: {
      requirements: { acknowledged: true },
      inspection: { format: 'reference', addresses: [{ id: crypto.randomUUID(), line1: 'Network House', line2: '', townCity: '', county: '', postcode: '', from: '2026-10-07' }] },
      online: { url: 'https://example.gov.uk/order', from: '2026-10-07', until: '2026-11-09' },
      website: { url: 'https://example.gov.uk/notice', liveDate: '2026-10-07' },
      site: { completionDate: '2026-10-07', evidence: [] }, people: { completionDate: '2026-10-19', evidence: [] }, newspapers: { evidence: [] },
    } };
    vi.spyOn(cpoNoticesService, 'get').mockImplementation(async () => stored);
    vi.spyOn(cpoNoticesService, 'save').mockImplementation(async () => stored);
  });
  it('uses the real reference and does not invent the objections mailbox', async () => {
    renderStep('requirements'); await ready();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('What your public notices must include');
    expect(screen.getByText(/CPO00001/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'compulsorypurchaseorders@energysecurity.gov.uk' })).toHaveAttribute('href', 'mailto:compulsorypurchaseorders@energysecurity.gov.uk');
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(cpoNoticesService.save).toHaveBeenCalledWith('app', 'requirements', { format: 'reference', acknowledged: true }, false));
    expect(navigate).toHaveBeenCalledWith('/cpo/app/record-notices/inspection');
  });
  it('links to the 2004 regulations schedule and the 2024 amendment', async () => {
    renderStep('requirements'); await ready();
    expect(screen.getByRole('link', { name: 'The Compulsory Purchase of Land Regulations 2004 (opens in a new tab)' })).toHaveAttribute('href', 'https://www.legislation.gov.uk/uksi/2004/2595/schedule/made');
    expect(screen.getByRole('link', { name: 'as amended in 2024 (opens in a new tab)' })).toHaveAttribute('href', 'https://www.legislation.gov.uk/uksi/2024/473/schedule/made');
  });
  it('opens the single task at notice requirements', async () => {
    renderStep(''); await ready();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('What your public notices must include');
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/cpo/app/task-list');
  });
  it('redirects a legacy requirements URL into the combined journey', async () => {
    renderStep('legacy', '?from=check-and-submit'); await ready();
    expect(navigate).toHaveBeenCalledWith('/cpo/app/record-notices/requirements?from=check-and-submit', { replace: true });
  });
  it.each(['requirements', 'inspection', 'online', 'website', 'newspapers', 'site', 'people', 'check'])('saves incomplete %s notices for later and returns to the task list', async (step) => {
    stored.record = {};
    renderStep(step, '?from=check-and-submit');
    const later = await screen.findByRole('button', { name: 'Save for later' });
    await waitFor(() => expect(later).toBeEnabled());
    fireEvent.click(later);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/cpo/app/task-list'));
    expect(cpoNoticesService.save).toHaveBeenCalledWith('app', step, expect.any(Object), true);
  });
  it('returns a changed requirement acknowledgement to combined review', async () => {
    renderStep('requirements', '?from=check'); await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/cpo/app/record-notices/check'));
  });
  it.each([['inspection', 'online'], ['online', 'newspapers'], ['newspapers', 'site'], ['site', 'people'], ['people', 'check']])('saves %s and moves to %s', async (step, next) => {
    if (step === 'newspapers') stored.record.newspapers = { firstDate: '2026-10-07', secondDate: '2026-10-14' };
    renderStep(step); await ready(); fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith(`/cpo/app/record-notices/${next}`));
  });
  it('renders a structured inspection address and provides Change links', async () => {
    renderStep('inspection'); await ready();
    expect(screen.getByText('Network House')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Change inspection address 1' })).toHaveAttribute('href', expect.stringContaining('/inspection-address?id='));
  });
  it('preserves separate day, month and year values in ISO dates', async () => {
    renderStep('website'); await ready(); setDate('liveDate', '14');
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(cpoNoticesService.save).toHaveBeenCalledWith('app', 'website', expect.objectContaining({ liveDate: '2026-10-14' }), false));
  });
  it('rejects a site notice date in the future without saving', async () => {
    renderStep('site'); await ready(); setDate('completionDate', '1', '1', '2099');
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(await screen.findAllByText('Date the site notices were displayed cannot be in the future')).not.toHaveLength(0);
    expect(cpoNoticesService.save).not.toHaveBeenCalled();
  });
  it('allows an incomplete inspection list to be saved for later', async () => {
    stored.record.inspection = { format: 'reference', addresses: [] };
    renderStep('inspection');
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Record order inspection addresses' })).toBeInTheDocument());
    const later = screen.getByRole('button', { name: 'Save for later' });
    await waitFor(() => expect(later).toBeEnabled());
    fireEvent.click(later);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/cpo/app/task-list'));
    expect(cpoNoticesService.save).toHaveBeenCalledWith('app', 'inspection', expect.objectContaining({ addresses: [] }), true);
  });
  it('uses immediate uploads without a separate Upload document action', async () => {
    renderStep('newspapers'); await ready();
    expect(upload.props?.uploadImmediately).toBe(true);
    expect(screen.queryByRole('button', { name: 'Upload document' })).not.toBeInTheDocument();
  });
  it('associates the upload date with the confirmed file ID', async () => {
    upload.pending = true; upload.files = ['first-file', 'second-file']; renderStep('newspapers'); await ready(); setDate('firstDate'); setDate('secondDate', '14');
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(cpoNoticesService.save).toHaveBeenCalledWith('app', 'newspapers', expect.objectContaining({ evidence: [{ fileId: 'first-file', date: '2026-10-07' }, { fileId: 'second-file', date: '2026-10-14' }] }), false));
  });
  it('does not save or navigate when an upload fails', async () => {
    upload.pending = true; upload.scanErrors = ['Upload service unavailable'];
    renderStep('newspapers'); await ready(); setDate('firstDate'); setDate('secondDate', '14'); fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Upload service unavailable'));
    expect(cpoNoticesService.save).not.toHaveBeenCalled(); expect(navigate).not.toHaveBeenCalled();
  });
  it('returns changed answers to the review page', async () => {
    renderStep('website', '?from=check'); await ready(); fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/cpo/app/record-notices/check'));
  });
  it('preserves the application review return path through publicity rechecking', async () => {
    renderStep('website', '?from=check-and-submit'); await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/cpo/app/record-notices/check?from=check-and-submit'));
  });
  it('returns a confirmed publicity review to the whole application', async () => {
    renderStep('check', '?from=check-and-submit'); await ready();
    expect(screen.getByRole('link', { name: 'Change enter the website address' })).toHaveAttribute('href', '/cpo/app/record-notices/online?from=check-and-submit');
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/cpo/app/check-and-submit'));
  });
  it('shows the statement of service label and the last-served date under each file on review', async () => {
    const doc = (id: string, filename: string) => ({ document_id: `doc-${id}`, file_id: id, filename, category: 'CPO_QUALIFYING_PERSON_NOTICES' });
    stored.documents = [doc('s1', 'statement-of-service.pdf'), doc('s2', 'second.pdf')] as unknown as NoticesResponse['documents'];
    stored.record.people = { completionDate: '2026-10-07', evidence: [{ fileId: 's1', date: '2026-10-07' }, { fileId: 's2', date: '2026-10-07' }] };
    renderStep('check'); await ready();
    expect(screen.getByText('Upload a statement of service (optional)')).toHaveClass('govuk-summary-list__key');
    expect(screen.queryByText('Statement of service')).not.toBeInTheDocument();
    const servedLines = screen.getAllByText('Last notice served 7 October 2026');
    expect(servedLines).toHaveLength(2);
    expect(servedLines[0]).toContainElement(screen.getByRole('link', { name: 'statement-of-service.pdf' }));
    expect(servedLines[1]).toContainElement(screen.getByRole('link', { name: 'second.pdf' }));
    expect(screen.queryByText(/^Served /)).not.toBeInTheDocument();
    expect(screen.getByText('Inspection address 1')).toHaveClass('cpo-notice-check__key--nowrap');
  });
  it('keeps an explicitly cleared last-served date empty on review', async () => {
    stored.documents = [{ document_id: 'doc-s1', file_id: 's1', filename: 'statement-of-service.pdf', category: 'CPO_QUALIFYING_PERSON_NOTICES' }] as unknown as NoticesResponse['documents'];
    stored.record.people = { completionDate: '', evidence: [{ fileId: 's1', date: '2026-10-07' }] };
    renderStep('check'); await ready();
    expect(screen.getByText('statement-of-service.pdf')).toBeInTheDocument();
    expect(screen.queryByText(/Last notice served/)).not.toBeInTheDocument();
  });
  it('falls back to the evidence date when no last-served date was ever recorded', async () => {
    stored.documents = [{ document_id: 'doc-s1', file_id: 's1', filename: 'statement-of-service.pdf', category: 'CPO_QUALIFYING_PERSON_NOTICES' }] as unknown as NoticesResponse['documents'];
    stored.record.people = { evidence: [{ fileId: 's1', date: '2026-10-07' }] };
    renderStep('check'); await ready();
    expect(screen.getByText('Last notice served 7 October 2026')).toBeInTheDocument();
  });
  it('confirms review through Save and continue and returns to the task list', async () => {
    renderStep('check'); await ready();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Change enter the website address' })).toHaveAttribute('href', '/cpo/app/record-notices/online?from=check');
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/cpo/app/task-list'));
  });
  it('disables saves and focuses the summary when loading fails', async () => {
    vi.mocked(cpoNoticesService.get).mockRejectedValue(new Error('Unable to load publicity'));
    renderStep('inspection'); await screen.findByRole('alert');
    await waitFor(() => expect(screen.getByRole('alert')).toHaveFocus());
    expect(screen.getByRole('button', { name: 'Save for later' })).toBeDisabled();
  });
  it('removes the document through the existing API and saves the updated evidence list', async () => {
    stored.documents = [{ document_id: 'doc', file_id: 'file', category: 'CPO_NEWSPAPER_NOTICES', filename: 'notice.pdf', s3_key: 'path/notice.pdf' } as NoticesResponse['documents'][number]];
    stored.record.newspapers = { evidence: [{ fileId: 'file', date: '2026-10-07' }] };
    renderStep('newspapers'); await ready(); fireEvent.click(screen.getByRole('button', { name: 'Delete notice.pdf' }));
    await waitFor(() => expect(deleteDocument).toHaveBeenCalledWith('doc'));
    expect(cpoNoticesService.save).toHaveBeenCalledWith('app', 'newspapers', expect.objectContaining({ evidence: [] }), true);
  });
  it('saves a structured address before entering its availability date', async () => {
    stored.record.inspection = {};
    const persistedId = crypto.randomUUID();
    vi.mocked(cpoNoticesService.save).mockResolvedValueOnce({
      ...stored,
      record: {
        ...stored.record,
        inspection: { format: 'reference', addresses: [{ id: persistedId, line1: '72 Guild Street', line2: '', townCity: 'London', county: '', postcode: 'SE23 6FH', from: '' }] },
      },
    });
    renderStep('inspection-address');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Address line 1'), { target: { value: '72 Guild Street' } });
    fireEvent.change(screen.getByLabelText('Town or city'), { target: { value: 'London' } });
    fireEvent.change(screen.getByLabelText('Postcode'), { target: { value: 'SE23 6FH' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(cpoNoticesService.save).toHaveBeenCalledWith('app', 'inspection', expect.objectContaining({ format: 'reference', addresses: [expect.objectContaining({ line1: '72 Guild Street', townCity: 'London', postcode: 'SE23 6FH' })] }), true));
    expect(navigate).toHaveBeenCalledWith(`/cpo/app/record-notices/inspection-date?id=${persistedId}`);
  });
  it('hides Save and continue on the inspection list until an address is added', async () => {
    stored.record.inspection = { format: 'reference', addresses: [] };
    renderStep('inspection');
    await waitFor(() => expect(screen.getByRole('link', { name: 'Add an address' })).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Save and continue' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add an address' })).toBeInTheDocument();
  });
  it('asks for each newspaper date when it is empty', async () => {
    renderStep('newspapers'); await ready(); fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(screen.getByRole('link', { name: 'Enter the first date the newspaper notice appeared' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Enter the second date the newspaper notice appeared' })).toBeInTheDocument();
    expect(cpoNoticesService.save).not.toHaveBeenCalled();
  });
  it('explains when a newspaper date is missing part of its day, month or year', async () => {
    renderStep('newspapers'); await ready(); fireEvent.change(document.getElementById('firstDate-day')!, { target: { value: '7' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(screen.getByRole('link', { name: 'First date the notice appeared must include a month and year' })).toBeInTheDocument();
    expect(cpoNoticesService.save).not.toHaveBeenCalled();
  });
  it('rejects an impossible newspaper date such as 31 September', async () => {
    renderStep('newspapers'); await ready();
    fireEvent.change(document.getElementById('firstDate-day')!, { target: { value: '31' } });
    fireEvent.change(document.getElementById('firstDate-month')!, { target: { value: '9' } });
    fireEvent.change(document.getElementById('firstDate-year')!, { target: { value: '2025' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(screen.getByRole('link', { name: 'First date the notice appeared must be a real date' })).toBeInTheDocument();
    expect(cpoNoticesService.save).not.toHaveBeenCalled();
  });
  it('rejects newspaper dates in the future', async () => {
    renderStep('newspapers'); await ready();
    for (const part of ['day', 'month', 'year']) fireEvent.change(document.getElementById(`secondDate-${part}`)!, { target: { value: { day: '1', month: '1', year: '2099' }[part] } });
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(screen.getByRole('link', { name: 'Second date the notice appeared cannot be in the future' })).toBeInTheDocument();
    expect(cpoNoticesService.save).not.toHaveBeenCalled();
  });
  it('asks for the most recent site notice display date when it is empty', async () => {
    stored.record.site = { format: 'reference', completionDate: '', evidence: [] };
    renderStep('site'); await ready(); fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(screen.getByRole('link', { name: 'Enter the most recent date the site notices were displayed' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Enter a valid completion date' })).not.toBeInTheDocument();
    expect(cpoNoticesService.save).not.toHaveBeenCalled();
  });
  it('asks for the last served date not to be in the future', async () => {
    stored.record.people = { format: 'reference', completionDate: '2099-01-01', evidence: [] };
    renderStep('people'); await ready(); fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(screen.getByRole('link', { name: 'Date the last person was served cannot be in the future' })).toBeInTheDocument();
    expect(cpoNoticesService.save).not.toHaveBeenCalled();
  });
  it('asks for the last served date to include the missing day', async () => {
    stored.record.people = { format: 'reference', completionDate: '2026-10-', evidence: [] };
    renderStep('people'); await ready(); fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(screen.getByRole('link', { name: 'Date the last person was served must include a day' })).toBeInTheDocument();
    expect(cpoNoticesService.save).not.toHaveBeenCalled();
  });
  it('rejects an impossible last served date such as 31 February', async () => {
    stored.record.people = { format: 'reference', completionDate: '2026-02-31', evidence: [] };
    renderStep('people'); await ready(); fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(screen.getByRole('link', { name: 'Date the last person was served must be a real date' })).toBeInTheDocument();
    expect(cpoNoticesService.save).not.toHaveBeenCalled();
  });
  it('links incomplete date errors to the date input and focuses the summary', async () => {
    stored.record.inspection = { format: 'reference', addresses: [{ id: crypto.randomUUID(), line1: 'Network House', line2: '', townCity: '', county: '', postcode: '', from: '' }] };
    renderStep('inspection'); await ready(); fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(screen.getByRole('alert')).toHaveFocus();
    expect(screen.getByRole('link', { name: 'Enter an availability date for every inspection address' })).toHaveAttribute('href', '#inspection-heading');
    expect(cpoNoticesService.save).not.toHaveBeenCalled();
  });
  it('allows service evidence and its completion date to be omitted', async () => {
    stored.record.people = {};
    renderStep('people'); await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(cpoNoticesService.save).toHaveBeenCalledWith('app', 'people', expect.objectContaining({ format: 'reference' }), false));
    expect(navigate).toHaveBeenCalledWith('/cpo/app/record-notices/check');
  });
  it('preserves newspaper file/date associations when saved entries are out of order', async () => {
    stored.record.newspapers = { evidence: [{ fileId: 'second-file', date: '2026-10-14' }, { fileId: 'first-file', date: '2026-10-07' }] };
    renderStep('newspapers'); await ready();
    setDate('firstDate', '8'); setDate('secondDate', '15');
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(cpoNoticesService.save).toHaveBeenCalledWith('app', 'newspapers', expect.objectContaining({ evidence: [{ fileId: 'second-file', date: '2026-10-15' }, { fileId: 'first-file', date: '2026-10-08' }] }), false));
  });
  it('saves an edited availability date and returns to the inspection list', async () => {
    const addressId = crypto.randomUUID();
    stored.record.inspection = { format: 'reference', addresses: [{ id: addressId, line1: 'Network House', line2: '', townCity: 'London', county: '', postcode: 'SW1A 1AA', from: '2026-10-07' }] };
    renderStep('inspection-date', '?id=' + addressId);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled());
    setDate('inspection-date', '8');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(cpoNoticesService.save).toHaveBeenCalledWith('app', 'inspection', expect.objectContaining({ addresses: [expect.objectContaining({ from: '2026-10-08' })] }), true));
    expect(navigate).toHaveBeenCalledWith('/cpo/app/record-notices/inspection');
  });
  it('recovers registered newspaper files that have no saved evidence entries', async () => {
    stored.record.newspapers = { firstDate: '2026-10-07', secondDate: '2026-10-14' };
    stored.documents = ['first-file', 'second-file'].map(file_id => ({ file_id, document_id: file_id, filename: `${file_id}.pdf`, category: 'CPO_NEWSPAPER_NOTICES', s3_key: `${file_id}.pdf` } as NoticesResponse['documents'][number]));
    renderStep('newspapers'); await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(cpoNoticesService.save).toHaveBeenCalledWith('app', 'newspapers', expect.objectContaining({ evidence: [{ fileId: 'first-file', date: '2026-10-07' }, { fileId: 'second-file', date: '2026-10-14' }] }), false));
  });
  it.each(['newspapers', 'site', 'people'])('immediately uploads %s using the shared uploader', async step => {
    renderStep(step); await ready();
    expect(upload.props?.uploadImmediately).toBe(true);
    expect(screen.queryByRole('button', { name: 'Upload document' })).not.toBeInTheDocument();
  });
  it('refreshes immediately uploaded notice files without losing unsaved publication dates', async () => {
    renderStep('newspapers'); await ready();
    setDate('firstDate', '8'); setDate('secondDate', '15');
    stored.documents = ['first-file', 'second-file'].map(file_id => ({ file_id, document_id: file_id, filename: `${file_id}.pdf`, category: 'CPO_NEWSPAPER_NOTICES', s3_key: `${file_id}.pdf` } as NoticesResponse['documents'][number]));
    act(() => { upload.props?.onUploaded?.([], []); });
    await screen.findByRole('link', { name: 'first-file.pdf' });
    expect(document.getElementById('firstDate-day')).toHaveValue('8');
    expect(document.getElementById('secondDate-day')).toHaveValue('15');
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    await waitFor(() => expect(cpoNoticesService.save).toHaveBeenCalledWith('app', 'newspapers', expect.objectContaining({ evidence: [{ fileId: 'first-file', date: '2026-10-08' }, { fileId: 'second-file', date: '2026-10-15' }] }), false));
  });
});