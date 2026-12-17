import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import PageTitle from '../../../../components/PageTitle';
import ErrorSummary from '../../../../components/commonFormFields/ErrorSummary';
import type { SummaryError } from '../hooks/useObjectionForm';

interface ObjectionPageProps {
  title: string;
  backTo: string;
  errors: SummaryError[];
  children: React.ReactNode;
}

/** Shared frame for the public objection pages: page title, back link and error summary. */
const ObjectionPage: React.FC<ObjectionPageProps> = ({ title, backTo, errors, children }) => {
  const summaryRef = useRef<HTMLDivElement>(null);
  const shownErrors = useRef<SummaryError[]>([]);

  useEffect(() => {
    // Move focus only for new errors: clearing one while the user corrects a field must not take focus away.
    if (errors.some((error) => !shownErrors.current.includes(error))) summaryRef.current?.focus();
    shownErrors.current = errors;
  }, [errors]);

  return (
    <>
      <PageTitle title={errors.length ? `Error: ${title}` : title} />
      <Link className="govuk-back-link govuk-!-margin-bottom-6" to={backTo}>Back</Link>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <ErrorSummary ref={summaryRef} errors={errors} />
          {children}
        </div>
      </div>
    </>
  );
};

export default ObjectionPage;
