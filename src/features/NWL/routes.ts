import { NWL_BASE_URL } from '../../constants/nwl';
import NWLObjectorDetailsIntroduction from './ObjectorDetails/pages/ObjectorDetailsIntroduction';
import NWLObjectorDetails from './ObjectorDetails/pages/ObjectorDetails';
import NWLObjectorAddress from './ObjectorDetails/pages/ObjectorAddress';
import NWLIsObjectorLandowner from './ObjectorDetails/pages/IsObjectorLandowner';
import NWLLandownerDetails from './ObjectorDetails/pages/LandownerDetails';
import NWLLandownerAddress from './ObjectorDetails/pages/LandownerAddress';
import NWLIsThereRepresentative from './ObjectorDetails/pages/IsThereRepresentative';
import NWLRepresentativeDetails from './ObjectorDetails/pages/RepresentativeDetails';
import NWLRepresentativeAddress from './ObjectorDetails/pages/RepresentativeAddress';
import { SiteAddress, IsSiteAddressSameAsObjector, CountrySelection, LandRegistry, LandRegistryInformation, UnregisteredLandDetails, OSGridReference, IdentifyingInformation, UploadSiteInformation, EquipmentVisibility } from './LandDetails';
import NWLAssets from './Assets/pages/Assets';
import NWLAssetsReview from './Assets/pages/AssetsReview';
import ProvideApplicationPlan from './Assets/pages/ProvideApplicationPlan';
import AssetsMatchPlan from './Assets/pages/AssetsMatchPlan';
import NWLWhoIsApplying from './WhoIsApplying/pages/WhoIsApplying';
import NWLNetworkOperatorDetails from './ApplicantInfo/pages/NetworkOperatorDetails';
import NWLNetworkOperatorContactDetails from './ApplicantInfo/pages/NetworkOperatorContactDetails';
import { NWLTaskList } from './TaskList';
import { RelatedApplications as NWLRelatedApplications, OtherImportantInformation as NWLOtherImportantInformation, ImportantInformationDetails as NWLImportantInformationDetails } from './AdditionalInformation';
import { TellUsAboutExistingNegotiations as NWLTellUsAboutExistingNegotiations, EvidenceOfNegotiations as NWLEvidenceOfNegotiations, WhyNoNegotiations as NWLWhyNoNegotiations } from './Negotiations/pages';
import NWLLandownerOccupantDetails from './LandownerOccupantDetails/pages/LandownerOccupantDetails';
import NWLApplicationLandDetails from './ApplicationLandDetails/pages/ApplicationLandDetails';
import {
    TypeOfUse as NWLTypeOfUse,
    WayleaveOffer as NWLWayleaveOffer,
    GroundsForApplication as NWLGroundsForApplication,
    WayleaveType as NWLWayleaveType,
    WayleaveExpiryDate as NWLWayleaveExpiryDate,
    NoticeToRemove as NWLNoticeToRemove,
    NoticeToRemoveClear as NWLNoticeToRemoveClear,
    NoticeToRemoveUnclear as NWLNoticeToRemoveUnclear,
    ApplicationWithinThreeMonths as NWLApplicationWithinThreeMonths,
    ApplicationOutsideTimeframe as NWLApplicationOutsideTimeframe,
    StandardTerm as NWLStandardTerm,
    UploadWrittenWayleave as NWLUploadWrittenWayleave,
    UploadImpliedWayleave as NWLUploadImpliedWayleave,
    NoticeToTerminate as NWLNoticeToTerminate,
    TerminationPeriodExpired as NWLTerminationPeriodExpired,
    CannotContinueApplication as NWLCannotContinueApplication,
} from './ApplicationDetails';
import { ApplicationDeleteConfirmationPage } from '../../pages/ApplicationDeleteConfirmationPage';
import { ApplicationDeleteSuccessPage } from '../../pages/ApplicationDeleteSuccessPage';
import { CheckYourAnswersPage as NWLCheckYourAnswersPage } from './CheckYourAnswers';
import PaymentAmountPage from '../Payments/pages/PaymentAmountPage';
import InvoiceGenerationPage from '../Payments/pages/InvoiceGenerationPage';
import InvoiceDownloadPage from '../Payments/pages/InvoiceDownloadPage';
import InvoiceGenerationErrorPage from '../Payments/pages/InvoiceGenerationErrorPage';
import PaymentMethodPage from '../Payments/pages/PaymentMethodPage';
import BankTransferPaymentPage from '../Payments/pages/BankTransferPaymentPage';
import BankTransferConfirmationPage from '../Payments/pages/BankTransferConfirmationPage';
import BankTransferSuccessPage from '../Payments/pages/BankTransferSuccessPage';
import PaymentSuccessPage from '../Payments/pages/PaymentSuccessPage';
import PaymentFailurePage from '../Payments/pages/PaymentFailurePage';
import ApplicationSummaryPage from '../ApplicationSummary/pages/ApplicationSummaryPage';
import { ReassignmentPage } from '../ApplicationReassignment/pages/ReassignmentPage';
import { ReassignmentHistoryPage } from '../ApplicationReassignment/pages/ReassignmentHistoryPage';
import { isManualReassignmentEnabled } from '../../config/appConfig';
// Shared withdraw pages (multi-type: reads application type from API/URL; NWL paths below)
import WithdrawApplicationPage from '../CheckYourAnswers/pages/WithdrawApplicationPage';
import WithdrawalConfirmationPage from '../CheckYourAnswers/pages/WithdrawalConfirmationPage';
import AdditionalPaymentPage from '../AdditionalPayments/pages/AdditionalPaymentPage';
import { isAdditionalPaymentsFeatureDisabled } from '../../utils/disabledFormTypes';

