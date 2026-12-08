import { act, fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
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
        triggerUpload: async () => ({ uploadedFiles: [], applicationDocuments: [], scanErrors: [] }),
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
const upload = (category: string, id: string) =>
  act(() => fileUploads[category].onUploaded?.([], [{ documentId: `doc-${id}`, fileId: `file-${id}`, category }]));
const clickSubmit = () => act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Submit' })); });
const formGroup = (category: string) => document.getElementById(`fir-upload-${category}`)!;

describe('FirResponseForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(fileUploads)) delete fileUploads[key];
    for (const key of Object.keys(busy)) delete busy[key];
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

    it('does not submit while a rejected file error is showing', async () => {
      await renderForm();
      upload('FIR_PLAN_INFORMATION', '1');
      upload('FIR_SUPPORTING_DOCUMENTS', '2');
      reject('FIR_PLAN_INFORMATION', [SIZE_ERROR]);

      await clickSubmit();

      expect(submitFurtherInformationResponse).not.toHaveBeenCalled();
      expect(within(screen.getByRole('alert')).getByRole('link', { name: SIZE_ERROR })).toBeInTheDocument();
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
      const planGroup = formGroup('FIR_PLAN_INFORMATION');
      expect(planGroup.closest('details')).toHaveAttribute('open');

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

      await clickSubmit();

      expect(submitFurtherInformationResponse).not.toHaveBeenCalled();
      expect(formGroup('FIR_PLAN_INFORMATION')).not.toHaveClass('govuk-form-group--error');
      expect(within(formGroup('FIR_SUPPORTING_DOCUMENTS')).getByText(missing('Supporting documents'))).toBeInTheDocument();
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
  });
});
