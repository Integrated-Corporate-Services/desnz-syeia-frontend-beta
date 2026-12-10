import React, { useEffect, useState } from 'react';
import { useAssignmentHistory } from '../../../ApplicationReassignment/hooks/useAssignmentHistory';
import { useNavigate } from 'react-router-dom';
import { NWL_BASE_URL } from '../../../../constants/nwl';
import { ApplicationReviewSummaryData } from '../../../ApplicationSummary/types/reviewSummary';
import { WithdrawalRequest } from '../../../ApplicationSummary/types';
import { usePdfDownload } from '../../../ApplicationSummary/hooks';
import { applicationApiService } from '../../../../services/applicationApiService';
import { createLogger } from '../../../../utils/logger';
import {
    ReviewApplicationInfoCard,
    ReviewPaymentDetailsCard,
    WithdrawalNotificationBanner,
    SummaryWithdrawButton,
} from '../../../ApplicationSummary/components';
import {
    ApplicantDetailsSummaryCard,
    NWLApplicationDetailsSummaryCard,
    OccupierDetailsSummaryCard,
    LandownerDetailsSummaryCard,
    RepresentativeDetailsSummaryCard,
    SiteAddressSummaryCard,
    LandRegistrySummaryCard,
    OSGridReferenceSummaryCard,
    IdentifyingInformationSummaryCard,
    AssetSummaryCard,
    AssetsPlanSummaryCard,
    NegotiationsSummaryCard,
    NWLAdditionalInformationSummaryCard,
} from '../../CheckYourAnswers/components';
import { CHECK_YOUR_ANSWERS_CONSTANTS as CYA_CONSTANTS } from '../../CheckYourAnswers/constants';
import { APPLICATION_SUMMARY_CONSTANTS as CONSTANTS } from '../../../ApplicationSummary/constants';
import { FirSummaryCard } from '../../../FIR/components/FirSummaryCard';
import { isFirFeatureDisabled, isAdditionalPaymentsFeatureDisabled } from '../../../../utils/disabledFormTypes';
import AdditionalPaymentRequestCards from '../../../AdditionalPayments/components/AdditionalPaymentRequestCards';
import { useAdditionalPaymentRequests } from '../../../AdditionalPayments/hooks/useAdditionalPaymentRequests';
import { ApplicationReassignmentLinks } from '../../../ApplicationReassignment/components/ApplicationReassignmentLinks';

interface NWLApplicationSummaryContentProps {
    data: ApplicationReviewSummaryData;
    applicationId: string;
    withdrawalRequest: WithdrawalRequest | null;
}

const logger = createLogger('NWLApplicationSummaryContent');