export const nwlObjectorDetailsRoutes = [
    {
        path: `${NWL_BASE_URL}/:applicationId/objector-details-introduction`,
        component: NWLObjectorDetailsIntroduction,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/objector-details`,
        component: NWLObjectorDetails,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/objector-address`,
        component: NWLObjectorAddress,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/is-objector-landowner`,
        component: NWLIsObjectorLandowner,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/landowner-details`,
        component: NWLLandownerDetails,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/landowner-address`,
        component: NWLLandownerAddress,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/is-there-representative`,
        component: NWLIsThereRepresentative,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/representative-details`,
        component: NWLRepresentativeDetails,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/representative-address`,
        component: NWLRepresentativeAddress,
        auth: true,
        layout: true,
    },
];

export const nwlLandDetailsRoutes = [
    {
        path: `${NWL_BASE_URL}/:applicationId/is-site-address-same-as-objector`,
        component: IsSiteAddressSameAsObjector,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/site-address`,
        component: SiteAddress,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/land-country`,
        component: CountrySelection,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/land-registry`,
        component: LandRegistry,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/land-registry-information`,
        component: LandRegistryInformation,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/unregistered-land-details`,
        component: UnregisteredLandDetails,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/os-grid-reference`,
        component: OSGridReference,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/identifying-information`,
        component: IdentifyingInformation,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/upload-site-information`,
        component: UploadSiteInformation,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/equipment-visibility`,
        component: EquipmentVisibility,
        auth: true,
        layout: true,
    },
];

export const nwlAssetsRoutes = [
    {
        path: `${NWL_BASE_URL}/:applicationId/assets`,
        component: NWLAssets,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/information-about-lines`,
        component: NWLAssets,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/assets-review`,
        component: NWLAssetsReview,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/application-plan`,
        component: ProvideApplicationPlan,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/plan-verification`,
        component: AssetsMatchPlan,
        auth: true,
        layout: true,
    },
];

export const nwlWhoIsApplyingRoutes = [
    {
        path: `${NWL_BASE_URL}/who-is-applying`,
        component: NWLWhoIsApplying,
        auth: true,
        layout: true,
    },
];

export const nwlApplicantInfoRoutes = [
    {
        path: `${NWL_BASE_URL}/:applicationId/applicant-details`,
        component: NWLNetworkOperatorDetails,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/network-operator-contact-details`,
        component: NWLNetworkOperatorContactDetails,
        auth: true,
        layout: true,
    },
];

