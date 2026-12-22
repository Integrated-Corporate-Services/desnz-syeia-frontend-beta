import { CPO_BASE_URL } from '../../constants/cpo';
import { ApplicationDeleteConfirmationPage } from '../../pages/ApplicationDeleteConfirmationPage';
import { ApplicationDeleteSuccessPage } from '../../pages/ApplicationDeleteSuccessPage';
import { NetworkOperatorDetails } from './ApplicantDetails';
import { NetworkOperatorContactDetails } from './CheckApplicantDetails';
import { CpoPreSubmissionMeetingPage, CpoPreSubmissionMeetingConfirmationPage } from './PreApplicationMeeting';
import { CPOWhoIsApplying } from './WhoIsApplying';
import { CpoTaskListPage, CpoTaskUnavailablePage } from './TaskList';
import { CpoOrderDetailsPage } from './OrderDetails';
import { CpoProjectOverviewPage } from './ProjectOverview';
import { CpoExecutiveSummaryPage } from './ExecutiveSummary';
import { CpoOrderDocumentsPage } from './OrderDocuments';
import { CpoNoticesPage, CpoNoticeRequirementsPage, CpoNoticeInspectionPage, CpoNoticeInspectionAddressPage, CpoNoticeInspectionDatePage, CpoNoticeOnlinePage, CpoNoticeWebsitePage, CpoNoticeNewspapersPage, CpoNoticeSitePage, CpoNoticePeoplePage, CpoNoticeCheckPage } from './RecordNotices';
import { CpoApplicationSubmittedPage, CpoCheckYourAnswersPage } from './CheckAndSubmitApplication';
import { CpoApplicationSummaryPage } from './ApplicationSummary';
import { CpoObjectionPage, CpoObjectionsPage } from './ApplicantObjections';
import WithdrawApplicationPage from '../CheckYourAnswers/pages/WithdrawApplicationPage';
import WithdrawalConfirmationPage from '../CheckYourAnswers/pages/WithdrawalConfirmationPage';
import {
    CheckAnswersPage,
    CheckYourEmailPage,
    ChooseAddressPage,
    CpoReferencePage,
    FindAddressPage,
    ManualAddressPage,
    OBJECTION_ROUTES,
    ObjectionDetailsPage,
    ObjectionStartPage,
    ObjectionSubmittedPage,
    ObjectionWithdrawnPage,
    ObjectorEmailPage,
    ObjectorNamePage,
    ObjectorNamesPage,
    WhatDoYouWantToDoPage,
    WhoIsObjectingPage,
    WithdrawConfirmPage,
    WithdrawSelectPage,
} from './PublicObjection';

