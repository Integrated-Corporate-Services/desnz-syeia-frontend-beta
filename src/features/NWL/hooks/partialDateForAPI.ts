import { formatDateForAPI } from '../ApplicationDetails/services/applicationDetailsService';

/**
 * The date to send on a partial save: null when the fields were emptied, undefined while
 * they do not yet make a real date (so whatever is saved is left alone).
 */
export const partialDateForAPI = (
  day: string,
  month: string,
  year: string
): string | null | undefined => {
  if (!day && !month && !year) return null;
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^\d{4}$/.test(year)) return undefined;
  const date = formatDateForAPI(day, month, year);
  const parsed = new Date(date);
  // Rejects values like 31 February, which Date otherwise rolls into the next month
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date) ? date : undefined;
};
