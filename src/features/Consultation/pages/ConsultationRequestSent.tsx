import React, { useEffect } from 'react';
import { S37_BASE_URL } from '../../../constants/s37';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useGetApplicationId } from '../../../hooks/useGetApplicationId';
import PageTitle from '../../../components/PageTitle';
import { buildBackendUrl } from '../../../utils/apiConfig';

const ConsultationRequestSent: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // Get applicationId from query params or state
  const applicationId = useGetApplicationId();
  const consultationId = searchParams.get('consultationId') || '';
  const consultationName = searchParams.get('consultationName') || '';

  const isLpa = searchParams.get('isLpa') === 'true';

  const handleDownload = (e: React.MouseEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({ applicationId: applicationId || '', consultationId });
    window.location.href = buildBackendUrl(`/api/consultation-package/download?${params.toString()}`);
  };

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleBack = () => {
    if (applicationId) {
  navigate(`${S37_BASE_URL}/${applicationId}/consultation-details`);
    } else {
      navigate('/consultation-details');
    }
  };

  return (
    <>
      <PageTitle title="Consultation request sent" />
            <div className="govuk-width-container">
              <div className="govuk-grid-row">
          <div className="govuk-grid-column-three-quarters">
            <div className="govuk-panel govuk-panel--confirmation" style={{ marginTop: 40 }}>
              <h1 className="govuk-panel__title">Your consultation request has been sent</h1>
            </div>
            <div className="govuk-body" style={{ marginTop: 32 }}>
              <h2>What happens next</h2>
              <p>The details and documents you’ve selected for this consultation request have been sent to {consultationName || 'the consultee'}.</p>
              <p>You will need to upload the consultee’s response before you can submit your completed application.</p>
                            {isLpa && (
                              <p>If the consultee has not responded within 2 months after you sent the request, you may be able to complete your application without uploading their response.</p>
                            )}
              <p>If you have any questions, you can contact <a href="mailto:S37consents@energysecurity.gov.uk">S37consents@energysecurity.gov.uk</a></p>
              {consultationId && (
                <p>
                  <a className="govuk-link" href="#" onClick={handleDownload}>Download a copy of this request</a>
                </p>
              )}
            </div>
            <button className="govuk-button" style={{ marginTop: 32 }} onClick={handleBack}>
              Back to consultation details
            </button>
          </div>
        </div>
          </div>
    </>
  );
};

export default ConsultationRequestSent;