export const NWLApplicationSummaryContent: React.FC<NWLApplicationSummaryContentProps> = ({
    data,
    applicationId,
    withdrawalRequest,
}) => {
    const navigate = useNavigate();
    const assignment = useAssignmentHistory(applicationId);
    const additionalPayments = useAdditionalPaymentRequests(applicationId, !isAdditionalPaymentsFeatureDisabled());
    const additionalPaymentsBasePath = `${NWL_BASE_URL}/${applicationId}/additional-payments`;
    const assigneeName = assignment.loading ? 'Loading...' : assignment.error ? 'Unavailable' : assignment.details?.current_assignee_name;
    const {
        isDownloading,
        isDownloadingPackage,
        error: pdfError,
        downloadPdf,
        downloadPackage,
        packageSizeLabel,
        clearError,
    } = usePdfDownload();

    const showWithdraw =
        data.permissions?.canWithdraw &&
        !data.permissions?.canEdit &&
        (!withdrawalRequest || withdrawalRequest.request_status === 'Rejected');

    const [showWithdrawalBanner, setShowWithdrawalBanner] = useState(false);
    useEffect(() => {
        if (
            !applicationId ||
            !withdrawalRequest ||
            (withdrawalRequest.request_status !== 'Requested' &&
                withdrawalRequest.request_status !== 'Rejected' &&
                withdrawalRequest.request_status !== 'Approved') ||
            withdrawalRequest.banner_acknowledged_at
        ) {
            setShowWithdrawalBanner(false);
            return;
        }

        setShowWithdrawalBanner(true);
        applicationApiService
            .acknowledgeWithdrawalRequestBanner(applicationId)
            .catch((err: unknown) => logger.error('Failed to acknowledge withdrawal request banner', err));
    }, [applicationId, withdrawalRequest]);

    // Downloads should ALWAYS be available post-submission, regardless of payment status
    // Status check ensures downloads available for: SUBMITTED, PROCESSING_PAYMENT, UNDER_REVIEW, etc.
    const postSubmissionStatuses = [
        'SUBMITTED',
        'PROCESSING_PAYMENT',
        'UNDER_REVIEW',
        'IN_PROGRESS',
        'IN_ABEYANCE',
        'FURTHER_INFORMATION_REQUESTED',
        'REPRESENTATION_STAGE',
        'DECISION_ISSUED',
        'APPROVED',
        'REJECTED',
        'WITHDRAWN'
    ];
    const normalizedStatus = data.status?.toUpperCase() ?? '';
    const isPostSubmission = postSubmissionStatuses.includes(normalizedStatus);
    
    // Enable downloads if post-submission OR if canDownload permission explicitly allows
    const downloadEnabled = isPostSubmission || data.permissions?.canDownload !== false;

    const handleDownloadPdf = async () => {
        await downloadPdf(applicationId);
    };

    const handleDownloadPackage = async () => {
        await downloadPackage(applicationId);
    };

    const zipButtonLabel = packageSizeLabel
        ? `Download your application and attached documents (ZIP, ${packageSizeLabel})`
        : 'Download your application and attached documents (ZIP)';

    return (
        <>
            {showWithdrawalBanner && withdrawalRequest?.request_status === 'Requested' && (
                <WithdrawalNotificationBanner
                    message={CONSTANTS.REVIEW_LAYOUT.WITHDRAWAL.NOTIFICATION_BANNER}
                />
            )}

            {showWithdrawalBanner && withdrawalRequest?.request_status === 'Rejected' && (
                <WithdrawalNotificationBanner
                    message={CONSTANTS.REVIEW_LAYOUT.WITHDRAWAL.REJECTED_NOTIFICATION_BANNER}
                />
            )}

            {showWithdrawalBanner && withdrawalRequest?.request_status === 'Approved' && (
                <WithdrawalNotificationBanner
                    variant="success"
                    message={CONSTANTS.REVIEW_LAYOUT.WITHDRAWAL.APPROVED_NOTIFICATION_BANNER}
                />
            )}

            <h1 className="govuk-heading-l">{CONSTANTS.REVIEW_LAYOUT.HEADING}</h1>

            {pdfError && (
                <div 
                    className="govuk-error-summary" 
                    role="alert" 
                    aria-labelledby="pdf-error-summary-title"
                >
                    <h2 className="govuk-error-summary__title" id="pdf-error-summary-title">
                        There is a problem
                    </h2>
                    <div className="govuk-error-summary__body">
                        <p className="govuk-body">{pdfError}</p>
                    </div>
                    <button
                        type="button"
                        className="govuk-button govuk-button--secondary govuk-!-margin-top-2"
                        onClick={clearError}
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {/* FirSummaryCard fetches its own FIR history and renders null when there is none,
                so it must not be gated on the *current* status (a completed FIR should still
                be reachable via "View all information requests" after status moves on). */}
            {!isFirFeatureDisabled() && (
                <FirSummaryCard
                    applicationId={applicationId}
                    basePath={`${NWL_BASE_URL}/${applicationId}/further-information-requests`}
                    placement="top"
                />
            )}

            <AdditionalPaymentRequestCards
                applicationId={applicationId}
                basePath={additionalPaymentsBasePath}
                requests={additionalPayments.outstanding}
            />

            <ReviewApplicationInfoCard
                desnzRef={data.desnzRef}
                status={data.status}
                assigneeName={assigneeName}
                withdrawalRequest={withdrawalRequest}
                dateWithdrawn={
                    normalizedStatus === 'WITHDRAWN' && withdrawalRequest?.request_status === 'Approved'
                        ? withdrawalRequest.decision_at
                        : null
                }
            />

            <ReviewPaymentDetailsCard 
                payment={data.payment}
                applicationId={applicationId}
                applicationType={data.applicationType}
                desnzRef={data.desnzRef}
                applicationStatus={data.status}
            />

            <AdditionalPaymentRequestCards
                applicationId={applicationId}
                basePath={additionalPaymentsBasePath}
                requests={additionalPayments.settled}
            />

            <ApplicationReassignmentLinks applicationId={applicationId} status={data.status} />

            <h2 className="govuk-heading-m govuk-!-margin-top-6">
                Download and share a copy of your application
            </h2>
            
            <p className="govuk-body">
                You need to share a copy of this application with the objector or their 
                representative within 7 days of submitting it.
            </p>

            <div className="govuk-button-group govuk-!-margin-bottom-4">
                <button
                    type="button"
                    className="govuk-button"
                    data-module="govuk-button"
                    onClick={() => {
                        if (!isDownloading && downloadEnabled) {
                            handleDownloadPackage();
                        }
                    }}
                    disabled={isDownloading || !downloadEnabled}
                    aria-label="Download your application and attached documents as a ZIP"
                >
                    {isDownloadingPackage ? 'Downloading ZIP...' : zipButtonLabel}
                </button>
            </div>

            <p className="govuk-body">
                <a
                    href="#"
                    className="govuk-link"
                    onClick={(e) => {
                        e.preventDefault();
                        if (!isDownloading && downloadEnabled) {
                            handleDownloadPdf();
                        }
                    }}
                    aria-disabled={isDownloading || !downloadEnabled}
                    style={{
                        pointerEvents: isDownloading || !downloadEnabled ? 'none' : 'auto',
                        opacity: isDownloading || !downloadEnabled ? 0.5 : 1
                    }}
                >
                    {isDownloading ? 'Downloading...' : 'Download the application summary only (PDF)'}
                </a>
            </p>

            {showWithdraw && (
                <div className="govuk-button-group govuk-!-margin-top-6">
                    <SummaryWithdrawButton
                        onClick={() =>
                            navigate(`${NWL_BASE_URL}/${applicationId}/withdraw`, {
                                state: {
                                    desnzRef: data.desnzRef,
                                    formType: 'NWL',
                                },
                            })
                        }
                    />
                </div>
            )}

            <h2 className="govuk-heading-m">{CYA_CONSTANTS.SECTION_HEADINGS.APPLICANT_DETAILS}</h2>
            <ApplicantDetailsSummaryCard 
                data={data.applicantDetails} 
                applicationId={applicationId} 
                canEdit={false} 
            />

            <h2 className="govuk-heading-m">{CYA_CONSTANTS.SECTION_HEADINGS.APPLICATION_DETAILS}</h2>
            <NWLApplicationDetailsSummaryCard 
                data={data.applicationDetails} 
                noticeComplianceData={data.noticeCompliance}
                applicationId={applicationId} 
                canEdit={false} 
            />

            <h2 className="govuk-heading-m">{CYA_CONSTANTS.SECTION_HEADINGS.OWNER_OCCUPIER_DETAILS}</h2>
            <OccupierDetailsSummaryCard 
                data={data.objectorDetails} 
                applicationId={applicationId} 
                canEdit={false} 
            />

            <LandownerDetailsSummaryCard 
                data={data.landownerDetails} 
                applicationId={applicationId} 
                canEdit={false} 
            />

            <RepresentativeDetailsSummaryCard 
                data={data.representativeDetails} 
                applicationId={applicationId} 
                canEdit={false} 
            />

            <h2 className="govuk-heading-m">{CYA_CONSTANTS.SECTION_HEADINGS.LAND_DETAILS}</h2>
            <SiteAddressSummaryCard 
                data={data.landDetails} 
                applicationId={applicationId} 
                canEdit={false} 
            />

            <LandRegistrySummaryCard 
                data={data.landDetails} 
                applicationId={applicationId} 
                canEdit={false} 
            />

            <OSGridReferenceSummaryCard 
                data={data.landDetails} 
                applicationId={applicationId} 
                canEdit={false} 
            />

            <IdentifyingInformationSummaryCard 
                data={data.landDetails} 
                applicationId={applicationId} 
                canEdit={false} 
            />

            <h2 className="govuk-heading-m">{CYA_CONSTANTS.SECTION_HEADINGS.ASSETS}</h2>
            {data.assets && data.assets.length > 0 && data.assets.map((asset, index) => (
                <AssetSummaryCard
                    key={asset.asset_id || index}
                    asset={asset}
                    assetNumber={index + 1}
                    applicationId={applicationId}
                    canEdit={false}
                />
            ))}

            <AssetsPlanSummaryCard
                data={data.assetsMetadata}
                applicationId={applicationId}
                canEdit={false}
            />

            {data.negotiations && (
                <>
                    <h2 className="govuk-heading-m">{CYA_CONSTANTS.SECTION_HEADINGS.NEGOTIATIONS}</h2>
                    <NegotiationsSummaryCard 
                        data={data.negotiations} 
                        applicationId={applicationId} 
                        canEdit={false} 
                    />
                </>
            )}

            <h2 className="govuk-heading-m">{CYA_CONSTANTS.SECTION_HEADINGS.ADDITIONAL_INFORMATION}</h2>
            <NWLAdditionalInformationSummaryCard 
                data={data.additionalInformation} 
                applicationId={applicationId} 
                canEdit={false} 
            />
        </>
    );
};
