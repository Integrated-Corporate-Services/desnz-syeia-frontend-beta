import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AssetsReview from './AssetsReview';
import nwlAssetService from '../services/nwlAssetService';
import { saveForLaterRequest } from '../../services/nwlSaveForLaterService';

vi.mock('../../../../components/PageTitle', () => ({ default: () => null }));
vi.mock('../../../../context/BreadcrumbContext', () => ({ useBreadcrumb: () => undefined }));
vi.mock('../services/nwlAssetService', () => ({
  default: { getAssetsByApplicationId: vi.fn(), deleteAsset: vi.fn() },
}));
vi.mock('../../services/nwlSaveForLaterService', () => ({ saveForLaterRequest: vi.fn() }));

const asset = {
  asset_id: 'asset-1',
  line_voltage: '11kV',
  line_types: ['stay'],
  component_descriptions: {},
  created_at: '',
};

const renderPage = () => render(
  <MemoryRouter initialEntries={['/nwl/app-1/assets-review']}>
    <Routes>
      <Route path="/nwl/:applicationId/assets-review" element={<AssetsReview />} />
      <Route path="/nwl/:applicationId/task-list" element={<p>Task list destination</p>} />
    </Routes>
  </MemoryRouter>
);

describe('AssetsReview save for later', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(nwlAssetService.getAssetsByApplicationId).mockResolvedValue({
      application_id: 'app-1',
      assets_metadata_id: 'metadata-1',
      assets: [asset],
      assets_match_plan: false,
      created_at: '',
      updated_at: '',
    });
    vi.mocked(saveForLaterRequest).mockResolvedValue(undefined);
  });

  it('saves the existing review and returns to the task list', async () => {
    renderPage();
    const save = screen.getByRole('button', { name: 'Save for later' });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await screen.findByText('Task list destination');
    expect(saveForLaterRequest).toHaveBeenCalledWith('app-1', expect.objectContaining({
      subsection: 'Assets',
      data: { assetIds: ['asset-1'] },
      changed: false,
    }));
  });

  it('allows saving an empty review after an asset is removed', async () => {
    vi.mocked(nwlAssetService.deleteAsset).mockResolvedValue(undefined);
    renderPage();
    const save = screen.getByRole('button', { name: 'Save for later' });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(screen.getByRole('link', { name: /remove asset 1/i }));
    await waitFor(() => expect(screen.queryByRole('link', { name: /remove asset 1/i })).not.toBeInTheDocument());
    expect(save).toBeEnabled();
    fireEvent.click(save);
    await screen.findByText('Task list destination');
    expect(saveForLaterRequest).toHaveBeenCalledWith('app-1', expect.objectContaining({
      data: { assetIds: [] },
      changed: true,
    }));
  });

  it('keeps the user on the review page if saving fails', async () => {
    vi.mocked(saveForLaterRequest).mockRejectedValue(new Error('offline'));
    renderPage();
    const save = screen.getByRole('button', { name: 'Save for later' });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    expect(await screen.findByRole('alert')).toHaveTextContent('Your progress could not be saved');
    expect(screen.queryByText('Task list destination')).not.toBeInTheDocument();
  });

  it('prevents saving until asset removal finishes', async () => {
    let finishRemoval: () => void = () => undefined;
    vi.mocked(nwlAssetService.deleteAsset).mockReturnValue(new Promise<void>(resolve => {
      finishRemoval = resolve;
    }));
    renderPage();
    const save = screen.getByRole('button', { name: 'Save for later' });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(screen.getByRole('link', { name: /remove asset 1/i }));
    expect(save).toBeDisabled();
    finishRemoval();
    await waitFor(() => expect(save).toBeEnabled());
  });

  it('does not allow saving when the asset list fails to load', async () => {
    vi.mocked(nwlAssetService.getAssetsByApplicationId).mockRejectedValue(new Error('offline'));
    renderPage();
    expect(await screen.findByText('Failed to load assets')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save for later' })).toBeDisabled();
  });
});
