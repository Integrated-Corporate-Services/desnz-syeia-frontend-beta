export const NOTIFICATION_POLL_INTERVAL_MS = 60_000;

// Sent after a notification is marked read, so the navigation count updates straight away.
export const NOTIFICATIONS_CHANGED_EVENT = 'in-app-notifications:changed';

export const NOTIFICATIONS_PATH = '/notifications';

// The backend's notification types (SYEIA-2400). Only one with something to do is a link: a new
// registration opens the request for the Team Coordinator to approve or reject. A decision (sent to every
// Team Coordinator of the organisation, the one who decided included) is shown as text.
export const NOTIFICATION_TYPES = {
  ACCESS_REQUEST_SUBMITTED: 'ACCESS_REQUEST_SUBMITTED',
  ACCESS_REQUEST_DECIDED: 'ACCESS_REQUEST_DECIDED',
  // SYEIA-2401: the user's role changed; text only, nothing to open.
  USER_ROLE_CHANGED: 'USER_ROLE_CHANGED',
  // SYEIA-2405: an application's status changed; only its DESNZ reference is a link, to its summary.
  APPLICATION_STATUS_CHANGED: 'APPLICATION_STATUS_CHANGED',
  // SYEIA-2402: an application reassigned. Shown as text, with the application reference as a link.
  APPLICATION_REASSIGNED: 'APPLICATION_REASSIGNED',
  ADDITIONAL_PAYMENT_WITHDRAWN: 'ADDITIONAL_PAYMENT_WITHDRAWN',
  // SYEIA-2172: an Ultra Superuser revoked a user's access to the Team Coordinator's organisation; text only.
  USER_ACCESS_REVOKED: 'USER_ACCESS_REVOKED',
} as const;

export const NOTIFICATIONS_PAGE_SIZE = 10;

export const NOTIFICATIONS_MESSAGES = {
  PAGE_TITLE: 'Notifications',
  BACK: 'Back',
  NONE: 'You have no notifications.',
  LOADING: 'Loading notifications',
  LOAD_FAILED: 'Your notifications could not be loaded. Try again shortly.',
  UNREAD: 'Unread',
  READ: 'Read',
  GO_TO_APPLICATIONS: 'Go to your applications',
  MARK_READ: 'Mark as read',
  UPDATE_FAILED: 'The notification could not be marked as read. Try again.',
  // Unread notifications are listed first, then read ones, newest first within each.
  summary: (total: number, unread: number) =>
    `${total} ${total === 1 ? 'notification' : 'notifications'}: ${unread} unread and ${total - unread} read.`,
} as const;
