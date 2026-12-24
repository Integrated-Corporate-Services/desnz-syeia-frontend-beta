import { buildBackendUrl } from '../../../../utils/apiConfig';
import { generateCorrelationId } from '../../../../utils/correlationId';
import { fetchCsrfToken, getCsrfHeaders } from '../../../../utils/csrf';
import { EMPTY_ORDER_DETAILS } from '../constants/orderDetailsConstants';
import type { OrderDetails, OrderDetailsResponse, OrderStep } from '../types/orderDetails';

type Versions = { content_version: number; row_version: number };

type OrderDetailsApiResponse = Versions & {
  application_id: string;
  order_name: string;
  purpose: string;
  can_edit: boolean;
  includes_special_land?: boolean | null;
  exchange_land?: boolean | null;
  has_related_applications?: boolean | null;
  related_applications?: OrderDetails['relatedApplications'];
};

const PAGES: Partial<Record<OrderStep, { pageId: string; field?: string; key?: keyof OrderDetails }>> = {
  name: { pageId: 'order-name', field: 'order_name', key: 'orderName' },
  purpose: { pageId: 'purpose', field: 'purpose', key: 'purpose' },
  'special-land': { pageId: 'special-land', field: 'includes_special_land', key: 'includesSpecialLand' },
  'exchange-land': { pageId: 'exchange-land', field: 'exchange_land', key: 'exchangeLand' },
  'related-applications': { pageId: 'related-applications', field: 'has_related_applications', key: 'hasRelatedApplications' },
  'related-applications-list': { pageId: 'related-applications-list', field: 'related_applications', key: 'relatedApplications' },
  check: { pageId: 'check' },
};

// Latest versions seen per application in this tab; every GET and PATCH refreshes them.
const versions = new Map<string, Versions>();

const endpoint = (applicationId: string) => buildBackendUrl(`/api/cpo/${applicationId}/order-details`);

async function readResponse(applicationId: string, response: Response): Promise<OrderDetailsResponse> {
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    // Validation and stale-version messages are written for the applicant; other failures use fixed copy.
    const message = (response.status === 400 || response.status === 409) && typeof body.message === 'string'
      ? body.message
      : response.status === 401 ? 'Your session has expired. Sign in again.'
        : response.status === 403 ? 'You do not have permission to update this application.'
          : response.status === 409 ? 'Only draft compulsory purchase order applications can be updated.'
            : 'Unable to load or save order details. Try again.';
    throw Object.assign(new Error(message), { status: response.status });
  }
  const result: OrderDetailsApiResponse = await response.json();
  const mapped: OrderDetailsResponse = {
    details: {
      ...EMPTY_ORDER_DETAILS, orderName: result.order_name ?? '', purpose: result.purpose ?? '',
      includesSpecialLand: result.includes_special_land ?? null,
      exchangeLand: result.exchange_land ?? null,
      hasRelatedApplications: result.has_related_applications ?? null,
      relatedApplications: result.related_applications ?? [],
    },
    documents: [],
    canEdit: result.can_edit,
  };
  versions.set(applicationId, { content_version: result.content_version, row_version: result.row_version });
  return mapped;
}

export const cpoOrderDetailsService = {
  get: async (applicationId: string): Promise<OrderDetailsResponse> =>
    readResponse(applicationId, await fetch(endpoint(applicationId), {
      credentials: 'include',
      headers: { 'X-Correlation-ID': generateCorrelationId() },
    })),

  save: async (applicationId: string, step: string, changes: Partial<OrderDetails>, saveForLater: boolean): Promise<OrderDetailsResponse> => {
    const page = PAGES[step as OrderStep];
    if (!page) throw new Error('Unable to save this order details page. Return to the task list and try again.');

    let headers = getCsrfHeaders();
    if (!headers['X-CSRF-Token']) {
      await fetchCsrfToken();
      headers = getCsrfHeaders();
    }
    if (!headers['X-CSRF-Token']) throw new Error('Unable to obtain CSRF token. Refresh the page.');

    if (!versions.has(applicationId)) await cpoOrderDetailsService.get(applicationId);
    const currentVersions = versions.get(applicationId)!;
    return readResponse(applicationId, await fetch(endpoint(applicationId), {
      method: 'PATCH', credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Correlation-ID': generateCorrelationId(), ...headers },
      body: JSON.stringify({
        expected_content_version: currentVersions.content_version,
        expected_row_version: currentVersions.row_version,
        page_id: page.pageId,
        saveForLater,
        data: page.field && page.key ? {
          [page.field]: changes[page.key] ?? (
            page.key === 'orderName' || page.key === 'purpose' ? ''
              : page.key === 'relatedApplications' ? [] : null
          ),
        } : {},
      }),
    }));
  },
};

export function nextOrderStep(step: OrderStep, details: OrderDetails, addAnother: boolean | null): OrderStep | null {
  switch (step) {
    case 'name': return 'purpose';
    case 'purpose': return 'check';
    case 'special-land': return details.includesSpecialLand ? 'exchange-land' : 'related-applications';
    case 'exchange-land': return 'related-applications';
    case 'related-applications': return details.hasRelatedApplications ? (details.relatedApplications.length ? 'related-applications-list' : 'add-related-application') : 'check';
    case 'add-related-application': return 'related-applications-list';
    case 'related-applications-list': return addAnother ? 'add-related-application' : 'check';
    case 'check': return null;
  }
}
