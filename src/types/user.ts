// User-related type definitions
export interface User {
  id: string;
  fullName: string;
  email: string;
  organisation: string;
  organisationIds?: string[];
  organisationMemberships?: Array<{ organisationId: string; organisationName: string; role: string }>;
  role: string;
  status: string;
  lastLogin: string | null;
  createdAt?: string;
  phone?: string;
  location?: string;
  agencyName?: string;
  isAgent?: boolean;
}

export interface CreateUserData {
  fullName: string;
  email: string;
  organisation: string;
  applicantType: string;
  sendWelcomeEmail: boolean;
  accessReason: string;
  phone?: string;
  location?: string;
  status: string;
  createdBy: string;
  submittedAt: string;
  welcomeEmailSent: boolean;
}

export interface UserCreatedData {
  userName: string;
  userEmail: string;
  organisation: string;
  welcomeEmailSent: boolean;
}

export interface UserAccessAuditRecord {
  audit_event_id: string;
  event_type: "user_access_revoked" | "user_access_reinstated";
  occurred_at: string;
  user_id: string;
  user_name: string;
  user_email: string | null;
  actor_id: string;
  actor_role: string;
  actor_name: string;
  actor_email: string | null;
  organisation_id: string;
  organisation_name: string | null;
  role: string;
  revoked_at: string;
  reinstatement_deadline: string;
}

export interface UserAccessHistory {
  entries: UserAccessAuditRecord[];
  hasMore: boolean;
}
