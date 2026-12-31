import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BreadcrumbProvider } from '../../../context/BreadcrumbContext';
import AssetInformationForm from './AssetInformationForm';

const mocks = vi.hoisted(() => ({
  fetchAssets: vi.fn(), createAsset: vi.fn(), updateAsset: vi.fn(),
  manageConsultation: vi.fn(), assets: [] as Array<Record<string, unknown>>,
  readOnly: false,
}));

vi.mock('../../../hooks/useAssets', () => ({
  useAssets: () => ({ assets: mocks.assets, loading: false, fetchAssets: mocks.fetchAssets, updateAsset: mocks.updateAsset }),
}));
vi.mock('../../../hooks/useApplication', () => ({
  useApplication: () => ({ application: null, fetchApplication: vi.fn() }),
}));
vi.mock('../../../context/AuthUserContext', () => ({
  useAuthUserContext: () => ({ user: { user_id: 'user-1' } }),
}));
vi.mock('../../../hooks/usePreventEditSubmitted', () => ({ useApplicationReadOnly: () => mocks.readOnly }));
vi.mock('../../../hooks/useGetApplicationId', () => ({ useGetApplicationId: () => 'app-1' }));
vi.mock('../../../hooks/useConsultationDetails', () => ({
  useConsultationDetails: () => ({ consultations: [], loading: false }),
}));
vi.mock('../../../services/asset-service', () => ({ createAsset: mocks.createAsset }));
vi.mock('../../../services/consultationService', () => ({ managePublicConsultationByVoltage: mocks.manageConsultation }));

function renderPage() {
  return render(
    <BreadcrumbProvider>
      <MemoryRouter initialEntries={['/s-37/app-1/asset-information']}>
        <Routes>
          <Route path="/s-37/:applicationId/asset-information" element={<AssetInformationForm />} />
          <Route path="/s-37/:applicationId/task-list" element={<h1>Task list</h1>} />
        </Routes>
      </MemoryRouter>
    </BreadcrumbProvider>
  );
}

describe('S37 asset save for later', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.assets = [];
    mocks.readOnly = false;
    mocks.fetchAssets.mockResolvedValue(true);
    mocks.createAsset.mockResolvedValue({});
    mocks.updateAsset.mockResolvedValue({});
    mocks.manageConsultation.mockResolvedValue({});
  });

  it('saves an incomplete draft and returns to the task list', async () => {
    renderPage();
    const button = screen.getByRole('button', { name: 'Save for later' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Standard specification reference number'), { target: { value: 'ABC123' } });
    fireEvent.click(button);
    await waitFor(() => expect(mocks.createAsset).toHaveBeenCalledWith(expect.objectContaining({
      applicationId: 'app-1', saveForLater: true,
      assets: [expect.objectContaining({ standardSpecificationReferenceNumber: 'ABC123', lineLength: null, typeOfLine: '', lineVoltage: '' })],
    })));
    expect(await screen.findByRole('heading', { name: 'Task list' })).toBeInTheDocument();
  });

  it('retains final-save validation and validates supplied draft answers', async () => {
    renderPage();
    const button = screen.getByRole('button', { name: 'Save for later' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(screen.getByText('There is a problem')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Standard specification reference number'), { target: { value: 'bad ref' } });
    fireEvent.click(button);
    expect(mocks.createAsset).not.toHaveBeenCalled();
    expect(screen.getAllByText(/only contain letters and numbers/i).length).toBeGreaterThan(0);
  });

  it('retains the page and allows a retry if saving fails', async () => {
    mocks.createAsset.mockRejectedValue(new Error('save failed'));
    renderPage();
    const button = screen.getByRole('button', { name: 'Save for later' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    expect(await screen.findByText('Unable to save assets. Please try again.')).toBeInTheDocument();
    expect(button).toBeEnabled();
    expect(screen.queryByRole('heading', { name: 'Task list' })).not.toBeInTheDocument();
  });

  it('resumes an existing draft and updates it instead of creating another asset', async () => {
    mocks.assets = [{
      assetId: 'asset-1', standardSpecificationReferenceNumber: 'ABC123',
      typeOfLine: 'distribution', lineVoltage: '', lineLength: 0,
    }];
    renderPage();
    const button = screen.getByRole('button', { name: 'Save for later' });
    await waitFor(() => expect(screen.getByLabelText('Standard specification reference number')).toHaveValue('ABC123'));
    expect(screen.getByLabelText('Line length')).toHaveValue('0');
    fireEvent.click(button);
    await waitFor(() => expect(mocks.updateAsset).toHaveBeenCalledWith(expect.objectContaining({
      saveForLater: true,
      assets: [expect.objectContaining({ assetId: 'asset-1', lineLength: 0, typeOfLine: 'distribution' })],
    })));
    expect(mocks.createAsset).not.toHaveBeenCalled();
  });

  it('prevents saving if existing answers failed to load', async () => {
    mocks.fetchAssets.mockResolvedValue(false);
    renderPage();
    expect(await screen.findByText(/Unable to load assets/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save for later' })).toBeDisabled();
  });

  it('does not offer draft saving in read-only mode', async () => {
    mocks.readOnly = true;
    renderPage();
    await waitFor(() => expect(mocks.fetchAssets).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Save for later' })).not.toBeInTheDocument();
  });
});
