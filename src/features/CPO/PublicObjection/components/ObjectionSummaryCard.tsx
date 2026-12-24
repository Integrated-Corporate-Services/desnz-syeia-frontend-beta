import React from 'react';
import { Link } from 'react-router-dom';
import '../../styles/cpo.css';

export interface ObjectionSummaryRow {
  /** Error summary links jump here when submitting finds this answer missing. */
  id?: string;
  label: string;
  value: React.ReactNode;
  changeTo?: string;
}

interface ObjectionSummaryCardProps {
  title: string;
  rows: ObjectionSummaryRow[];
  /** A single Change link for the whole card, used when every row is changed on the same page. */
  changeTo?: string;
  /** A Remove action for the whole card (SYEIA-2959 AC5). */
  onRemove?: () => void;
  removeDisabled?: boolean;
}

/**
 * GOV.UK summary card for the objection answers. The shared SummaryCard only takes text values and a card-level link,
 * so this one adds row-level Change links and formatted values (addresses, document lists).
 */
const ObjectionSummaryCard: React.FC<ObjectionSummaryCardProps> = ({ title, rows, changeTo, onRemove, removeDisabled }) => (
  <div className="govuk-summary-card">
    <div className="govuk-summary-card__title-wrapper">
      <h2 className="govuk-summary-card__title">{title}</h2>
      {(changeTo || onRemove) && (
        <ul className="govuk-summary-card__actions">
          {changeTo && (
            <li className="govuk-summary-card__action">
              <Link className="govuk-link govuk-link--no-visited-state" to={changeTo}>
                Change<span className="govuk-visually-hidden"> {title.toLowerCase()}</span>
              </Link>
            </li>
          )}
          {onRemove && (
            <li className="govuk-summary-card__action">
              {/* Same link-styled button as removing an uploaded document (SYEIA-2932). */}
              <button className="govuk-link cpo-notice-text-action" type="button" disabled={removeDisabled} onClick={onRemove}>
                Remove<span className="govuk-visually-hidden"> {title}</span>
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
    <div className="govuk-summary-card__content">
      <dl className="govuk-summary-list">
        {/* GOV.UK keeps an empty actions column only when other rows have actions, so cards with none use the full width. */}
        {rows.map((row, _index, allRows) => (
          <div
            className={`govuk-summary-list__row${!row.changeTo && allRows.some((other) => other.changeTo) ? ' govuk-summary-list__row--no-actions' : ''}`}
            key={row.label}
            id={row.id}
          >
            <dt className="govuk-summary-list__key">{row.label}</dt>
            <dd className="govuk-summary-list__value cpo-summary-value--multiline">{row.value}</dd>
            {row.changeTo && (
              <dd className="govuk-summary-list__actions">
                <Link className="govuk-link govuk-link--no-visited-state" to={row.changeTo}>
                  Change<span className="govuk-visually-hidden"> {row.label.toLowerCase()}</span>
                </Link>
              </dd>
            )}
          </div>
        ))}
      </dl>
    </div>
  </div>
);

export default ObjectionSummaryCard;
