import React from 'react';
import { LABELS } from '../constants';
import SaveForLaterButton from '../../components/SaveForLaterButton';
import type { SaveForLater } from '../../hooks/useSaveForLater';

interface FormActionsProps {
  onContinue: () => void;
  saveForLater?: SaveForLater;
  disabled?: boolean;
  saveDisabled?: boolean;
  continueLabel?: string;
}

export const FormActions: React.FC<FormActionsProps> = ({
  onContinue,
  saveForLater,
  disabled = false,
  saveDisabled = disabled,
  continueLabel = LABELS.CONTINUE,
}) => {
  return (
    <div className="govuk-button-group">
      <button
        type="button"
        className="govuk-button"
        data-module="govuk-button"
        onClick={onContinue}
        disabled={disabled}
      >
        {continueLabel}
      </button>
      {saveForLater && <SaveForLaterButton saveForLater={saveForLater} disabled={saveDisabled} />}
    </div>
  );
};
