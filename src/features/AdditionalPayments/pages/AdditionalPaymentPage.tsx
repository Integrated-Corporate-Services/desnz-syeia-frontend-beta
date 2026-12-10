import React, { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import PageTitle from '../../../components/PageTitle';
import { useBreadcrumb } from '../../../context/BreadcrumbContext';
import { useAdditionalPayment } from '../hooks/useAdditionalPayment';
import { getAdditionalPaymentView } from '../utils/additionalPaymentView';
import AdditionalPaymentContent from '../components/AdditionalPaymentContent';
import { ADDITIONAL_PAYMENT_COPY } from '../constants/additionalPayments';
import { APPLICATION_SUMMARY_CONSTANTS } from '../../ApplicationSummary/constants/applicationSummaryConstants';

const APPLICATIONS_PATH = APPLICATION_SUMMARY_CONSTANTS.ROUTES.APPLICATIONS;

const AdditionalPaymentPage: React.FC = () => {
  const location = useLocation();
  const hook = useAdditionalPayment();
  const { requestId, request, loading, generating, pending, step, error, fieldErrors, errorSummaryRef } = hook;

  const requestBasePath = useMemo(() => {
    const marker = `/additional-payments/${requestId}`;
    const idx = location.pathname.indexOf(marker);
    const appBasePath = idx === -1 ? location.pathname : location.pathname.slice(0, idx);
    return { appBasePath, requestBasePath: `${appBasePath}/additional-payments/${requestId}` };
  }, [location.pathname, requestId]);

  const summaryPath = `${requestBasePath.appBasePath}/application-summary`;
  const invoicePath = `${requestBasePath.requestBasePath}/invoice`;
  const paymentMethodPath = `${requestBasePath.requestBasePath}/payment-method`;
  const bankTransferPath = `${requestBasePath.requestBasePath}/bank-transfer`;
  const proofPath = `${requestBasePath.requestBasePath}/proof`;

  const view = getAdditionalPaymentView({ loading, request, pending, generating, step });

  useBreadcrumb(
    <nav className="govuk-breadcrumbs" aria-label="Breadcrumb">
      <ol className="govuk-breadcrumbs__list">
        <li className="govuk-breadcrumbs__list-item">
          <Link className="govuk-breadcrumbs__link" to={APPLICATIONS_PATH}>
            {ADDITIONAL_PAYMENT_COPY.BREADCRUMB_APPLICATIONS}
          </Link>
        </li>
        <li className="govuk-breadcrumbs__list-item">
          <Link className="govuk-breadcrumbs__link" to={summaryPath}>
            {request?.desnz_ref || ADDITIONAL_PAYMENT_COPY.BREADCRUMB_APPLICATION_FALLBACK}
          </Link>
        </li>
      </ol>
    </nav>
  );

  return (
    <>
      <PageTitle title="Additional payment" />
      <div className="govuk-width-container">
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            {(error || fieldErrors.length > 0) && (
              <div
                className="govuk-error-summary"
                aria-labelledby="additional-payment-error-summary-title"
                role="alert"
                tabIndex={-1}
                ref={errorSummaryRef}
                data-module="govuk-error-summary"
              >
                <h2 className="govuk-error-summary__title" id="additional-payment-error-summary-title">
                  There is a problem
                </h2>
                <div className="govuk-error-summary__body">
                  <ul className="govuk-list govuk-error-summary__list">
                    {error && <li>{error}</li>}
                    {fieldErrors.map((fieldError, index) => (
                      <li key={`${fieldError.fieldId}-${index}`}>
                        <a href={`#${fieldError.fieldId}`}>{fieldError.message}</a>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            <AdditionalPaymentContent
              view={view}
              hook={hook}
              summaryPath={summaryPath}
              invoicePath={invoicePath}
              paymentMethodPath={paymentMethodPath}
              bankTransferPath={bankTransferPath}
              proofPath={proofPath}
            />
          </div>
        </div>
      </div>
    </>
  );
};

export default AdditionalPaymentPage;
