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

// Section keys saved by earlier versions of the consultation pack, mapped to their current names
const LEGACY_SECTION_KEYS: Record<string, string> = {
  "Network operator details": "Applicant details",
  "Network operator contact details": "Applicant details",
  "Assets information": "Assets",
  "Sensitive area checks": "Sensitive area check",
};

export const normalizeSectionKey = (sectionKey: string): string => LEGACY_SECTION_KEYS[sectionKey] || sectionKey;

/**
 * Re-keys saved pack sections to the current section names, so selections saved under an
 * older name are preserved. When several saved sections map to one name, it counts as
 * included if any of them was, and keeps the first one's persisted id.
 */
export function normalizePackSections<T extends { sectionKey: string; include?: boolean }>(sections: T[]): T[] {
  const merged = new Map<string, T>();
  for (const section of sections || []) {
    const sectionKey = normalizeSectionKey(section.sectionKey);
    const existing = merged.get(sectionKey);
    if (existing) {
      merged.set(sectionKey, { ...existing, include: Boolean(existing.include || section.include) });
    } else {
      merged.set(sectionKey, { ...section, sectionKey });
    }
  }
  return Array.from(merged.values());
}