const cpoPageRoutes = [
    // Public objection journey: no sign-in, the backend holds the journey in the session.
    { path: OBJECTION_ROUTES.START, component: ObjectionStartPage, auth: false, layout: true },
    { path: OBJECTION_ROUTES.REFERENCE, component: CpoReferencePage, auth: false, layout: true },
    { path: OBJECTION_ROUTES.ACTION, component: WhatDoYouWantToDoPage, auth: false, layout: true },
    { path: OBJECTION_ROUTES.FULL_NAME, component: ObjectorNamePage, auth: false, layout: true },
    { path: OBJECTION_ROUTES.EMAIL, component: ObjectorEmailPage, auth: false, layout: true },
    { path: OBJECTION_ROUTES.CHECK_EMAIL, component: CheckYourEmailPage, auth: false, layout: true },
    { path: OBJECTION_ROUTES.ADDRESS, component: FindAddressPage, auth: false, layout: true },
    { path: OBJECTION_ROUTES.CHOOSE_ADDRESS, component: ChooseAddressPage, auth: false, layout: true },
    { path: OBJECTION_ROUTES.MANUAL_ADDRESS, component: ManualAddressPage, auth: false, layout: true },
    { path: OBJECTION_ROUTES.WHO_IS_OBJECTING, component: WhoIsObjectingPage, auth: false, layout: true },
    { path: OBJECTION_ROUTES.OBJECTION, component: ObjectionDetailsPage, auth: false, layout: true },
    { path: OBJECTION_ROUTES.OBJECTOR_NAMES, component: ObjectorNamesPage, auth: false, layout: true },
    { path: OBJECTION_ROUTES.CHECK_ANSWERS, component: CheckAnswersPage, auth: false, layout: true },
    { path: OBJECTION_ROUTES.SUBMITTED, component: ObjectionSubmittedPage, auth: false, layout: true },
    { path: OBJECTION_ROUTES.WITHDRAW, component: WithdrawSelectPage, auth: false, layout: true },
    { path: OBJECTION_ROUTES.WITHDRAW_CONFIRM, component: WithdrawConfirmPage, auth: false, layout: true },
    { path: OBJECTION_ROUTES.WITHDRAWN, component: ObjectionWithdrawnPage, auth: false, layout: true },
    { path: `${CPO_BASE_URL}/who-is-applying`, component: CPOWhoIsApplying, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/applicant-details`, component: NetworkOperatorDetails, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/network-operator-contact-details`, component: NetworkOperatorContactDetails, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/task-list`, component: CpoTaskListPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/delete-confirmation`, component: ApplicationDeleteConfirmationPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/delete-success`, component: ApplicationDeleteSuccessPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/:taskSlug`, component: CpoTaskUnavailablePage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/project-overview`, component: CpoProjectOverviewPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/order-details`, component: CpoOrderDetailsPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/notice-requirements`, component: CpoNoticeRequirementsPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/record-notices`, component: CpoNoticeRequirementsPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/record-notices/requirements`, component: CpoNoticeRequirementsPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/record-notices/inspection`, component: CpoNoticeInspectionPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/record-notices/inspection-address`, component: CpoNoticeInspectionAddressPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/record-notices/inspection-date`, component: CpoNoticeInspectionDatePage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/record-notices/online`, component: CpoNoticeOnlinePage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/record-notices/website`, component: CpoNoticeWebsitePage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/record-notices/newspapers`, component: CpoNoticeNewspapersPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/record-notices/site`, component: CpoNoticeSitePage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/record-notices/people`, component: CpoNoticePeoplePage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/record-notices/check`, component: CpoNoticeCheckPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/record-notices/:noticeStep`, component: CpoNoticesPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/check-and-submit`, component: CpoCheckYourAnswersPage, auth: true, layout: true },
    // The applications dashboard links every draft to check-your-answers.
    { path: `${CPO_BASE_URL}/:applicationId/check-your-answers`, component: CpoCheckYourAnswersPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/application-submitted`, component: CpoApplicationSubmittedPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/application-summary`, component: CpoApplicationSummaryPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/objections`, component: CpoObjectionsPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/objections/:objectionReference`, component: CpoObjectionPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/withdraw`, component: WithdrawApplicationPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/withdrawal-confirmation`, component: WithdrawalConfirmationPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/order-documents`, component: CpoOrderDocumentsPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/order-documents/:documentStep`, component: CpoOrderDocumentsPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/executive-summary`, component: CpoExecutiveSummaryPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/order-details/:orderStep`, component: CpoOrderDetailsPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/pre-submission-meeting`, component: CpoPreSubmissionMeetingPage, auth: true, layout: true },
    { path: `${CPO_BASE_URL}/:applicationId/pre-submission-meeting/confirmation`, component: CpoPreSubmissionMeetingConfirmationPage, auth: true, layout: true },
];

// LOCAL (frontend-only) MODE: keep backend-connected routes authenticated; open the remaining pages without auth or access checks.
const backendRoutePaths = new Set([
    `${CPO_BASE_URL}/:applicationId/notice-requirements`,
    `${CPO_BASE_URL}/:applicationId/record-notices`,
    `${CPO_BASE_URL}/:applicationId/record-notices/requirements`,
    `${CPO_BASE_URL}/:applicationId/record-notices/inspection`,
    `${CPO_BASE_URL}/:applicationId/record-notices/inspection-address`,
    `${CPO_BASE_URL}/:applicationId/record-notices/inspection-date`,
    `${CPO_BASE_URL}/:applicationId/record-notices/online`,
    `${CPO_BASE_URL}/:applicationId/record-notices/website`,
    `${CPO_BASE_URL}/:applicationId/record-notices/newspapers`,
    `${CPO_BASE_URL}/:applicationId/record-notices/site`,
    `${CPO_BASE_URL}/:applicationId/record-notices/people`,
    `${CPO_BASE_URL}/:applicationId/record-notices/check`,
    `${CPO_BASE_URL}/:applicationId/record-notices/:noticeStep`,
    `${CPO_BASE_URL}/:applicationId/check-and-submit`,
    `${CPO_BASE_URL}/:applicationId/check-your-answers`,
    `${CPO_BASE_URL}/:applicationId/application-submitted`,
    `${CPO_BASE_URL}/:applicationId/application-summary`,
    `${CPO_BASE_URL}/:applicationId/objections`,
    `${CPO_BASE_URL}/:applicationId/objections/:objectionReference`,
    `${CPO_BASE_URL}/:applicationId/withdraw`,
    `${CPO_BASE_URL}/:applicationId/withdrawal-confirmation`,
    `${CPO_BASE_URL}/:applicationId/pre-submission-meeting`,
    `${CPO_BASE_URL}/:applicationId/pre-submission-meeting/confirmation`,
    `${CPO_BASE_URL}/:applicationId/order-details`,
    `${CPO_BASE_URL}/:applicationId/executive-summary`,
    `${CPO_BASE_URL}/:applicationId/order-details/:orderStep`,
    `${CPO_BASE_URL}/:applicationId/project-overview`,
    `${CPO_BASE_URL}/:applicationId/order-documents`,
    `${CPO_BASE_URL}/:applicationId/order-documents/:documentStep`,
]);



// LOCAL (frontend-only) MODE: no sign-in or backend access check, so the pages open with the backend off.
// Backend-wired pages (Order documents) keep real sign-in and the application access check.
// Backend-wired pages (Order details) keep real sign-in and the application access check.
// To use the backend everywhere, replace this with `export const cpoRoutes = cpoPageRoutes;`.
export const cpoRoutes = cpoPageRoutes.map((route) => {
    return backendRoutePaths.has(route.path) ? route : { ...route, auth: false, accessGuard: false };
});
