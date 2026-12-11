import React from 'react';
import ObjectionSummaryCard from './ObjectionSummaryCard';
import { NameList, NOT_PROVIDED } from './ObjectionAnswerValues';
import type { WithdrawableObjection } from '../types/objectionJourney';

interface WithdrawableObjectionSummaryCardProps {
  objection: WithdrawableObjection;
  /** Only when several objections are being withdrawn (SYEIA-2959 AC5). */
  onRemove?: () => void;
  removeDisabled?: boolean;
}

/** SYEIA-2946 / SYEIA-2959: one objection that is about to be withdrawn. */
const WithdrawableObjectionSummaryCard: React.FC<WithdrawableObjectionSummaryCardProps> = ({ objection, onRemove, removeDisabled }) => (
  <ObjectionSummaryCard
    title={objection.objectionReference}
    onRemove={onRemove}
    removeDisabled={removeDisabled}
    rows={[
      { label: 'Objector', value: objection.objectorName },
      { label: 'Objection', value: objection.objectionDetails || NOT_PROVIDED },
      { label: 'Documents', value: <NameList names={objection.documentNames} /> },
    ]}
  />
);

export default WithdrawableObjectionSummaryCard;
