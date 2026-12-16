import type { ObjectionAddress, ObjectorType } from '../../PublicObjection/types/objectionJourney';

export type ObjectionsTab = 'all' | 'live' | 'withdrawn';

export type ApplicantObjectionStatus = 'live' | 'withdrawn';

export type SubmissionType = 'online' | 'email' | 'letter';

export interface ApplicantObjectionListItem {
  reference: string;
  /** The objector's email; null for a letter objection recorded without one. */
  contact: string | null;
  objectionDate: string;
  withdrawalDate: string | null;
  status: ApplicantObjectionStatus;
}

export interface ApplicantObjectionList {
  reference: string;
  tab: ObjectionsTab;
  counts: Record<ObjectionsTab, number>;
  objections: ApplicantObjectionListItem[];
  page: number;
  totalPages: number;
}

export interface ApplicantObjectionDocument {
  fileId: string;
  fileName: string;
  downloadable: boolean;
}

export interface ApplicantObjection {
  reference: string;
  applicationReference: string;
  status: ApplicantObjectionStatus;
  submissionType: SubmissionType;
  objectionDate: string;
  withdrawalDate: string | null;
  withdrawalReason: string | null;
  fullName: string;
  email: string | null;
  address: ObjectionAddress;
  objectorType: ObjectorType;
  organisationName: string | null;
  /** The person or organisation making this objection. */
  objectorName: string;
  objectionDetails: string;
  documents: ApplicantObjectionDocument[];
}
