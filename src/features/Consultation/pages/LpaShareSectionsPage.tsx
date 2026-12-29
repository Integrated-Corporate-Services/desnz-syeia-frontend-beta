import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { S37_BASE_URL } from '../../../constants/s37';
import { CONSULTATION_VALIDATION_MESSAGES } from '../../../constants/consultationValidationMessages';
import { useGetApplicationId } from '../../../hooks/useGetApplicationId';
import { useLpaConsultationPack } from '../../../hooks/useLpaConsultationPack';
import { createLogger } from '../../../utils/logger';
import PageTitle from '../../../components/PageTitle';
import { useBreadcrumb } from '../../../context/BreadcrumbContext';

const log = createLogger('LpaShareSectionsPage');

const LpaShareSectionsPage: React.FC = () => {
  const navigate = useNavigate();
  const applicationId = useGetApplicationId();
  const { consultationId } = useParams();
  const [searchParams] = useSearchParams();
  const consultationName = searchParams.get('consultationName') || '';

  const { pack, sections, setSections, loading, error, save } = useLpaConsultationPack(consultationId, applicationId);
  const [validationError, setValidationError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useBreadcrumb(
    <nav className="govuk-breadcrumbs" aria-label="Breadcrumb">
      <ol className="govuk-breadcrumbs__list">
        <li className="govuk-breadcrumbs__list-item">
          <Link className="govuk-breadcrumbs__link" to={`${S37_BASE_URL}/${applicationId}/task-list`}>
            Task list
          </Link>
        </li>
        <li className="govuk-breadcrumbs__list-item">
          <Link className="govuk-breadcrumbs__link" to={`${S37_BASE_URL}/${applicationId}/consultation-details`}>
            Manage consultation
          </Link>
        </li>
        <li className="govuk-breadcrumbs__list-item" aria-current="page">
          Choose sections
        </li>
      </ol>
    </nav>
  );

  const lpaName = pack?.consultation?.org_name || consultationName || 'LPA';
  const allSelected = sections.length > 0 && sections.every(section => section.include);

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    const checked = e.target.checked;
    setSections(prev => prev.map(section => ({ ...section, include: checked })));
    setValidationError('');
  };

  const handleSectionChange = (sectionKey: string) => {
    setSections(prev =>
      prev.map(section => (section.sectionKey === sectionKey ? { ...section, include: !section.include } : section))
    );
    setValidationError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!sections.some(section => section.include)) {
      setValidationError(CONSULTATION_VALIDATION_MESSAGES.lpaSectionsSelection.empty);
      return;
    }

    setSaving(true);
    try {
      await save();
      navigate(
        `${S37_BASE_URL}/${applicationId}/consultation/${consultationId}/lpa-share-documents?consultationName=${encodeURIComponent(consultationName)}`
      );
    } catch (err) {
      log.error('Error saving selected sections:', err);
      setSubmitError('Failed to save the selected sections. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;

  return (
    <>
      <PageTitle title="Choose the sections you want to share" />
      <div className="govuk-width-container">
        {(validationError || submitError) && (
          <div className="govuk-error-summary govuk-!-width-two-thirds" role="alert" tabIndex={-1}>
            <h2 className="govuk-error-summary__title">There is a problem</h2>
            <div className="govuk-error-summary__body">
              <ul className="govuk-list govuk-error-summary__list">
                <li>{validationError ? <a href="#select-all-sections">{validationError}</a> : submitError}</li>
              </ul>
            </div>
          </div>
        )}

        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <h1 className="govuk-heading-l">
              <span className="govuk-caption-xl govuk-!-margin-top-0">
                <strong>{lpaName}</strong>
              </span>
              Choose the sections you want to share
            </h1>

            <form onSubmit={handleSubmit} noValidate>
              <div className={`govuk-form-group ${validationError ? 'govuk-form-group--error' : ''}`}>
                <fieldset className="govuk-fieldset" aria-describedby={`sections-hint${validationError ? ' sections-error' : ''}`}>
                  <legend className="govuk-fieldset__legend govuk-visually-hidden">
                    Choose the sections you want to share
                  </legend>
                  <div id="sections-hint" className="govuk-hint">
                    Choose the information you want to share with the consultee.
                  </div>
                  {validationError && (
                    <p id="sections-error" className="govuk-error-message">
                      <span className="govuk-visually-hidden">Error:</span> {validationError}
                    </p>
                  )}
                  <div className="govuk-checkboxes" data-module="govuk-checkboxes">
                    <div className="govuk-checkboxes__item">
                      <input
                        className="govuk-checkboxes__input"
                        id="select-all-sections"
                        name="select-all-sections"
                        type="checkbox"
                        checked={allSelected}
                        onChange={handleSelectAll}
                      />
                      <label className="govuk-label govuk-checkboxes__label" htmlFor="select-all-sections">
                        Select all
                      </label>
                    </div>
                    <div className="govuk-!-margin-top-4">
                      {sections.map((section, idx) => (
                        <div className="govuk-checkboxes__item" key={section.sectionKey}>
                          <input
                            className="govuk-checkboxes__input"
                            id={`section-${idx}`}
                            name="sections"
                            type="checkbox"
                            value={section.sectionKey}
                            checked={section.include}
                            onChange={() => handleSectionChange(section.sectionKey)}
                          />
                          <label className="govuk-label govuk-checkboxes__label" htmlFor={`section-${idx}`}>
                            {section.sectionKey}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                </fieldset>
              </div>

              <div className="govuk-button-group">
                <button type="submit" className="govuk-button" disabled={saving}>
                  {saving ? 'Saving...' : 'Save and continue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </>
  );
};

export default LpaShareSectionsPage;
