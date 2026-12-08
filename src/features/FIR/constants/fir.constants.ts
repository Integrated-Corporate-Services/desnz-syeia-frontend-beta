export const FIR_CATEGORY_LABELS: Record<string, string> = {
  FIR_PLAN_INFORMATION: 'Plan information',
  FIR_ENVIRONMENTAL_AND_ARCHAEOLOGICAL: 'Environmental and archaeological',
  FIR_SUPPORTING_DOCUMENTS: 'Supporting documents',
  FIR_NWL_NOTICE_TO_REMOVE: 'Notice to Remove',
  FIR_NWL_EXPIRED_WAYLEAVE: 'Expired wayleave',
  FIR_NWL_TERMINATED_WAYLEAVE: 'Terminated wayleave',
  FIR_NWL_NOTICE_TO_TERMINATE: 'Notice to Terminate',
  FIR_NWL_WAYLEAVE_NOTICE: 'Wayleave notice',
  FIR_NWL_LAND_REGISTRY: 'Land registry',
  FIR_NWL_SITE_INFORMATION: 'Site information',
  FIR_NWL_UNREGISTERED_LAND: 'Unregistered land details',
  FIR_NWL_APPLICATION_PLAN: 'Application plan',
  FIR_NWL_EVIDENCE_OF_NEGOTIATIONS: 'Evidence of negotiations',
  FIR_NWL_ADDITIONAL_DOCUMENTS: 'Additional documents',
  FIR_CPO_ORDER_DOCUMENTS: 'The order documents',
  FIR_CPO_STATEMENT_OF_REASONS: 'Statement of reasons and related documents',
  FIR_CPO_SCHEDULE_OF_LAND: 'Schedule of land',
  FIR_CPO_ENVIRONMENTAL_INFORMATION: 'Environmental information',
  FIR_CPO_SUPPORTING_EVIDENCE: 'Supporting evidence',
  FIR_CPO_ADDITIONAL_DOCUMENTS: 'Additional documents',
  FIR_CPO_EXECUTIVE_SUMMARY: 'Executive summary',
  FIR_CPO_NEWSPAPER_NOTICE: 'Newspaper notice',
  FIR_CPO_SITE_NOTICE: 'Site notice',
  FIR_CPO_STATEMENT_OF_SERVICE: 'Statement of service',
};

export const S37_FIR_CATEGORY_GROUPS: Array<{ heading?: string; categories: string[] }> = [
  {
    categories: [
      'FIR_PLAN_INFORMATION',
      'FIR_ENVIRONMENTAL_AND_ARCHAEOLOGICAL',
      'FIR_SUPPORTING_DOCUMENTS',
    ],
  },
];

export const NWL_FIR_CATEGORY_GROUPS: Array<{ heading: string; categories: string[] }> = [
  {
    heading: 'Application details',
    categories: [
      'FIR_NWL_NOTICE_TO_REMOVE',
      'FIR_NWL_EXPIRED_WAYLEAVE',
      'FIR_NWL_TERMINATED_WAYLEAVE',
      'FIR_NWL_NOTICE_TO_TERMINATE',
      'FIR_NWL_WAYLEAVE_NOTICE',
    ],
  },
  {
    heading: 'Land details',
    categories: [
      'FIR_NWL_LAND_REGISTRY',
      'FIR_NWL_SITE_INFORMATION',
      'FIR_NWL_UNREGISTERED_LAND',
    ],
  },
  { heading: 'Assets', categories: ['FIR_NWL_APPLICATION_PLAN'] },
  { heading: 'Negotiations', categories: ['FIR_NWL_EVIDENCE_OF_NEGOTIATIONS'] },
  { heading: 'Additional information', categories: ['FIR_NWL_ADDITIONAL_DOCUMENTS'] },
];

export const CPO_FIR_CATEGORY_GROUPS: Array<{ heading: string; categories: string[] }> = [
  {
    heading: '',
    categories: [
      'FIR_CPO_EXECUTIVE_SUMMARY',
      'FIR_CPO_ORDER_DOCUMENTS',
      'FIR_CPO_STATEMENT_OF_REASONS',
      'FIR_CPO_NEWSPAPER_NOTICE',
      'FIR_CPO_SITE_NOTICE',
      'FIR_CPO_STATEMENT_OF_SERVICE',
      'FIR_CPO_ADDITIONAL_DOCUMENTS',
    ],
  },
];

export const FIR_CATEGORY_GROUPS = [
  ...S37_FIR_CATEGORY_GROUPS,
  ...NWL_FIR_CATEGORY_GROUPS,
  ...CPO_FIR_CATEGORY_GROUPS,
];

export const FIR_MESSAGES = {
  REQUEST_LOAD_FAILED: 'The further information request could not be loaded.',
  UPLOAD_CHOICE_REQUIRED: 'You must select an option',
  UPLOAD_CHOICE_FAILED: 'Your answer could not be saved. Try again shortly.',
  DOCUMENT_TYPE_REQUIRED: 'You must select at least one type of document',
  RESPONSE_REQUIRED: 'You must provide the information requested',
  RESPONSE_FAILED: 'The information could not be submitted. Try again shortly.',
  // Same wording as the NWL / S37 document upload pages
  SCAN_IN_PROGRESS: 'File scan is in progress. Wait for the scan to finish before continuing.',
  SECTION_DOCUMENT_REQUIRED: (sectionName: string) => `Upload at least one document for ${sectionName}`,
  SCAN_FAILED: (filename: string) => `${filename} could not be checked for viruses. Delete it and upload it again.`,
} as const;

// NWL and TL applications share the same application team mailbox
export const FIR_CONTACT_EMAIL = {
  S37: 's37consents@energysecurity.gov.uk',
  NWL: 'necessarywayleaves@energysecurity.gov.uk',
  CPO: 'compulsorypurchaseorders@energysecurity.gov.uk',
} as const;
