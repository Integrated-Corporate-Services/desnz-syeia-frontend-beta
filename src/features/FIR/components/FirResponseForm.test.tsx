import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getFurtherInformationRequest, submitFurtherInformationResponse } from '../services';
import type { FurtherInformationRequest } from '../types';
import { FirResponseForm } from './FirResponseForm';

const PASSWORD_ERROR = 'The selected file is password protected and cannot be uploaded';
const SIZE_ERROR = 'The selected file must be smaller than 25MB';
const SCAN_IN_PROGRESS = 'File scan is in progress. Wait for the scan to finish before continuing.';
const missing = (section: string) => `Upload at least one document for ${section}`;

interface MockUploadProps {
  category: string;
  onValidationErrors?: (errors: string[]) => void;
  onUploaded?: (files: unknown[], documents: Array<{ documentId: string; fileId: string; category: string }>) => void;
}

// Capture each FileUpload's props so tests can simulate it rejecting or uploading a file.
const fileUploads: Record<string, MockUploadProps> = {};
const busy: Record<string, boolean> = {};
const scanErrorsFor: Record<string, string[]> = {};

vi.mock('../../../context/BreadcrumbContext', () => ({ useBreadcrumb: vi.fn() }));
vi.mock('../services', () => ({
  getFurtherInformationRequest: vi.fn(),
  submitFurtherInformationResponse: vi.fn(),
  firUploadEndpoints: () => ({ presignedUrl: '/presigned', confirm: '/confirm' }),
}));
vi.mock('../../../components/FileUpload', async () => {
  const ReactModule = await import('react');
  return {
    default: ReactModule.forwardRef((props: MockUploadProps, ref) => {
      fileUploads[props.category] = props;
      ReactModule.useImperativeHandle(ref, () => ({
        triggerUpload: async () => ({ uploadedFiles: [], applicationDocuments: [], scanErrors: scanErrorsFor[props.category] ?? [] }),
        getPendingFiles: () => [],
        isBusy: () => busy[props.category] === true,
      }));
      return <div data-testid={`upload-${props.category}`} />;
    }),
  };
});

const request: FurtherInformationRequest = {
  furtherInformationRequestId: 'request-id',
  applicationId: 'application-id',
  recipientType: 'APPLICANT',
  requestText: 'Please send the plan',
  createdAt: '2026-12-01T00:00:00Z',
  deadlineAt: '2026-12-31',
  status: 'OPEN',
  requestedDocumentCategories: [],
  selectedDocumentCategories: ['FIR_PLAN_INFORMATION', 'FIR_SUPPORTING_DOCUMENTS'],
  desnzRef: 'S37-0001',
} as FurtherInformationRequest;

