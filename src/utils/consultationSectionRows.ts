import { WORKS_OVERVIEW_LABELS } from '../constants/worksOverviewLabels';
import {
  formatHeightMetres,
  formatSummaryNumber,
  formatSummaryValue,
  formatYesNo,
  isYes,
} from '../features/CheckYourAnswers/utils/normalizeWorksOverview';

export interface DocumentLink {
  title: string;
  key?: string;
  fileId?: string;
  documentId?: string;
}

export interface SectionRow {
  label: string;
  value: string;
  docs?: DocumentLink[];
}

const DASH = '-';

const ASSET_PRESENCE_TEXT: Record<number, string> = {
  1: 'There are poles within the sensitive areas',
  2: 'All poles are outside of the sensitive areas with only the overhead lines passing above them',
  3: 'No poles are within a sensitive area and no overhead lines pass above them',
};

const yesNo = (value: unknown): string => (typeof value === 'boolean' ? (value ? 'Yes' : 'No') : DASH);
const text = (value: unknown): string => {
  const str = value === null || value === undefined ? '' : String(value).trim();
  return str || DASH;
};
const monthYear = (month: unknown, year: unknown): string => (month && year ? `${month}/${year}` : DASH);
const yesNoString = (value: unknown): string =>
  value === 'true' || value === true ? 'Yes' : value === 'false' || value === false ? 'No' : DASH;

// Keeps only the documents the applicant selected to share in this consultation
const selectedDocsRow = (label: string, docs: any[] | undefined, selected: Set<string>): SectionRow => {
  const links: DocumentLink[] = (docs || [])
    .filter(doc => doc.title && doc.document_id && selected.has(doc.document_id))
    .map(doc => ({ title: doc.title, key: doc.s3_key || doc.file_id, fileId: doc.file_id, documentId: doc.document_id }));
  return { label, value: links.length ? links.map(link => link.title).join('\n') : DASH, docs: links };
};
/**
 * Builds the answers shown for each shareable section, using the same review data as the
 * check your answers page. Keys match the section names an applicant can select.
 */
export interface SelectedPackDocument {
  title: string;
  category: string;
  documentId?: string;
}

const WORKS_DOCUMENT_LABELS: Record<string, string> = {
  WORKS_ROAD_CLOSURE: 'Road closure documents',
  WORKS_ACCESS_ROUTES: 'Access route documents',
};

