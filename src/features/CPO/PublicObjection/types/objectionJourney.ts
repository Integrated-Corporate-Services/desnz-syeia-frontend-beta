export type ObjectionAction = 'submit' | 'withdraw';

export type ObjectionDocumentStatus = 'checking' | 'ready' | 'rejected';

export interface ObjectionDocument {
  fileId: string;
  fileName: string;
  status: ObjectionDocumentStatus;
}

export type ObjectorType = 'myself' | 'organisation' | 'representative';

export type AddressSearchStatus = 'found' | 'none' | 'unavailable';

export interface ObjectionAddress {
  line1: string;
  line2: string;
  town: string;
  county: string;
  postcode: string;
}

export interface ObjectionJourney {
  /** Changes whenever the journey is saved; sent with the submit. */
  revision: string;
  reference: string;
  title: string;
  organisation: string;
  action: ObjectionAction | null;
  fullName: string;
  email: string;
  emailVerified: boolean;
  securityCodeExpiryMinutes: number;
  addressSearch: { postcode: string; property: string; status: AddressSearchStatus | null; results: { id: string; label: string }[] };
  address: ObjectionAddress | null;
  objectorType: ObjectorType | null;
  /** The organisation the objector is submitting for (objector type "organisation" only). */
  objectorOrganisationName: string;
  objectionDetails: string;
  documents: ObjectionDocument[];
  objectorNames: string[];
  /** Only once someone withdrawing has verified their email (SYEIA-2943). */
  withdrawable?: WithdrawableObjections;
}

export interface ObjectionFieldError {
  field: string;
  message: string;
}

export interface SubmittedObjection {
  objectorName: string;
  objectionReference: string;
}

/** What the confirmation page shows once the objection has been submitted (SYEIA-2942 / SYEIA-2934). */
export interface ObjectionSubmission {
  reference: string;
  /** Only after a withdrawal: who is told about it (SYEIA-2946). */
  organisation?: string;
  objections: SubmittedObjection[];
}

/** An objection the verified email address can withdraw, with its reference and objector (SYEIA-2943 / SYEIA-2946 / SYEIA-2958). */
export interface WithdrawableObjection {
  objectionId: string;
  objectionReference: string;
  objectorName: string;
  objectionDetails: string;
  documentNames: string[];
}

/** The objections the verified email can withdraw, which ones are chosen, and the reason given (SYEIA-2958). */
export interface WithdrawableObjections {
  objections: WithdrawableObjection[];
  selected: string[];
  reason: string;
}

/**
 * GET /journey: the journey in progress (when there is one) and the result of the last submit and withdrawal
 * in this session, for the confirmation pages.
 */
export type ObjectionJourneyResponse = Partial<ObjectionJourney> & {
  submitted: ObjectionSubmission | null;
  withdrawn: ObjectionSubmission | null;
};
