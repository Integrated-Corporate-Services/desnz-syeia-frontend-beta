import React, { useState } from 'react';
import PageTitle from '../../../../components/PageTitle';
import { useGetApplicationId } from '../../../../hooks/useGetApplicationId';
import { useNWLProgress } from '../../hooks/useNWLProgress';
import { APPLICATION_STATUS } from '../../../../constants/status';
import {
  LandDetailsBreadcrumbs,
  FormActions,
  ErrorSummary,
  TextAreaWithCounter,
} from '../components';
import {
  useLandDetailsData,
  useFormValidation,
  useLandNavigation,
} from '../hooks';
import { LAND_DETAILS_LABELS } from '../constants';
import { useSaveForLater } from '../../hooks/useSaveForLater';
import { NWL_SUBSECTIONS } from '../../TaskList/utils/nwlProgressUtils';

const IdentifyingInformation: React.FC = () => {
  const applicationId = useGetApplicationId();
  const { landDetails, updateLandDetails, hasLoaded } = useLandDetailsData(applicationId);
  const { errors, validateIdentifyingInfo, clearError } = useFormValidation();
  const { goToUploadSiteInformation } = useLandNavigation(applicationId);
  const { updateProgress } = useNWLProgress(applicationId || undefined);

  const [identifyingInfo, setIdentifyingInfo] = useState(landDetails.identifying_information || '');
  const [isSaving, setIsSaving] = useState(false);

  const maxCharacters = 4000;

  // Update local state when landDetails changes (after fetching from backend)
  React.useEffect(() => {
    if (landDetails.identifying_information !== undefined) {
      setIdentifyingInfo(landDetails.identifying_information);
    }
  }, [landDetails.identifying_information]);

  const saveForLater = useSaveForLater({
    subsection: NWL_SUBSECTIONS.IDENTIFYING_INFORMATION,
    section: 'land-details',
    values: { land_description: identifyingInfo },
    ready: hasLoaded,
  });

  const handleIdentifyingInfoChange = (value: string) => {
    setIdentifyingInfo(value);
    clearError('identifyingInfo');
  };

  const handleSaveAndContinue = async () => {
    const isValid = validateIdentifyingInfo(identifyingInfo);

    if (!isValid) {
      window.scrollTo(0, 0);
      return;
    }

    setIsSaving(true);

    try {
      await updateLandDetails({
        identifying_information: identifyingInfo,
      });

      try {
        await updateProgress('Identifying information', APPLICATION_STATUS.NOT_COMPLETED);
      } catch (err) {
      }

      goToUploadSiteInformation();
    } catch (error) {
      setIsSaving(false);
    }
  };

  const errorFields = {
    identifyingInfo: 'identifying-info',
  };

  const labels = LAND_DETAILS_LABELS.IDENTIFYING_INFORMATION;

  return (
    <>
      <PageTitle title="Identify the land" />
            <div className="govuk-width-container">
      <LandDetailsBreadcrumbs
        applicationId={applicationId} 
        currentPage={labels.PAGE_TITLE}
      />

              <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <ErrorSummary errors={errors} errorFields={errorFields} />

            <h1 className="govuk-heading-l">{labels.PAGE_TITLE}</h1>

            <form>
              <TextAreaWithCounter
                id="identifying-info"
                name="identifyingInfo"
                label="Identifying information"
                labelClassName="govuk-label govuk-visually-hidden"
                hint={labels.DESCRIPTION}
                value={identifyingInfo}
                error={errors.identifyingInfo}
                rows={8}
                maxLength={maxCharacters}
                onChange={handleIdentifyingInfoChange}
                showLabel={true}
              />

              <FormActions
                onSaveAndContinue={handleSaveAndContinue}
                isSaving={isSaving}
                saveForLater={saveForLater}
              />
            </form>
          </div>
        </div>
            </div>
    </>
  );
};

export default IdentifyingInformation;