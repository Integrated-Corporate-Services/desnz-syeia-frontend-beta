import { useCallback, useEffect, useState } from 'react';
import { getConsultationPack, saveConsultationPack } from '../services/consultationPackService';
import { ConsultationPack, PackDocument, PackSection } from '../types/consultationPack';
import { LPA_CONSULTATION_SECTIONS, normalizePackSections } from '../constants/consultationSections';
import { clearDocumentsOfUnsharedSections } from '../utils/lpaDocumentSections';
import { useAuthUser } from './useAuthUser';
import { createLogger } from '../utils/logger';

const log = createLogger('useLpaConsultationPack');

interface UseLpaConsultationPackResult {
  pack: any;
  setPack: React.Dispatch<React.SetStateAction<any>>;
  sections: PackSection[];
  setSections: React.Dispatch<React.SetStateAction<PackSection[]>>;
  documents: PackDocument[];
  setDocuments: React.Dispatch<React.SetStateAction<PackDocument[]>>;
  loading: boolean;
  error: string | null;
  save: (overrideDocuments?: PackDocument[]) => Promise<void>;
}

/**
 * Loads the consultation pack for the LPA consultation flow and exposes
 * the selectable sections and documents together with a save helper.
 */
export function useLpaConsultationPack(
  consultationId?: string,
  applicationId?: string
): UseLpaConsultationPackResult {
  const { user } = useAuthUser();
  const userId = user?.user_id || '';
  const [pack, setPack] = useState<any>(null);
  const [sections, setSections] = useState<PackSection[]>([]);
  const [documents, setDocuments] = useState<PackDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!consultationId || !applicationId) return;
    let cancelled = false;

    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await getConsultationPack(consultationId, applicationId);
        if (cancelled) return;

        const packId = data?.pack?.packId || '';
        const savedSections: PackSection[] = normalizePackSections(data?.packSections || []);
        setSections(
          LPA_CONSULTATION_SECTIONS.map((sectionKey, idx) => {
            const saved = savedSections.find(s => s.sectionKey === sectionKey);
            return (
              saved || {
                packSectionId: '',
                packId,
                sectionKey,
                include: false,
                mandatory: false,
                sortOrder: idx + 1,
                createdAt: '',
                createdBy: userId,
                lastUpdatedAt: '',
                lastUpdatedBy: userId,
              }
            );
          })
        );

        const newDocuments: PackDocument[] = (data?.appDocs || []).map((doc: any) => ({
          packDocumentId: '',
          packId,
          documentId: doc.document_id || doc.documentId,
          documentTitle: doc.title || '',
          documentCategory: doc.category || '',
          include: false,
          sortOrder: 1,
          createdAt: '',
          createdBy: userId,
          lastUpdatedAt: '',
          lastUpdatedBy: userId,
          uploadedFile: null,
          applicationDocument: null,
        }));
        setDocuments([...newDocuments, ...(data?.packDocuments || [])]);
        setPack(data);
      } catch (err: any) {
        log.error('Error loading consultation pack:', err);
        if (!cancelled) setError(err.message || 'Unable to load the consultation pack');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [consultationId, applicationId, userId]);

  const save = useCallback(async (overrideDocuments?: PackDocument[]) => {
    const packObj: ConsultationPack = {
      consultation: { ...(pack?.consultation || {}), id: consultationId || '', applicationId: applicationId || '' },
      pack: pack?.pack || {
        packId: '',
        consultationId: consultationId || '',
        createdAt: '',
        createdBy: userId,
        lastUpdatedAt: '',
        lastUpdatedBy: userId,
      },
      packSections: sections.map((section, idx) => ({
        ...section,
        mandatory: section.include,
        sortOrder: idx + 1,
        lastUpdatedBy: userId,
      })),
      packDocuments: clearDocumentsOfUnsharedSections(overrideDocuments || documents, sections).map((doc, idx) => ({ ...doc, sortOrder: idx + 1, lastUpdatedBy: userId })),
      uploadedFiles: pack?.uploadedFiles || [],
      applicationDocuments: pack?.applicationDocuments || [],
      appDocs: [],
    };
    await saveConsultationPack(packObj);
    // Re-read so newly created pack, section and document ids are used by the next step
    if (consultationId && applicationId) {
      const refreshed = await getConsultationPack(consultationId, applicationId);
      setPack(refreshed);
      setSections(prev =>
        prev.map(section => refreshed?.packSections?.find((s: PackSection) => s.sectionKey === section.sectionKey) || section)
      );
      setDocuments(refreshed?.packDocuments || []);
    }
  }, [pack, sections, documents, consultationId, applicationId, userId]);

  return { pack, setPack, sections, setSections, documents, setDocuments, loading, error, save };
}
