import React from "react";
import { Link } from "react-router-dom";
import type { DocumentLink } from "../utils/consultationSectionRows";

interface SummaryCardSection {
  title: string;
  items: { label: string; value: string; docs?: DocumentLink[] }[];
  changeUrl?: string;
}

interface SummaryCardProps {
  sections: SummaryCardSection[];
  onDocumentClick?: (doc: DocumentLink) => void;
  heading?: string;
}

const SummaryCard: React.FC<SummaryCardProps> = ({ sections, heading, onDocumentClick }) => (
  <>
    {heading && (
      <h2 className="govuk-heading-l govuk-!-margin-bottom-2">{heading}</h2>
    )}
    {sections.map((section, idx) => {
      // Full width labels only when no row has a value; mixed lists must keep the table columns
      const labelsOnly = section.items.length > 0 && section.items.every(item => !item.value);
      return (
      <div className="govuk-summary-card govuk-!-margin-bottom-6" key={idx}>
        <div className="govuk-summary-card__title-wrapper">
          <h3 className="govuk-summary-card__title">{section.title}</h3>
          {section.changeUrl && (
            <div className="govuk-summary-card__actions">
              <Link to={section.changeUrl} className="govuk-link">Change</Link>
            </div>
          )}
        </div>
        <div className="govuk-summary-card__content">
          <dl className="govuk-summary-list govuk-!-margin-bottom-0">
            {section.items.map((item, i) => (
              <div className="govuk-summary-list__row" key={i}>
                <dt className="govuk-summary-list__key" style={labelsOnly ? { width: '100%' } : undefined}>{item.label}</dt>
                {labelsOnly ? null : <dd className="govuk-summary-list__value" style={{ whiteSpace: 'pre-line' }}>
                  {item.docs && item.docs.length > 0 && onDocumentClick ? (
                    <ul className="govuk-list govuk-!-margin-bottom-0">
                      {item.docs.map((doc, d) => (
                        <li key={d}>
                          <a href="#" className="govuk-link" onClick={e => { e.preventDefault(); onDocumentClick(doc); }}>{doc.title}</a>
                        </li>
                      ))}
                    </ul>
                  ) : item.value}
                </dd>}
              </div>
            ))}
          </dl>
        </div>
      </div>
      );
    })}
  </>
);

export default SummaryCard;
