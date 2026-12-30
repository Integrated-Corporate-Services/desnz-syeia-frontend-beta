import React from 'react';
import type { SaveForLater } from '../hooks/useSaveForLater';

interface SaveForLaterButtonProps {
  saveForLater: SaveForLater;
  disabled?: boolean;
}

/** Place inside the page's govuk-button-group. */
const SaveForLaterButton: React.FC<SaveForLaterButtonProps> = ({ saveForLater, disabled }) => (
  <>
    <button
      type="button"
      className="govuk-button govuk-button--secondary"
      data-module="govuk-button"
      onClick={saveForLater.save}
      disabled={disabled || !saveForLater.isReady || saveForLater.isSaving}
    >
      {saveForLater.isSaving ? 'Saving...' : 'Save for later'}
    </button>
    {saveForLater.error && (
      <p className="govuk-error-message govuk-!-width-full" role="alert">
        {saveForLater.error}
      </p>
    )}
  </>
);

export default SaveForLaterButton;
