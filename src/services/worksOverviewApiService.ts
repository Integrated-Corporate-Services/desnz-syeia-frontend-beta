import { WorksOverviewRequest } from '../types/works';
import { buildBackendUrl } from '../utils/apiConfig';
import { getCsrfHeaders } from '../utils/csrf';

// Fetch WorksOverview by applicationId
export async function getWorksOverview(applicationId: string) {
  const response = await fetch(buildBackendUrl(`/api/applications/${applicationId}/works-overview`), {
    method: 'GET',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  if (!response.ok) {
    if (response.status === 404) return null;
    throw new Error('Failed to fetch works overview');
  }
  return response.json();
}

// Create WorksOverview
export async function createWorksOverview(payload: WorksOverviewRequest) {
  const response = await fetch(buildBackendUrl('/api/applications/works-overview'), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...getCsrfHeaders(),
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || error.error || 'Failed to create works overview');
  }
  return response.json();
}

// Update WorksOverview
export async function updateWorksOverview(applicationId: string, payload: WorksOverviewRequest) {
  const response = await fetch(buildBackendUrl(`/api/applications/works-overview/${applicationId}`), {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...getCsrfHeaders(),
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || error.error || 'Failed to update works overview');
  }
  return response.json();
}
