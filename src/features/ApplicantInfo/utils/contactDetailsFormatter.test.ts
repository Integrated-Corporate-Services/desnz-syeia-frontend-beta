import { describe, expect, it } from 'vitest';
import { formatContactDetails as formatS37 } from './contactDetailsFormatter';
import { formatContactDetails as formatNwl } from '../../NWL/ApplicantInfo/utils/contactDetailsFormatter';
import { formatContactDetails as formatCpo } from '../../CPO/CheckApplicantDetails/utils/contactDetailsFormatter';
import type { ApplicationParty } from '../../../types/application';

const party = {
  organisation_name: 'Example Network Operator Ltd',
  contact_person_name: 'Test Contact',
  contact_person_line1: '1 Example Street',
  contact_person_line2: 'Example Business Park',
  contact_person_city: 'Exampletown',
  contact_person_county: 'Exampleshire',
  contact_person_postcode: 'EX1 1AA',
} as ApplicationParty;

describe.each([
  ['S37', formatS37],
  ['NWL', formatNwl],
  ['CPO', formatCpo],
])('%s formatContactDetails', (_journey, format) => {
  it('reads the contact person county sent by the backend', () => {
    expect(format(party).address).toEqual({
      line1: '1 Example Street',
      line2: 'Example Business Park',
      city: 'Exampletown',
      county: 'Exampleshire',
      postcode: 'EX1 1AA',
    });
  });

  it('returns an empty address when there is no party', () => {
    expect(format(undefined).address).toEqual({
      line1: undefined,
      line2: undefined,
      city: undefined,
      county: undefined,
      postcode: undefined,
    });
  });
});
