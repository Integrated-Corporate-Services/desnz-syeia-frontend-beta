import React from 'react';
import { OBJECTION_STATUS_TAGS } from '../constants/applicantObjectionsContent';
import type { ApplicantObjectionStatus } from '../types/applicantObjections';

/** Live or Withdrawn, in the design's tag colours. */
const ObjectionStatusTag: React.FC<{ status: ApplicantObjectionStatus }> = ({ status }) => (
  <strong className={`govuk-tag ${OBJECTION_STATUS_TAGS[status].className}`}>{OBJECTION_STATUS_TAGS[status].label}</strong>
);

export default ObjectionStatusTag;
