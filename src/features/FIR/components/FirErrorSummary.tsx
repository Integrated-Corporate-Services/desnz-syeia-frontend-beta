import React from 'react';

export interface FirFieldError {
  href: string;
  message: string;
}

interface FirErrorSummaryProps {
  error?: string;
  fieldErrors?: FirFieldError[];
}

export const FirErrorSummary: React.FC<FirErrorSummaryProps> = ({ error, fieldErrors = [] }) => {
  if (!error && fieldErrors.length === 0) return null;

  return (
    <div className="govuk-error-summary" role="alert">
      <h2 className="govuk-error-summary__title">There is a problem</h2>
      <div className="govuk-error-summary__body">
        {error && <p>{error}</p>}
        {fieldErrors.length > 0 && (
          <ul className="govuk-list govuk-error-summary__list">
            {fieldErrors.map((fieldError, index) => (
              <li key={`${fieldError.href}-${index}`}>
                <a href={fieldError.href}>{fieldError.message}</a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