const renderForm = async (basePath = '/s-37') => {
  render(
    <MemoryRouter initialEntries={[`${basePath}/application-id/further-information-requests/request-id/provide-documents`]}>
      <Routes>
        <Route path={`${basePath}/:applicationId/further-information-requests/:requestId/provide-documents`} element={<FirResponseForm acceptsDocuments />} />
        <Route path={`${basePath}/:applicationId/further-information-requests/:requestId/submitted`} element={<h1>Submitted</h1>} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByText('Upload Plan information');
};

const reject = (category: string, errors: string[]) => act(() => fileUploads[category].onValidationErrors?.(errors));
// Like the real FileUpload: a file is handed over together with its document once its scan completed clean
const cleanFile = (id: string) => ({ id: `file-${id}`, filename: `${id}.pdf`, scanStatus: 'COMPLETED', scanResult: 'CLEAN' });
const upload = (category: string, id: string) =>
  act(() => fileUploads[category].onUploaded?.([cleanFile(id)], [{ documentId: `doc-${id}`, fileId: `file-${id}`, category }]));
const clickSubmit = () => act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Submit' })); });
const formGroup = (category: string) => document.getElementById(`fir-upload-${category}`)!;
const draftsShownIn = (category: string) => waitFor(() => expect(formGroup(category).closest('details')).toHaveAttribute('open'));

describe('FirResponseForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(fileUploads)) delete fileUploads[key];
    for (const key of Object.keys(busy)) delete busy[key];
    for (const key of Object.keys(scanErrorsFor)) delete scanErrorsFor[key];
    vi.mocked(getFurtherInformationRequest).mockResolvedValue(request);
    vi.mocked(submitFurtherInformationResponse).mockResolvedValue({ furtherInformationResponseId: 'response-id' });
    window.scrollTo = vi.fn();
  });

  describe('rejected files (SYEIA-3015)', () => {
    it.each(['/s-37', '/nwl', '/cpo'])('shows the rejection reason like other upload pages (%s)', async (basePath) => {
      await renderForm(basePath);

      reject('FIR_PLAN_INFORMATION', [PASSWORD_ERROR]);

      const summary = screen.getByRole('alert');
      expect(within(summary).getByRole('link', { name: PASSWORD_ERROR })).toHaveAttribute('href', '#fir-upload-FIR_PLAN_INFORMATION');

      // govuk-form-group--error wrapping the uploader with the message above it, as on NWL/S37 pages
      const group = formGroup('FIR_PLAN_INFORMATION');
      expect(group).toHaveClass('govuk-form-group', 'govuk-form-group--error');
      expect(within(group).getByText(PASSWORD_ERROR, { selector: 'p.govuk-error-message' })).toBeInTheDocument();
      expect(within(group).getByTestId('upload-FIR_PLAN_INFORMATION')).toBeInTheDocument();
      expect(group.closest('details')).toHaveAttribute('open');
    });

    it('keeps errors per document type and lists them all', async () => {
      await renderForm();
      reject('FIR_PLAN_INFORMATION', [PASSWORD_ERROR]);
      reject('FIR_SUPPORTING_DOCUMENTS', [SIZE_ERROR]);

      const links = within(screen.getByRole('alert')).getAllByRole('link');
      expect(links.map((link) => link.textContent)).toEqual([PASSWORD_ERROR, SIZE_ERROR]);
    });

    it('still submits the accepted files after an invalid file was discarded (PR review)', async () => {
      await renderForm();
      upload('FIR_PLAN_INFORMATION', '1');
      upload('FIR_SUPPORTING_DOCUMENTS', '2');
      reject('FIR_PLAN_INFORMATION', [SIZE_ERROR]); // the 26MB file is never added - nothing to delete

      await clickSubmit();

      expect(submitFurtherInformationResponse).toHaveBeenCalledWith('application-id', 'request-id', expect.objectContaining({
        documentLinks: [
          { documentId: 'doc-1', documentCategory: 'FIR_PLAN_INFORMATION' },
          { documentId: 'doc-2', documentCategory: 'FIR_SUPPORTING_DOCUMENTS' },
        ],
      }));
    });

    it('does not submit a section whose only file was discarded - it still needs a document', async () => {
      await renderForm();
      upload('FIR_SUPPORTING_DOCUMENTS', '2');
      reject('FIR_PLAN_INFORMATION', [PASSWORD_ERROR]);

      await clickSubmit();

      expect(submitFurtherInformationResponse).not.toHaveBeenCalled();
      const group = formGroup('FIR_PLAN_INFORMATION');
      expect(within(group).getByText(PASSWORD_ERROR)).toBeInTheDocument();
      expect(within(group).getByText(missing('Plan information'))).toBeInTheDocument();
    });

    it('does not submit while a rejected file is still on the page (infected / failed scan)', async () => {
      await renderForm();
      upload('FIR_PLAN_INFORMATION', '1');
      upload('FIR_SUPPORTING_DOCUMENTS', '2');
      scanErrorsFor.FIR_PLAN_INFORMATION = ['virus.pdf contains a virus. Delete the file and upload a different one.'];

      await clickSubmit();

      expect(submitFurtherInformationResponse).not.toHaveBeenCalled();
      expect(within(formGroup('FIR_PLAN_INFORMATION')).getByText(/contains a virus/)).toBeInTheDocument();
    });

    it('moves keyboard focus to the upload section when an error summary link is followed (PR review)', async () => {
      await renderForm();
      reject('FIR_PLAN_INFORMATION', [PASSWORD_ERROR]);

      const link = within(screen.getByRole('alert')).getByRole('link', { name: PASSWORD_ERROR });
      const target = document.getElementById(link.getAttribute('href')!.slice(1))!;
      expect(target).toHaveAttribute('tabindex', '-1');
      target.focus();
      expect(document.activeElement).toBe(target);
    });

    it('clears the error when a valid file is chosen', async () => {
      await renderForm();
      reject('FIR_PLAN_INFORMATION', [PASSWORD_ERROR]);
      reject('FIR_PLAN_INFORMATION', []);

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(formGroup('FIR_PLAN_INFORMATION')).not.toHaveClass('govuk-form-group--error');
    });
  });

  describe('documents uploaded earlier but not submitted', () => {
    const draft = (id: string, category: string) => ({
      uploadedFile: { id: `file-${id}`, storageProvider: 'aws_s3', s3Key: `key-${id}`, bucketName: 'bucket', virtualFolder: 'folder', filename: `${id}.pdf`, fileContentType: 'application/pdf', fileSizeBytes: 10, uploadedAtTimestamp: '2026-12-07T00:00:00Z', scanStatus: 'COMPLETED' as const, scanResult: 'CLEAN' as const },
      applicationDocument: { documentId: `doc-${id}`, applicationId: 'application-id', fileId: `file-${id}`, category, addedBy: 'user', addedAt: '2026-12-07T00:00:00Z' },
    });

    it('shows them again in their section and submits them without re-uploading', async () => {
      vi.mocked(getFurtherInformationRequest).mockResolvedValue({
        ...request,
        draftDocuments: [draft('plan', 'FIR_PLAN_INFORMATION'), draft('support', 'FIR_SUPPORTING_DOCUMENTS')],
      } as FurtherInformationRequest);
      await renderForm('/nwl');

      expect(screen.getByTestId('upload-FIR_PLAN_INFORMATION')).toBeInTheDocument();
      await draftsShownIn('FIR_PLAN_INFORMATION');
      await draftsShownIn('FIR_SUPPORTING_DOCUMENTS');

      await clickSubmit();

      expect(submitFurtherInformationResponse).toHaveBeenCalledWith('application-id', 'request-id', expect.objectContaining({
        documentLinks: [
          { documentId: 'doc-plan', documentCategory: 'FIR_PLAN_INFORMATION' },
          { documentId: 'doc-support', documentCategory: 'FIR_SUPPORTING_DOCUMENTS' },
        ],
      }));
    });

    it('ignores documents of a section that is no longer ticked', async () => {
      vi.mocked(getFurtherInformationRequest).mockResolvedValue({
        ...request,
        selectedDocumentCategories: ['FIR_SUPPORTING_DOCUMENTS'],
        draftDocuments: [draft('plan', 'FIR_PLAN_INFORMATION'), draft('support', 'FIR_SUPPORTING_DOCUMENTS')],
      } as FurtherInformationRequest);
      render(
        <MemoryRouter initialEntries={['/nwl/application-id/further-information-requests/request-id/provide-documents']}>
          <Routes>
            <Route path="/nwl/:applicationId/further-information-requests/:requestId/provide-documents" element={<FirResponseForm acceptsDocuments />} />
            <Route path="/nwl/:applicationId/further-information-requests/:requestId/submitted" element={<h1>Submitted</h1>} />
          </Routes>
        </MemoryRouter>,
      );
      await screen.findByText('Upload Supporting documents');
      await draftsShownIn('FIR_SUPPORTING_DOCUMENTS');

      expect(screen.queryByText('Upload Plan information')).not.toBeInTheDocument();
      await clickSubmit();
      expect(submitFurtherInformationResponse).toHaveBeenCalledWith('application-id', 'request-id', expect.objectContaining({
        documentCategories: ['FIR_SUPPORTING_DOCUMENTS'],
        documentLinks: [{ documentId: 'doc-support', documentCategory: 'FIR_SUPPORTING_DOCUMENTS' }],
      }));
    });

    it('still asks for a document in a ticked section that has no earlier upload', async () => {
      vi.mocked(getFurtherInformationRequest).mockResolvedValue({ ...request, draftDocuments: [draft('plan', 'FIR_PLAN_INFORMATION')] } as FurtherInformationRequest);
      await renderForm();
      await draftsShownIn('FIR_PLAN_INFORMATION');

      await clickSubmit();

      expect(submitFurtherInformationResponse).not.toHaveBeenCalled();
      expect(formGroup('FIR_PLAN_INFORMATION')).not.toHaveClass('govuk-form-group--error');
      expect(within(formGroup('FIR_SUPPORTING_DOCUMENTS')).getByText(missing('Supporting documents'))).toBeInTheDocument();
    });
  });

  describe('PR review round 2: restored drafts', () => {
    const restored = (id: string, category: string, scanStatus: string, scanResult: string | null = null) => ({
      uploadedFile: { id: `file-${id}`, storageProvider: 'aws_s3', s3Key: `key-${id}`, bucketName: 'bucket', virtualFolder: 'folder', filename: `${id}.pdf`, fileContentType: 'application/pdf', fileSizeBytes: 10, uploadedAtTimestamp: '2026-12-07T00:00:00Z', scanStatus, scanResult },
      applicationDocument: { documentId: `doc-${id}`, applicationId: 'application-id', fileId: `file-${id}`, category, addedBy: 'user', addedAt: '2026-12-07T00:00:00Z' },
    });
    const withDrafts = (...drafts: ReturnType<typeof restored>[]) =>
      ({ ...request, selectedDocumentCategories: ['FIR_PLAN_INFORMATION'], draftDocuments: drafts }) as unknown as FurtherInformationRequest;

    it('does not submit a restored file whose virus scan has not finished, and submits it once it is clean', async () => {
      vi.mocked(getFurtherInformationRequest).mockResolvedValue(withDrafts(restored('plan', 'FIR_PLAN_INFORMATION', 'PENDING')));
      await renderForm();
      await draftsShownIn('FIR_PLAN_INFORMATION');

      await clickSubmit();
      expect(submitFurtherInformationResponse).not.toHaveBeenCalled();
      expect(within(formGroup('FIR_PLAN_INFORMATION')).getByText(SCAN_IN_PROGRESS)).toBeInTheDocument();

      // the scan finishes clean - the status is refreshed on the next Submit
      vi.mocked(getFurtherInformationRequest).mockResolvedValue(withDrafts(restored('plan', 'FIR_PLAN_INFORMATION', 'COMPLETED', 'CLEAN')));
      await clickSubmit();
      expect(submitFurtherInformationResponse).toHaveBeenCalledWith('application-id', 'request-id', expect.objectContaining({
        documentLinks: [{ documentId: 'doc-plan', documentCategory: 'FIR_PLAN_INFORMATION' }],
      }));
    });

    it('shows a failed scan on a restored file, blocks Submit, and clears the message once the file is deleted', async () => {
      vi.mocked(getFurtherInformationRequest).mockResolvedValue(withDrafts(restored('plan', 'FIR_PLAN_INFORMATION', 'FAILED')));
      await renderForm();
      await draftsShownIn('FIR_PLAN_INFORMATION');

      await clickSubmit();
      expect(submitFurtherInformationResponse).not.toHaveBeenCalled();
      expect(within(formGroup('FIR_PLAN_INFORMATION')).getByText('plan.pdf could not be checked for viruses. Delete it and upload it again.')).toBeInTheDocument();

      act(() => (fileUploads.FIR_PLAN_INFORMATION as unknown as { onDeleteFile: (id: string) => void }).onDeleteFile('file-plan'));
      expect(screen.queryByText(/could not be checked for viruses/)).not.toBeInTheDocument();
    });

    it('does not count or submit a restored infected file', async () => {
      vi.mocked(getFurtherInformationRequest).mockResolvedValue(withDrafts(restored('plan', 'FIR_PLAN_INFORMATION', 'COMPLETED', 'INFECTED')));
      await renderForm();
      await draftsShownIn('FIR_PLAN_INFORMATION');

      await clickSubmit();
      expect(submitFurtherInformationResponse).not.toHaveBeenCalled();
      expect(within(formGroup('FIR_PLAN_INFORMATION')).getByText(missing('Plan information'))).toBeInTheDocument();
    });

    it('shows the same virus message only once when FileUpload and Submit both report it', async () => {
      const message = 'virus.pdf contains a virus and could not be uploaded. Remove the file and try again.';
      await renderForm();
      upload('FIR_SUPPORTING_DOCUMENTS', '2');
      reject('FIR_PLAN_INFORMATION', [message]);
      scanErrorsFor.FIR_PLAN_INFORMATION = [message];

      await clickSubmit();

      expect(within(screen.getByRole('alert')).getAllByRole('link', { name: message })).toHaveLength(1);
      expect(within(formGroup('FIR_PLAN_INFORMATION')).getAllByText(message)).toHaveLength(1);
    });

    it('does not restore attachments on the text-only page - text is still required and no files are sent', async () => {
      vi.mocked(getFurtherInformationRequest).mockResolvedValue(withDrafts(restored('plan', 'FIR_PLAN_INFORMATION', 'COMPLETED', 'CLEAN')));
      render(
        <MemoryRouter initialEntries={['/nwl/application-id/further-information-requests/request-id/provide-information']}>
          <Routes>
            <Route path="/nwl/:applicationId/further-information-requests/:requestId/provide-information" element={<FirResponseForm acceptsDocuments={false} />} />
            <Route path="/nwl/:applicationId/further-information-requests/:requestId/submitted" element={<h1>Submitted</h1>} />
          </Routes>
        </MemoryRouter>,
      );
      await screen.findByText('You must provide the requested information here if you have not uploaded any documents.');

      await clickSubmit();
      expect(submitFurtherInformationResponse).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent('You must provide the information requested');

      fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Text answer' } });
      await clickSubmit();
      expect(submitFurtherInformationResponse).toHaveBeenCalledWith('application-id', 'request-id', { responseText: 'Text answer', documentCategories: [], documentLinks: [] });
    });

    it('does not carry files over when the page is reused for another request with no drafts', async () => {
      vi.mocked(getFurtherInformationRequest).mockImplementation(async (_app, requestId) => (requestId === 'request-1'
        ? withDrafts(restored('plan', 'FIR_PLAN_INFORMATION', 'COMPLETED', 'CLEAN'))
        : ({ ...request, furtherInformationRequestId: 'request-2', selectedDocumentCategories: ['FIR_PLAN_INFORMATION'], draftDocuments: [] } as unknown as FurtherInformationRequest)));
      render(
        <MemoryRouter initialEntries={['/nwl/application-id/further-information-requests/request-1/provide-documents']}>
          <Link to="/nwl/application-id/further-information-requests/request-2/provide-documents">next request</Link>
          <Routes>
            <Route path="/nwl/:applicationId/further-information-requests/:requestId/provide-documents" element={<FirResponseForm acceptsDocuments />} />
          </Routes>
        </MemoryRouter>,
      );
      await screen.findByText('Upload Plan information');
      await draftsShownIn('FIR_PLAN_INFORMATION');

      await act(async () => { fireEvent.click(screen.getByRole('link', { name: 'next request' })); });
      await waitFor(() => expect(getFurtherInformationRequest).toHaveBeenCalledWith('application-id', 'request-2'));
      await screen.findByText('Upload Plan information');
      await waitFor(() => expect(formGroup('FIR_PLAN_INFORMATION').closest('details')).not.toHaveAttribute('open'));

      await clickSubmit();
      expect(submitFurtherInformationResponse).not.toHaveBeenCalled();
      expect(within(formGroup('FIR_PLAN_INFORMATION')).getByText(missing('Plan information'))).toBeInTheDocument();
    });
  });


  describe('every selected document type needs a document (SYEIA-3016)', () => {
    it('shows a named error for each empty section even when additional information is entered', async () => {
      await renderForm();
      fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Some extra information' } });

      await clickSubmit();

      expect(submitFurtherInformationResponse).not.toHaveBeenCalled();
      const links = within(screen.getByRole('alert')).getAllByRole('link');
      expect(links.map((link) => link.textContent)).toEqual([missing('Plan information'), missing('Supporting documents')]);
      expect(within(formGroup('FIR_SUPPORTING_DOCUMENTS')).getByText(missing('Supporting documents'))).toBeInTheDocument();
    });

    it('only flags the sections that are still empty, and clears once a document is added', async () => {
      await renderForm('/nwl');
      upload('FIR_PLAN_INFORMATION', '1');

      await clickSubmit();
      expect(submitFurtherInformationResponse).not.toHaveBeenCalled();
      expect(formGroup('FIR_PLAN_INFORMATION')).not.toHaveClass('govuk-form-group--error');
      expect(within(formGroup('FIR_SUPPORTING_DOCUMENTS')).getByText(missing('Supporting documents'))).toBeInTheDocument();

      upload('FIR_SUPPORTING_DOCUMENTS', '2');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();

      await clickSubmit();
      expect(submitFurtherInformationResponse).toHaveBeenCalledWith('application-id', 'request-id', {
        responseText: '',
        documentCategories: ['FIR_PLAN_INFORMATION', 'FIR_SUPPORTING_DOCUMENTS'],
        documentLinks: [
          { documentId: 'doc-1', documentCategory: 'FIR_PLAN_INFORMATION' },
          { documentId: 'doc-2', documentCategory: 'FIR_SUPPORTING_DOCUMENTS' },
        ],
      });
      expect(await screen.findByRole('heading', { name: 'Submitted' })).toBeInTheDocument();
    });

    it('asks the applicant to wait while a virus scan is still running', async () => {
      await renderForm();
      upload('FIR_PLAN_INFORMATION', '1');
      upload('FIR_SUPPORTING_DOCUMENTS', '2');
      busy.FIR_SUPPORTING_DOCUMENTS = true;

      await clickSubmit();

      expect(submitFurtherInformationResponse).not.toHaveBeenCalled();
      expect(within(formGroup('FIR_SUPPORTING_DOCUMENTS')).getByText(SCAN_IN_PROGRESS)).toBeInTheDocument();
    });

    it('clears "scan in progress" once that upload finishes, even when the file is rejected (PR review)', async () => {
      await renderForm();
      upload('FIR_PLAN_INFORMATION', '1');
      busy.FIR_SUPPORTING_DOCUMENTS = true;
      await clickSubmit();
      expect(within(formGroup('FIR_SUPPORTING_DOCUMENTS')).getByText(SCAN_IN_PROGRESS)).toBeInTheDocument();

      // scan completes: the file is infected, FileUpload reports it and returns no clean document
      busy.FIR_SUPPORTING_DOCUMENTS = false;
      act(() => fileUploads.FIR_SUPPORTING_DOCUMENTS.onUploaded?.([], []));
      reject('FIR_SUPPORTING_DOCUMENTS', ['virus.pdf contains a virus. Delete the file and upload a different one.']);

      const group = formGroup('FIR_SUPPORTING_DOCUMENTS');
      expect(within(group).queryByText(SCAN_IN_PROGRESS)).not.toBeInTheDocument();
      expect(within(group).getByText(/contains a virus/)).toBeInTheDocument();
    });
  });
});
