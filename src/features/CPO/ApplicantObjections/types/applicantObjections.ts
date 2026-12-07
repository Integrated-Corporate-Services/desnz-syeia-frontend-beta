import type { ObjectionAddress, ObjectorType } from '../../PublicObjection/types/objectionJourney';

export type ObjectionsTab = 'all' | 'live' | 'withdrawn';

export type ApplicantObjectionStatus = 'live' | 'withdrawn';

export interface ApplicantObjectionListItem {
  reference: string;
  contact: string;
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
  submissionType: 'online';
  objectionDate: string;
  withdrawalDate: string | null;
  withdrawalReason: string | null;
  fullName: string;
  email: string;
  address: ObjectionAddress;
  objectorType: ObjectorType;
  organisationName: string | null;
  /** Everyone the objection is made for, in the order they were entered. */
  objectorNames: string[];
  objectionDetails: string;
  documents: ApplicantObjectionDocument[];
}