export const nwlTaskListRoutes = [
    {
        path: `${NWL_BASE_URL}/:applicationId/task-list`,
        component: NWLTaskList,
        auth: true,
        layout: true,
    },
];

export const nwlApplicationDetailsRoutes = [
  {
    path: `${NWL_BASE_URL}/:applicationId/application-details/type-of-use`,
    component: NWLTypeOfUse,
    auth: true,
    layout: true,
  },
  {
    path: `${NWL_BASE_URL}/:applicationId/application-details/wayleave-offer`,
    component: NWLWayleaveOffer,
    auth: true,
    layout: true,
  },
  {
    path: `${NWL_BASE_URL}/:applicationId/application-details/grounds-for-application`,
    component: NWLGroundsForApplication,
    auth: true,
    layout: true,
  },
  {
    path: `${NWL_BASE_URL}/:applicationId/application-details/wayleave-type`,
    component: NWLWayleaveType,
    auth: true,
    layout: true,
  },
  {
    path: `${NWL_BASE_URL}/:applicationId/application-details/wayleave-expiry-date`,
    component: NWLWayleaveExpiryDate,
    auth: true,
    layout: true,
  },
  {
    path: `${NWL_BASE_URL}/:applicationId/application-details/notice-to-remove`,
    component: NWLNoticeToRemove,
    auth: true,
    layout: true,
  },
  {
    path: `${NWL_BASE_URL}/:applicationId/application-details/notice-to-remove-clear`,
    component: NWLNoticeToRemoveClear,
    auth: true,
    layout: true,
  },
  {
    path: `${NWL_BASE_URL}/:applicationId/application-details/notice-to-remove-unclear`,
    component: NWLNoticeToRemoveUnclear,
    auth: true,
    layout: true,
  },
  {
    path: `${NWL_BASE_URL}/:applicationId/application-details/application-within-three-months`,
    component: NWLApplicationWithinThreeMonths,
    auth: true,
    layout: true,
  },
  {
    path: `${NWL_BASE_URL}/:applicationId/application-details/application-outside-timeframe`,
    component: NWLApplicationOutsideTimeframe,
    auth: true,
    layout: true,
  },
  {
    path: `${NWL_BASE_URL}/:applicationId/application-details/standard-term`,
    component: NWLStandardTerm,
    auth: true,
    layout: true,
  },
  {
    path: `${NWL_BASE_URL}/:applicationId/application-details/upload-written-wayleave`,
    component: NWLUploadWrittenWayleave,
    auth: true,
    layout: true,
  },
  {
    path: `${NWL_BASE_URL}/:applicationId/application-details/upload-implied-wayleave`,
    component: NWLUploadImpliedWayleave,
    auth: true,
    layout: true,
  },
  {
    path: `${NWL_BASE_URL}/:applicationId/application-details/notice-to-terminate`,
    component: NWLNoticeToTerminate,
    auth: true,
    layout: true,
  },
  {
    path: `${NWL_BASE_URL}/:applicationId/application-details/termination-period-expired`,
    component: NWLTerminationPeriodExpired,
    auth: true,
    layout: true,
  },
  {
    path: `${NWL_BASE_URL}/:applicationId/application-details/cannot-continue-application`,
    component: NWLCannotContinueApplication,
    auth: true,
    layout: true,
  },
];

export const nwlLandownerOccupantRoutes = [
    {
        path: `${NWL_BASE_URL}/:applicationId/landowner-occupant-details`,
        component: NWLLandownerOccupantDetails,
        auth: true,
        layout: true,
    },
];

export const nwlApplicationLandRoutes = [
    {
        path: `${NWL_BASE_URL}/:applicationId/application-and-land-details`,
        component: NWLApplicationLandDetails,
        auth: true,
        layout: true,
    },
];

export const nwlNegotiationsRoutes = [
    {
        path: `${NWL_BASE_URL}/:applicationId/existing-negotiations`,
        component: NWLTellUsAboutExistingNegotiations,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/evidence-of-negotiations`,
        component: NWLEvidenceOfNegotiations,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/why-no-negotiations`,
        component: NWLWhyNoNegotiations,
        auth: true,
        layout: true,
    },
];

