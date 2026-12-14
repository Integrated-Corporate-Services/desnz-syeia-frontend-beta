import { useCallback, useEffect } from 'react';
import { OBJECTION_ROUTES } from '../constants/objectionRoutes';
import { useObjectionForm } from './useObjectionForm';
import type { WithdrawableObjections } from '../types/objectionJourney';

/**
 * The withdraw pages' form, with the objections the verified email can withdraw (SYEIA-2943) and the saved selection
 * and reason (SYEIA-2958) taken from the same journey read, so the CPO shown is always the one they belong to.
 * Without a verified withdraw journey, back to the start. `setWithdrawable` keeps the page in step after a Remove.
 */
export function useWithdrawableObjections() {
  const form = useObjectionForm();
  const { journey, setJourney, navigate } = form;
  const withdrawable = journey?.withdrawable ?? null;

  useEffect(() => {
    if (journey && !journey.withdrawable) navigate(OBJECTION_ROUTES.REFERENCE, { replace: true });
  }, [journey, navigate]);

  const setWithdrawable = useCallback((next: WithdrawableObjections) => {
    setJourney((current) => (current ? { ...current, withdrawable: next } : current));
  }, [setJourney]);

  return { ...form, withdrawable, setWithdrawable };
}
