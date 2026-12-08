import type { ApplicationDocument, UploadedFile } from '../../../types/fileUpload';

export type FirStatus = 'OPEN' | 'RESPONDED' | 'CLOSED' | 'WITHDRAWN' | 'EXPIRED';

/** A document uploaded for the response but not submitted yet (e.g. the applicant went back). */
export interface FirDraftDocument {
  uploadedFile: UploadedFile;
  applicationDocument: ApplicationDocument;
}

export interface FirDocument {
  documentId: string;
  documentCategory: string;
  filename: string;
}

export interface FurtherInformationRequest {
  furtherInformationRequestId: string;
  applicationId: string;
  recipientType: string | null;
  canRespond?: boolean;
  requestText: string;
  createdAt: string;
  deadlineAt: string;
  status: FirStatus;
  requestedDocumentCategories: string[];
  desnzRef: string;
  uploadsDocuments?: boolean | null;
  selectedDocumentCategories?: string[];
  draftDocuments?: FirDraftDocument[];
  response?: {
    furtherInformationResponseId: string;
    responseText: string | null;
    submittedAt: string;
    documentCategories: string[];
    documents: FirDocument[];
  } | null;
}
