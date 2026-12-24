// List of static consultation sections, in fixed order
export const CONSULTATION_SECTIONS = [
  "Network operator details",
  "Network operator contact details",
  "Project overview",
  "Assets information",
  "Route",
  "Works overview",
  "Sensitive area checks",
  "Sensitive area review",
  "Parishes",
];

// Sections an applicant can choose to share in the LPA consultation flow, in display order
export const LPA_CONSULTATION_SECTIONS = [
  "Applicant details",
  "Project overview",
  "Assets",
  "Works overview",
  "Route",
  "Sensitive area check",
  "Sensitive area review",
  "Parishes",
  "Supporting information",
  "EIA Fees",
];

// Maps an application document category to the LPA consultation section it belongs to
export const LPA_DOCUMENT_CATEGORY_SECTIONS: Record<string, string> = {
  PLAN_INFO: "Project overview",
  WORKS_ROAD_CLOSURE: "Works overview",
  WORKS_ACCESS_ROUTES: "Works overview",
  SENSITIVE_AREA_REVIEW: "Sensitive area review",
  SUPPORT_INFO: "Supporting information",
};
