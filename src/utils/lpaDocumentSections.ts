import { LPA_DOCUMENT_CATEGORY_SECTIONS } from '../constants/consultationSections';
import { FILE_CATEGORY_LABELS } from '../constants/fileCategoryConstants';
import { PackDocument, PackSection } from '../types/consultationPack';

export const getLpaDocumentSection = (doc: Pick<PackDocument, 'documentCategory'>): string =>
  LPA_DOCUMENT_CATEGORY_SECTIONS[doc.documentCategory] || FILE_CATEGORY_LABELS[doc.documentCategory] || 'Other documents';

// A document can only stay selected while the section it belongs to is shared
export const clearDocumentsOfUnsharedSections = (documents: PackDocument[], sections: PackSection[]): PackDocument[] => {
  const sharedSections = new Set(sections.filter(section => section.include).map(section => section.sectionKey));
  return documents.map(doc => (doc.include && !sharedSections.has(getLpaDocumentSection(doc)) ? { ...doc, include: false } : doc));
};
