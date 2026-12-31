import React, { useEffect, useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSaveForLater } from './useSaveForLater';
import { saveForLaterRequest } from '../services/nwlSaveForLaterService';

vi.mock('../services/nwlSaveForLaterService', () => ({ saveForLaterRequest: vi.fn() }));
vi.mock('../../../hooks/useGetApplicationId', () => ({ useGetApplicationId: () => 'app-1' }));

const Page = () => {
  const [name, setName] = useState('');
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    setName('from server');
    setLoaded(true);
  }, []);
  const saveForLater = useSaveForLater({
    subsection: 'Assets',
    values: { name },
    ready: loaded,
  });
  return (
    <>
      <input aria-label="name" value={name} onChange={(e) => setName(e.target.value)} />
      <button onClick={saveForLater.save} disabled={!saveForLater.isReady}>Save for later</button>
      <p>{saveForLater.error}</p>
    </>
  );
};

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/nwl/app-1/some-page']}>
      <Routes>
        <Route path="/nwl/:applicationId/some-page" element={<Page />} />
        <Route path="/nwl/:applicationId/task-list" element={<p>Task list</p>} />
      </Routes>
    </MemoryRouter>
  );

const clickSave = async () => {
  const button = screen.getByRole('button', { name: 'Save for later' });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
};

describe('useSaveForLater', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(saveForLaterRequest).mockResolvedValue(undefined);
  });

  it('reports no change when the saved answers are untouched', async () => {
    renderPage();
    await clickSave();
    await screen.findByText('Task list');
    expect(saveForLaterRequest).toHaveBeenCalledWith('app-1', expect.objectContaining({
      data: { name: 'from server' },
      changed: false,
    }));
  });

  it('sends a cleared answer as a change', async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('name'), { target: { value: '' } });
    await clickSave();
    await screen.findByText('Task list');
    expect(saveForLaterRequest).toHaveBeenCalledWith('app-1', expect.objectContaining({
      data: { name: '' },
      changed: true,
    }));
  });

  it('stays on the page with an error when saving fails', async () => {
    vi.mocked(saveForLaterRequest).mockRejectedValue(new Error('offline'));
    renderPage();
    await clickSave();
    expect(await screen.findByText(/could not be saved/)).toBeInTheDocument();
    expect(screen.queryByText('Task list')).not.toBeInTheDocument();
  });
});
