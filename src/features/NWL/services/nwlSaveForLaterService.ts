import { buildBackendUrl } from '../../../utils/apiConfig';
import { getCsrfHeaders } from '../../../utils/csrf';
import { generateCorrelationId } from '../../../utils/correlationId';

/** Module whose tables the answers are written to. */
export type SaveForLaterSection =
  | 'application-details'
  | 'land-details'
  | 'objector-details'
  | 'negotiations'
  | 'additional-information'
  | 'asset'
  | 'assets-metadata';

export interface SaveForLaterPayload {
  subsection: string;
  section?: SaveForLaterSection;
  data: object;
  context?: object;
  assetId?: string;
  changed: boolean;
}

export const saveForLaterRequest = async (
  applicationId: string,
  payload: SaveForLaterPayload
): Promise<void> => {
  const response = await fetch(buildBackendUrl(`/api/nwl/${applicationId}/save-for-later`), {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Correlation-ID': generateCorrelationId(),
      ...getCsrfHeaders(),
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(`Save for later failed with status ${response.status}`);
  }
};
