/**
 * Works out, from the saved answers, which page an 'In Progress' task should reopen.
 * Tasks with a single page are not listed: their normal link is already correct.
 */
import { NWL_SUBSECTIONS } from '../utils/nwlProgressUtils';
import { fetchApplicationDetails, ApplicationDetailsData } from '../../ApplicationDetails/services/applicationDetailsService';
import { getObjectorDetails } from '../../ObjectorDetails/services/objectorDetailsService';
import { landDetailsService } from '../../LandDetails/services/landDetailsService';
import { getNegotiationsData } from '../../Negotiations/services/negotiationsService';
import { getAdditionalInformationData } from '../../AdditionalInformation/services/additionalInformationService';

const missing = (value: unknown) => value === undefined || value === null || value === '';

const groundsPage = (d: ApplicationDetailsData): string | undefined => {
  const page = (name: string) => `application-details/${name}`;

  if (d.type_of_use === 'new_lines') {
    return page(
      missing(d.wayleave_offer_date) || !d.wayleave_offer_documents?.length ? 'wayleave-offer' : 'standard-term'
    );
  }
  if (d.type_of_use !== 'existing_lines' || missing(d.grounds_for_application)) return undefined;

  if (d.grounds_for_application !== 'no_wayleave_exists') {
    if (missing(d.wayleave_type)) return page('wayleave-type');
    if (d.grounds_for_application === 'wayleave_expired') {
      if (missing(d.wayleave_expiry_date)) return page('wayleave-expiry-date');
    } else {
      if (!d.implied_wayleave_documents?.length) {
        return page(d.wayleave_type === 'wayleave' ? 'upload-written-wayleave' : 'upload-implied-wayleave');
      }
      if (missing(d.notice_to_terminate_date)) return page('notice-to-terminate');
      if (missing(d.termination_period_expired)) return page('termination-period-expired');
      if (d.termination_period_expired === false) return page('cannot-continue-application');
    }
  }

  if (missing(d.notice_to_remove_date)) return page('notice-to-remove');
  if (missing(d.is_notice_to_remove_clear)) return page('notice-to-remove-clear');
  if (d.is_notice_to_remove_clear === false && missing(d.notice_to_remove_unclear_explanation)) {
    return page('notice-to-remove-unclear');
  }
  if (missing(d.is_within_three_months)) return page('application-within-three-months');
  if (d.is_within_three_months === false && missing(d.application_outside_timeframe_explanation)) {
    return page('application-outside-timeframe');
  }
  return page('standard-term');
};

const personPage = (details: any, prefix: 'objector' | 'landowner' | 'representative') =>
  missing(details[`${prefix}_full_name`]) ? `${prefix}-details` : `${prefix}-address`;

type Resolver = (applicationId: string) => Promise<string | undefined>;

const resolvers: Record<string, Resolver> = {
  [NWL_SUBSECTIONS.GROUNDS_FOR_APPLICATION]: async (id) => {
    const details = await fetchApplicationDetails(id);
    return details ? groundsPage(details) : undefined;
  },
  [NWL_SUBSECTIONS.OBJECTOR_DETAILS]: async (id) => {
    const details = await getObjectorDetails(id);
    return details ? personPage(details, 'objector') : undefined;
  },
  [NWL_SUBSECTIONS.LANDOWNER_DETAILS]: async (id) => {
    const details = await getObjectorDetails(id);
    return details?.is_objector_also_landowner === false ? personPage(details, 'landowner') : undefined;
  },
  [NWL_SUBSECTIONS.REPRESENTATIVE_DETAILS]: async (id) => {
    const details = await getObjectorDetails(id);
    return details?.has_representative === true ? personPage(details, 'representative') : undefined;
  },
  [NWL_SUBSECTIONS.SITE_ADDRESS]: async (id) => {
    const land = await landDetailsService.getLandDetails(id);
    if (!land || missing(land.is_site_at_objector_address)) return undefined;
    const needsAddress =
      land.is_site_at_objector_address === false &&
      [land.site_address_line1, land.site_town, land.site_postcode].some(missing);
    return needsAddress ? 'site-address' : 'land-country';
  },
  [NWL_SUBSECTIONS.LAND_REGISTRY]: async (id) => {
    const land = await landDetailsService.getLandDetails(id);
    if (!land || missing(land.has_land_registry)) return undefined;
    return land.has_land_registry ? 'land-registry-information' : 'unregistered-land-details';
  },
  [NWL_SUBSECTIONS.IDENTIFYING_INFORMATION]: async (id) => {
    const land = await landDetailsService.getLandDetails(id);
    if (!land || missing(land.identifying_information)) return undefined;
    return missing(land.equipment_visible_from_public_road) ? 'upload-site-information' : 'equipment-visibility';
  },
  [NWL_SUBSECTIONS.NEGOTIATIONS]: async (id) => {
    const data = await getNegotiationsData(id);
    if (!data || missing(data.has_negotiations)) return undefined;
    if (!data.has_negotiations) return 'why-no-negotiations';
    return missing(data.negotiations_start_date_day) ? undefined : 'evidence-of-negotiations';
  },
  [NWL_SUBSECTIONS.ADDITIONAL_INFORMATION]: async (id) => {
    const data = await getAdditionalInformationData(id);
    if (!data || missing(data.has_related_applications)) return undefined;
    if (missing(data.has_other_information)) return 'other-important-information';
    return data.has_other_information ? 'other-important-information/details' : 'other-important-information';
  },
};

/** Page path (relative to the application) for each of the given subsections that has one. */
export const getResumePages = async (
  applicationId: string,
  subsections: string[]
): Promise<Record<string, string>> => {
  const entries = await Promise.all(
    subsections.map(async (subsection) => {
      // A failed lookup just leaves the task's normal link in place
      const page = await resolvers[subsection]?.(applicationId).catch(() => undefined);
      return [subsection, page] as const;
    })
  );
  return Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => !!entry[1]));
};
