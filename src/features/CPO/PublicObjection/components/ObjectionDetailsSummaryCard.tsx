import React from 'react';
import ObjectionSummaryCard from './ObjectionSummaryCard';
import { NOT_PROVIDED } from './ObjectionAnswerValues';
import { publicObjectionService } from '../services/publicObjectionService';
import { DOCUMENT_STATUS_TEXT } from '../constants/objectionContent';
import { changeLink, OBJECTION_ROUTES } from '../constants/objectionRoutes';
import type { ObjectionJourney } from '../types/objectionJourney';

/**
 * Uploaded documents as download links (only this journey's session can download them), or "None". A document still
 * being scanned, or rejected, has no link and says why. The list is a live region because polling can change a status
 * while the user is on the page.
 */
const DocumentLinks: React.FC<{ documents: ObjectionJourney['documents'] }> = ({ documents }) =>
  documents.length ? (
    <ul className="govuk-list" aria-live="polite">
      {documents.map((document) => (
        <li key={document.fileId}>
          {document.status === 'rejected' ? (
            <>
              {document.fileName}
              <span className="govuk-error-message govuk-!-margin-bottom-0">{DOCUMENT_STATUS_TEXT.rejected}</span>
            </>
          ) : document.status === 'checking' ? (
            <>
              {document.fileName}
              <span className="govuk-hint govuk-!-margin-bottom-0">{DOCUMENT_STATUS_TEXT.checking}</span>
            </>
          ) : (
            <a className="govuk-link govuk-link--no-visited-state" href={publicObjectionService.documentDownloadUrl(document.fileId)} target="_blank" rel="noopener noreferrer">
              {document.fileName}<span className="govuk-visually-hidden"> (opens in a new tab)</span>
            </a>
          )}
        </li>
      ))}
    </ul>
  ) : <>None</>;

/** SYEIA-2933: the objection text and the documents that support it. */
const ObjectionDetailsSummaryCard: React.FC<{ journey: ObjectionJourney }> = ({ journey }) => (
  <ObjectionSummaryCard
    title="The objection"
    changeTo={changeLink(OBJECTION_ROUTES.OBJECTION)}
    rows={[
      { id: 'objection-details', label: 'Objection', value: journey.objectionDetails || NOT_PROVIDED },
      { id: 'objection-documents', label: 'Documents', value: <DocumentLinks documents={journey.documents} /> },
    ]}
  />
);

export default ObjectionDetailsSummaryCard;
