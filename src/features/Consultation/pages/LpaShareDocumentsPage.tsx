import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { S37_BASE_URL } from '../../../constants/s37';
import { FILE_CATEGORY_LABELS } from '../../../constants/fileCategoryConstants';
import { LPA_DOCUMENT_CATEGORY_SECTIONS } from '../../../constants/consultationSections';
import { useGetApplicationId } from '../../../hooks/useGetApplicationId';
import { useLpaConsultationPack } from '../../../hooks/useLpaConsultationPack';
import { PackDocument } from '../../../types/consultationPack';
import { createLogger } from '../../../utils/logger';
import PageTitle from '../../../components/PageTitle';
import { useBreadcrumb } from '../../../context/BreadcrumbContext';

const log = createLogger('LpaShareDocumentsPage');

const getDocumentSection = (doc: PackDocument): string =>
  LPA_DOCUMENT_CATEGORY_SECTIONS[doc.documentCategory] || FILE_CATEGORY_LABELS[doc.documentCategory] || 'Other documents';

const LpaShareDocumentsPage: React.FC = () => {
  const navigate = useNavigate();
  const applicationId = useGetApplicationId();
  const { consultationId } = useParams();
  const [searchParams] = useSearchParams();
  const consultationName = searchParams.get('consultationName') || '';

  const { pack, sections, documents, setDocuments, loading, error, save } = useLpaConsultationPack(
    consultationId,
    applicationId
  );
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
          Choose documents
        </li>
      </ol>
    </nav>
  );

  // Only documents belonging to a section the user chose to share are selectable
  const groupedDocuments = useMemo(() => {
    const selectedSections = new Set(sections.filter(s => s.include).map(s => s.sectionKey));
    const groups = new Map<string, PackDocument[]>();
    documents.forEach(doc => {
      const section = getDocumentSection(doc);
      if (!selectedSections.has(section)) return;
      groups.set(section, [...(groups.get(section) || []), doc]);
    });
    return Array.from(groups.entries());
  }, [sections, documents]);

  const visibleDocuments = groupedDocuments.flatMap(([, docs]) => docs);
  const allSelected = visibleDocuments.length > 0 && visibleDocuments.every(doc => doc.include);

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    const checked = e.target.checked;
    const visibleIds = new Set(visibleDocuments.map(doc => doc.documentId));
    setDocuments(prev => prev.map(doc => (visibleIds.has(doc.documentId) ? { ...doc, include: checked } : doc)));
  };

  const handleDocumentChange = (documentId: string) => {
    setDocuments(prev => prev.map(doc => (doc.documentId === documentId ? { ...doc, include: !doc.include } : doc)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSaving(true);
    try {
      // Documents from sections that are not shared must not be included
      const visibleIds = new Set(visibleDocuments.map(doc => doc.documentId));
      await save(documents.map(doc => (visibleIds.has(doc.documentId) ? doc : { ...doc, include: false })));
      navigate(
        `${S37_BASE_URL}/${applicationId}/consultation/${consultationId}/lpa-additional-documents?consultationName=${encodeURIComponent(consultationName)}`
      );
    } catch (err) {
      log.error('Error saving selected documents:', err);
      setSubmitError('Failed to save the selected documents. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;

  const lpaName = pack?.consultation?.org_name || consultationName || 'LPA';

  return (
    <>
      <PageTitle title="Choose the documents you want to share for each section" />
      <div className="govuk-width-container">
        {submitError && (
          <div className="govuk-error-summary govuk-!-width-two-thirds" role="alert" tabIndex={-1}>
            <h2 className="govuk-error-summary__title">There is a problem</h2>
            <div className="govuk-error-summary__body">
              <p>{submitError}</p>
            </div>
          </div>
        )}

        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <h1 className="govuk-heading-l">
              <span className="govuk-caption-xl govuk-!-margin-top-0">
                <strong>{lpaName}</strong>
              </span>
              Choose the documents you want to share for each section
            </h1>
            <p className="govuk-body govuk-hint">You can add additional supporting documents on the next page.</p>

            <form onSubmit={handleSubmit} noValidate>
              {visibleDocuments.length === 0 ? (
                <p className="govuk-body">There are no documents available for the sections you chose.</p>
              ) : (
                <>
                  <div className="govuk-checkboxes govuk-!-margin-bottom-6" data-module="govuk-checkboxes">
                    <div className="govuk-checkboxes__item">
                      <input
                        className="govuk-checkboxes__input"
                        id="select-all-documents"
                        name="select-all-documents"
                        type="checkbox"
                        checked={allSelected}
                        onChange={handleSelectAll}
                      />
                      <label className="govuk-label govuk-checkboxes__label" htmlFor="select-all-documents">
                        Select all documents
                      </label>
                    </div>
                  </div>

                  {groupedDocuments.map(([sectionName, docs]) => (
                    <div className="govuk-form-group" key={sectionName}>
                      <fieldset className="govuk-fieldset">
                        <legend className="govuk-fieldset__legend govuk-fieldset__legend--s">{sectionName}</legend>
                        <div className="govuk-checkboxes" data-module="govuk-checkboxes">
                          {docs.map(doc => (
                            <div className="govuk-checkboxes__item" key={doc.documentId}>
                              <input
                                className="govuk-checkboxes__input"
                                id={`doc-${doc.documentId}`}
                                name="documents"
                                type="checkbox"
                                value={doc.documentId}
                                checked={doc.include}
                                onChange={() => handleDocumentChange(doc.documentId)}
                              />
                              <label className="govuk-label govuk-checkboxes__label" htmlFor={`doc-${doc.documentId}`}>
                                {doc.documentTitle || 'Document'}
                              </label>
                            </div>
                          ))}
                        </div>
                      </fieldset>
                    </div>
                  ))}
                </>
              )}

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

export default LpaShareDocumentsPage;