export const nwlAdditionalInformationRoutes = [
    {
        path: `${NWL_BASE_URL}/:applicationId/related-applications`,
        component: NWLRelatedApplications,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/other-important-information`,
        component: NWLOtherImportantInformation,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/other-important-information/details`,
        component: NWLImportantInformationDetails,
        auth: true,
        layout: true,
    },
];

export const nwlDeleteRoutes = [
    {
        path: `${NWL_BASE_URL}/:applicationId/delete-confirmation`,
        component: ApplicationDeleteConfirmationPage,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/delete-success`,
        component: ApplicationDeleteSuccessPage,
        auth: true,
        layout: true,
    },
];

export const nwlCheckYourAnswersRoutes = [
    {
        path: `${NWL_BASE_URL}/:applicationId/check-your-answers`,
        component: NWLCheckYourAnswersPage,
        auth: true,
        layout: true,
    },
];

export const nwlApplicationSummaryRoutes = [
    {
        path: `${NWL_BASE_URL}/:applicationId/application-summary`,
        component: ApplicationSummaryPage,
        auth: true,
        layout: true,
    },
    ...(isManualReassignmentEnabled()
        ? [
            {
                path: `${NWL_BASE_URL}/:applicationId/reassign`,
                component: ReassignmentPage,
                auth: true,
                layout: true,
            },
            {
                path: `${NWL_BASE_URL}/:applicationId/reassignment-history`,
                component: ReassignmentHistoryPage,
                auth: true,
                layout: true,
            },
        ]
        : []),
];

export const nwlWithdrawalRoutes = [
    {
        path: `${NWL_BASE_URL}/:applicationId/withdraw`,
        component: WithdrawApplicationPage,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/withdrawal-confirmation`,
        component: WithdrawalConfirmationPage,
        auth: true,
        layout: true,
    },
];

export const nwlPaymentRoutes = [
    {
        path: `${NWL_BASE_URL}/:applicationId/pay-and-submit`,
        component: PaymentAmountPage,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/generate-invoice`,
        component: InvoiceGenerationPage,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/generate-invoice-error`,
        component: InvoiceGenerationErrorPage,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/invoice-download`,
        component: InvoiceDownloadPage,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/payment-method`,
        component: PaymentMethodPage,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/bank-transfer-payment`,
        component: BankTransferPaymentPage,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/bank-transfer-confirmation`,
        component: BankTransferConfirmationPage,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/bank-transfer-success`,
        component: BankTransferSuccessPage,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/payment-success`,
        component: PaymentSuccessPage,
        auth: true,
        layout: true,
    },
    {
        path: `${NWL_BASE_URL}/:applicationId/payment-failed`,
        component: PaymentFailurePage,
        auth: true,
        layout: true,
    },
];

export const nwlAdditionalPaymentRoutes = ['', '/invoice', '/payment-method', '/bank-transfer', '/proof', '/result', '/processing'].map((step) => ({
    path: `${NWL_BASE_URL}/:applicationId/additional-payments/:requestId${step}`,
    component: AdditionalPaymentPage,
    auth: true,
    layout: true,
}));

export const nwlRoutes = [
    ...nwlWhoIsApplyingRoutes,
    ...nwlApplicantInfoRoutes,
    ...nwlAssetsRoutes,
    ...nwlLandDetailsRoutes,
    ...nwlTaskListRoutes,
    ...nwlApplicationDetailsRoutes,
    ...nwlLandownerOccupantRoutes,
    ...nwlApplicationLandRoutes,
    ...nwlNegotiationsRoutes,
    ...nwlAdditionalInformationRoutes,
    ...nwlObjectorDetailsRoutes,
    ...nwlCheckYourAnswersRoutes,
    ...nwlApplicationSummaryRoutes,
    ...nwlWithdrawalRoutes,
    ...nwlPaymentRoutes,
    ...nwlDeleteRoutes,
    ...(isAdditionalPaymentsFeatureDisabled() ? [] : nwlAdditionalPaymentRoutes),
];
