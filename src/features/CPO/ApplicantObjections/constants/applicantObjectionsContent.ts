import { CPO_BASE_URL } from '../../../../constants/cpo';
import type { ApplicantObjectionStatus, ObjectionsTab, SubmissionType } from '../types/applicantObjections';

// SYEIA-2791 / SYEIA-2794 / SYEIA-2795: the tabs on the objections list, in order.
export const OBJECTIONS_TABS: { value: ObjectionsTab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'live', label: 'Live' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

export const isObjectionsTab = (value: string | null): value is ObjectionsTab =>
  OBJECTIONS_TABS.some((tab) => tab.value === value);

// SYEIA-2791 AC6, SYEIA-2794 AC5, SYEIA-2795 AC5
export const NO_OBJECTIONS_MESSAGES: Record<ObjectionsTab, string> = {
  all: 'No objections have been received.',
  live: 'No live objections have been received.',
  withdrawn: 'No withdrawn objections have been recorded.',
};

// Tag colours from the design: Live is red and Withdrawn is green.
export const OBJECTION_STATUS_TAGS: Record<ApplicantObjectionStatus, { label: string; className: string }> = {
  live: { label: 'Live', className: 'govuk-tag--red' },
  withdrawn: { label: 'Withdrawn', className: 'govuk-tag--green' },
};

// SYEIA-3001 AC1: how the objection was made. Email and letter objections are recorded by a case officer in Salesforce.
export const SUBMISSION_TYPE_LABELS: Record<SubmissionType, string> = {
  online: 'Online form',
  email: 'Email',
  letter: 'Letter',
};

// Shown for a date or answer that has not been given, as in the design.
export const NO_VALUE = '-';

export const OBJECTIONS_MESSAGES = {
  LOAD_FAILED: 'Sorry, there is a problem with the service. Try again later.',
  NOT_FOUND: 'Objection not found.',
  NO_PERMISSION: 'You do not have permission to view these objections.',
} as const;

export const objectionsUrl = (applicationId: string) => `${CPO_BASE_URL}/${applicationId}/objections`;

export const objectionUrl = (applicationId: string, reference: string) =>
  `${objectionsUrl(applicationId)}/${encodeURIComponent(reference)}`;

/** Dates as in the design, for example 7 October 2026 (UK time). */
export const objectionDateText = (value: string | null) =>
  value
    ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' })
    : NO_VALUE;
