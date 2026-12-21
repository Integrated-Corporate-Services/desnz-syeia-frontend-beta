import { describe, expect, it } from 'vitest';
import { formatContactDetails as formatS37 } from './contactDetailsFormatter';
import { formatContactDetails as formatNwl } from '../../NWL/ApplicantInfo/utils/contactDetailsFormatter';
import { formatContactDetails as formatCpo } from '../../CPO/CheckApplicantDetails/utils/contactDetailsFormatter';
import type { ApplicationParty } from '../../../types/application';

const party = {
  organisation_name: 'National Grid Electricity Distribution',
  contact_person_name: 'Hannah Martin',
  contact_person_line1: 'HERALD WAY',
  contact_person_line2: 'EAST MIDLANDS AIRPORT',
  contact_person_city: 'DERBY City',
  contact_person_county: 'Derbyshire',
  contact_person_postcode: 'DE74 2TU',
} as ApplicationParty;

describe.each([
  ['S37', formatS37],
  ['NWL', formatNwl],
  ['CPO', formatCpo],
])('%s formatContactDetails', (_journey, format) => {
  it('reads the contact person county sent by the backend', () => {
    expect(format(party).address).toEqual({
      line1: 'HERALD WAY',
      line2: 'EAST MIDLANDS AIRPORT',
      city: 'DERBY City',
      county: 'Derbyshire',
      postcode: 'DE74 2TU',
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
