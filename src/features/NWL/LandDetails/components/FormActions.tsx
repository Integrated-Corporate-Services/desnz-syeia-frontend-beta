import React from 'react';
import { LAND_DETAILS_LABELS } from '../constants';
import SaveForLaterButton from '../../components/SaveForLaterButton';
import type { SaveForLater } from '../../hooks/useSaveForLater';

type FormActionsProps = {
  onSaveAndContinue: () => void;
  isSaving?: boolean;
  saveForLater?: SaveForLater;
};

const FormActions: React.FC<FormActionsProps> = ({ 
  onSaveAndContinue, 
  isSaving = false,
  saveForLater
}) => {
  const labels = LAND_DETAILS_LABELS.BUTTONS;

  return (
    <div className="govuk-button-group">
      <button
        type="button"
        className="govuk-button"
        data-module="govuk-button"
        onClick={onSaveAndContinue}
        disabled={isSaving}
      >
        {isSaving ? 'Saving...' : labels.SAVE_CONTINUE}
      </button>
      {saveForLater && <SaveForLaterButton saveForLater={saveForLater} disabled={isSaving} />}
    </div>
  );
};

export default FormActions;
