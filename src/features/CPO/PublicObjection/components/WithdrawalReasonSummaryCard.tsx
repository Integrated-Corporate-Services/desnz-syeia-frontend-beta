import React from 'react';
import ObjectionSummaryCard from './ObjectionSummaryCard';
import { OBJECTION_ROUTES } from '../constants/objectionRoutes';

export const NO_REASON_GIVEN = 'No reason given';

/** SYEIA-2959 AC3, AC4: the reason for withdrawal, changed on the page where it was entered. */
const WithdrawalReasonSummaryCard: React.FC<{ reason: string }> = ({ reason }) => (
  <ObjectionSummaryCard
    title="Reason for withdrawal"
    changeTo={OBJECTION_ROUTES.WITHDRAW}
    rows={[{ label: 'Reason given', value: reason || NO_REASON_GIVEN }]}
  />
);

export default WithdrawalReasonSummaryCard;