export function buildSectionRows(review: any, selectedDocuments: SelectedPackDocument[]): Record<string, SectionRow[]> {
  const sections = review?.sections || {};
  const selected = new Set(selectedDocuments.flatMap(doc => (doc.documentId ? [doc.documentId] : [])));

  const overview = sections.projectDetails?.overview;
  const project = {
    ...(overview?.project_details || {}),
    ...(overview?.application_project_overview || {}),
    project_name: overview?.application_project_overview?.project_name || overview?.project_details?.project_name,
    project_description: overview?.application_project_overview?.project_description || overview?.project_details?.project_description,
    projectDescription: overview?.application_project_overview?.projectDescription || overview?.project_details?.projectDescription,
  };
  const projectName = project.project_name || overview?.application_relations?.[0]?.project_name;

  const projectOverview: SectionRow[] = [
    { label: 'Project name', value: text(projectName) },
    { label: 'Project description', value: text(project.project_description || project.projectDescription) },
    { label: 'Plan reference', value: text(project.plan_reference) },
    {
      label: 'Earliest work start date',
      value: monthYear(project.earliest_work_start_date_month, project.earliest_work_start_date_year),
    },
    {
      label: 'Latest work start date',
      value: monthYear(project.latest_work_start_date_month, project.latest_work_start_date_year),
    },
    { label: 'Max structure height (m)', value: text(project.max_structure_height_m) },
    { label: 'Related applications', value: yesNoString(project.has_related_applications) },
    ...(project.has_related_applications === 'true' && project.related_applications_details
      ? [{ label: 'Related application details', value: text(project.related_applications_details) }]
      : []),
    { label: 'Related CPO', value: yesNoString(project.has_related_cpo) },
    ...(project.has_related_cpo === 'true' && project.related_cpo_details
      ? [{ label: 'Related CPO details', value: text(project.related_cpo_details) }]
      : []),
    selectedDocsRow('Plan information documents', overview?.planDocuments, selected),
  ];

  const assetList: any[] = sections.projectDetails?.assetInformation?.length ? sections.projectDetails.assetInformation : [{}];
  const assets: SectionRow[] = assetList.flatMap(asset => [
    { label: 'Standard specification reference number', value: text(asset.standard_specification_reference_number) },
    {
      label: 'Type of line',
      value: asset.type_of_line ? asset.type_of_line.charAt(0).toUpperCase() + asset.type_of_line.slice(1) : DASH,
    },
    ...(String(asset.type_of_line || '').toLowerCase() === 'transmission'
      ? [{ label: 'TORI/NOI code for this project', value: text(asset.tori_noi_code) }]
      : []),
    { label: 'Line voltage', value: text(asset.line_voltage) },
    { label: 'Line length', value: text(asset.line_length) },
  ]);

  const works = sections.worksOverview || null;
  const worksRows: SectionRow[] = [
    { label: WORKS_OVERVIEW_LABELS.ADDING_REPLACING_POLES, value: formatYesNo(works?.addingOrReplacingPoles) },
    ...(isYes(works?.addingOrReplacingPoles)
      ? [
          { label: WORKS_OVERVIEW_LABELS.POLE_MATERIAL, value: formatSummaryValue(works?.poleMaterial) },
          { label: WORKS_OVERVIEW_LABELS.CHEMICAL_TREATMENTS, value: formatSummaryValue(works?.chemicalTreatments) },
          { label: WORKS_OVERVIEW_LABELS.POLES_ADDED, value: formatSummaryNumber(works?.polesAdded) },
          { label: WORKS_OVERVIEW_LABELS.POLES_REPLACED, value: formatSummaryNumber(works?.polesReplaced) },
          { label: WORKS_OVERVIEW_LABELS.TALLEST_NEW_POLE_HEIGHT, value: formatHeightMetres(works?.tallestNewPoleHeight) },
          { label: WORKS_OVERVIEW_LABELS.POLE_COMMENTS, value: formatSummaryValue(works?.poleComments) },
        ]
      : []),
    { label: WORKS_OVERVIEW_LABELS.ADDING_REPLACING_LINES, value: formatYesNo(works?.addingOrReplacingLines) },
    ...(isYes(works?.addingOrReplacingLines)
      ? [{ label: WORKS_OVERVIEW_LABELS.OVERHEAD_LINE_DESCRIPTION, value: formatSummaryValue(works?.overheadLineDescription) }]
      : []),
    { label: WORKS_OVERVIEW_LABELS.ESTIMATED_DURATION, value: formatSummaryValue(works?.estimatedDuration) },
    { label: WORKS_OVERVIEW_LABELS.VEHICLES_REQUIRED, value: formatSummaryValue(works?.vehiclesRequired) },
    { label: WORKS_OVERVIEW_LABELS.ROAD_CLOSURES, value: formatYesNo(works?.roadClosuresRequired) },
    ...(isYes(works?.roadClosuresRequired)
      ? [{ label: WORKS_OVERVIEW_LABELS.ROAD_CLOSURES_DETAILS, value: formatSummaryValue(works?.roadClosuresDetails) }]
      : []),
    { label: WORKS_OVERVIEW_LABELS.EXCAVATION_REQUIRED, value: formatYesNo(works?.excavationRequired) },
    ...(isYes(works?.excavationRequired)
      ? [{ label: WORKS_OVERVIEW_LABELS.EXCAVATION_DETAILS, value: formatSummaryValue(works?.excavationDetails) }]
      : []),
    { label: WORKS_OVERVIEW_LABELS.VEGETATION_CLEARANCE, value: formatYesNo(works?.vegetationClearanceRequired) },
    ...(isYes(works?.vegetationClearanceRequired)
      ? [{ label: WORKS_OVERVIEW_LABELS.VEGETATION_DETAILS, value: formatSummaryValue(works?.vegetationClearanceDetails) }]
      : []),
    { label: WORKS_OVERVIEW_LABELS.REMOVING_EQUIPMENT, value: formatYesNo(works?.removingExistingEquipment) },
    ...(isYes(works?.removingExistingEquipment)
      ? [{ label: WORKS_OVERVIEW_LABELS.REMOVAL_DESCRIPTION, value: formatSummaryValue(works?.removalDescription) }]
      : []),
    ...Object.entries(WORKS_DOCUMENT_LABELS).flatMap(([category, label]) => {
      const docs = selectedDocuments.filter(doc => doc.category === category);
      return docs.length
        ? [{ label, value: docs.map(doc => doc.title).join('\n'), docs: docs.map(doc => ({ title: doc.title, documentId: doc.documentId })) }]
        : [];
    }),
  ];

  const routes: any[] = Array.isArray(sections.location?.route) ? sections.location.route : [];
  const routeRows: SectionRow[] = routes.length
    ? routes.flatMap((route, index) => {
        const points = (route.gridPoints || []).map((point: any) => `${point.easting}, ${point.northing}`).join('\n');
        const justification = route.disconnected_route_justification || route.disconnectedroute_justification;
        return [
          { label: `Route ${String.fromCharCode(65 + index)} (easting, northing)`, value: points || DASH },
          ...(justification ? [{ label: 'Disconnected route justification', value: justification }] : []),
        ];
      })
    : [{ label: 'Route', value: DASH }];

  const checks = sections.sensitiveAreaChecks;
  const layers: string[] = Array.isArray(checks?.layers) ? checks.layers : [];
  const sensitiveCheck: SectionRow[] = [
    { label: 'Tolerance required', value: yesNo(checks?.tolerance_required) },
    { label: 'Tolerance', value: typeof checks?.tolerance_value === 'number' ? `${checks.tolerance_value}m` : DASH },
    { label: 'Sensitive areas the route passes through', value: layers.length ? layers.join('\n') : DASH },
  ];

  const reviewData = sections.sensitiveAreaReview;
  const manualLayers = [...(reviewData?.manual?.selected || []), ...(reviewData?.manual?.customAdded || [])];
  const manualNames: string[] = Array.from(new Set(manualLayers.map((layer: any) => layer.layerName).filter(Boolean)));
  const sensitiveReview: SectionRow[] = [
    { label: 'Other areas the route passes through', value: manualNames.length ? manualNames.join('\n') : DASH },
    selectedDocsRow('Environmental and archaeological documents', reviewData?.application_documents, selected),
    { label: 'Poles/lines within sensitive areas', value: ASSET_PRESENCE_TEXT[reviewData?.asset_presence_option_id] || DASH },
  ];

  const parishList: any[] = Array.isArray(sections.parishes) ? sections.parishes : [];
  const parishes: SectionRow[] = [
    { label: 'Parishes', value: parishList.length ? parishList.map(parish => parish.parish_name).join('\n') : DASH },
  ];

  const questions = sections.supportingInformation?.supportingQuestions;
  const supporting: SectionRow[] = [
    { label: 'Have all wayleaves been obtained?', value: yesNo(questions?.wayleaves_obtained) },
    ...(questions?.wayleaves_obtained === false
      ? [{ label: 'Why have all wayleaves not been obtained?', value: text(questions.wayleaves_not_obtained_reason) }]
      : []),
    {
      label: 'I confirm that the works will comply with The Electricity Safety, Quality and Continuity Regulations 2002',
      value: yesNo(questions?.esqcr_2002_compliance_confirmed),
    },
    { label: 'Do you have any further supporting documents to provide?', value: yesNo(questions?.has_additional_supporting_documents) },
    { label: 'Do you have any comments to make in support of your application?', value: text(questions?.applicant_supporting_comments) },
    selectedDocsRow('Supporting information documents', sections.supportingInformation?.supportingDocuments, selected),
  ];

  const eia = sections.supportingInformation?.eiaFees;
  const eiaRows: SectionRow[] = [
    {
      label: 'Does this application require a full EIA?',
      value: eia && eia.is_eia_development !== undefined ? yesNo(eia.is_eia_development) : DASH,
    },
    {
      label: 'Is this application for screening only?',
      value:
        eia && eia.is_eia_development !== undefined && !eia.is_eia_development
          ? 'No'
          : eia && eia.screening_only !== undefined
            ? yesNo(eia.screening_only)
            : DASH,
    },
  ];

  return {
    'Project overview': projectOverview,
    Assets: assets,
    'Works overview': worksRows,
    Route: routeRows,
    'Sensitive area check': sensitiveCheck,
    'Sensitive area review': sensitiveReview,
    Parishes: parishes,
    'Supporting information': supporting,
    'EIA Fees': eiaRows,
  };
}
