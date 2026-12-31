import React from 'react';
import { LABELS } from '../constants/objectorDetailsConstants';
import SaveForLaterButton from '../../components/SaveForLaterButton';
import type { SaveForLater } from '../../hooks/useSaveForLater';

interface FormActionsProps {
  submitLabel?: string;
  isSaving?: boolean;
  saveForLater?: SaveForLater;
}

export const FormActions: React.FC<FormActionsProps> = ({
  submitLabel = LABELS.CONTINUE,
  isSaving = false,
  saveForLater,
}) => {
  return (
    <div className="govuk-button-group">
      <button
        type="submit"
        className="govuk-button"
        data-module="govuk-button"
        disabled={isSaving}
      >
        {isSaving ? 'Saving...' : submitLabel}
      </button>
      {saveForLater && <SaveForLaterButton saveForLater={saveForLater} disabled={isSaving} />}
    </div>
  );
};
