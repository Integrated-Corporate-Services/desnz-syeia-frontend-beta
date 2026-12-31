import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useGetApplicationId } from '../../../hooks/useGetApplicationId';
import { NWL_BASE_URL } from '../../../constants/nwl';
import { createLogger } from '../../../utils/logger';
import { saveForLaterRequest, SaveForLaterSection } from '../services/nwlSaveForLaterService';

const logger = createLogger('useSaveForLater');

const SAVE_ERROR = 'Your progress could not be saved. Please try again.';

interface Options<T> {
  /** Task list subsection the page belongs to. */
  subsection: string;
  /** Module the answers belong to. Omit when there is nothing beyond uploaded files. */
  section?: SaveForLaterSection;
  /**
   * The page's answers, keyed by API field name. Leave a field undefined to keep what is
   * saved, or send null to clear it. Other keys only count towards the task status.
   */
  values: T;
  /** Values implied by the page rather than entered by the user. */
  context?: object;
  /** The asset being edited. */
  assetId?: string;
  /** False while the page is still loading its saved answers, so blanks cannot replace them. */
  ready?: boolean;
  /**
   * Runs before saving, e.g. to upload selected files. Return false to stay on the page, or
   * values that changed during the call and have not re-rendered yet.
   */
  beforeSave?: () => Promise<false | Partial<T> | void>;
}

export interface SaveForLater {
  save: () => Promise<void>;
  isReady: boolean;
  isSaving: boolean;
  error: string;
}

export function useSaveForLater<T extends object>({
  subsection,
  section,
  values,
  context,
  assetId,
  ready = true,
  beforeSave,
}: Options<T>): SaveForLater {
  const applicationId = useGetApplicationId();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  const [phase, setPhase] = useState<'loading' | 'applying' | 'ready'>('loading');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const baseline = useRef('');
  const valuesRef = useRef(values);
  valuesRef.current = values;

  useEffect(() => {
    setPhase('loading');
  }, [applicationId, pathname, search]);

  useEffect(() => {
    if (ready && phase === 'loading') setPhase('applying');
  }, [ready, phase]);

  // Runs a render after the page's own effects have copied server data into the form,
  // so the baseline reflects what is already saved.
  useEffect(() => {
    if (phase !== 'applying') return;
    baseline.current = JSON.stringify(valuesRef.current);
    setPhase('ready');
  }, [phase]);

  const save = async () => {
    if (!applicationId) return;
    setIsSaving(true);
    setError('');
    try {
      const extra = await beforeSave?.();
      if (extra === false) return;
      const current = { ...valuesRef.current, ...extra };
      await saveForLaterRequest(applicationId, {
        subsection,
        section,
        data: current,
        context,
        assetId,
        changed: JSON.stringify(current) !== baseline.current,
      });
      navigate(`${NWL_BASE_URL}/${applicationId}/task-list`);
    } catch (err) {
      logger.error('Failed to save for later', { error: err });
      setError(SAVE_ERROR);
    } finally {
      setIsSaving(false);
    }
  };

  return { save, isReady: phase === 'ready', isSaving, error };
}
