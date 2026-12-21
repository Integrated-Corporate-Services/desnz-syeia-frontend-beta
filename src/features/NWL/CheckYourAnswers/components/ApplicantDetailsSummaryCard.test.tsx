import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ApplicantDetailsSummaryCard } from './ApplicantDetailsSummaryCard';

const APP_ID = '3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';

const addressLines = (value: HTMLElement) =>
  Array.from(value.childNodes)
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent);

function renderCard(data: Record<string, unknown>) {
  render(
    <MemoryRouter>
      <ApplicantDetailsSummaryCard data={data} applicationId={APP_ID} canEdit={false} />
    </MemoryRouter>
  );
  return screen.getByText('Address').closest('.govuk-summary-list__row') as HTMLElement;
}

describe('ApplicantDetailsSummaryCard address', () => {
  it('shows town or city and county between the address lines and the postcode', () => {
    const row = renderCard({
      address_line1: '1 Example Street',
      address_line2: 'Example Business Park',
      town_city: 'Exampletown',
      county: 'Exampleshire',
      postcode: 'EX1 1AA',
    });

    const value = row.querySelector('.govuk-summary-list__value') as HTMLElement;
    expect(addressLines(value)).toEqual([
      '1 Example Street',
      'Example Business Park',
      'Exampletown',
      'Exampleshire',
      'EX1 1AA',
    ]);
  });

  it('leaves out address parts that are missing', () => {
    const row = renderCard({ address_line1: '1 Example Street', town_city: null, county: '', postcode: 'EX1 1AA' });

    const value = row.querySelector('.govuk-summary-list__value') as HTMLElement;
    expect(addressLines(value)).toEqual(['1 Example Street', 'EX1 1AA']);
  });
});
