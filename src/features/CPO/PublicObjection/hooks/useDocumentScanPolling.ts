import { useEffect, useState } from 'react';
import { DOCUMENT_SCAN_POLL_MAX_MS, DOCUMENT_SCAN_POLL_MS } from '../constants/objectionContent';
import { ObjectionJourneyMissing, ObjectionRateLimited, publicObjectionService } from '../services/publicObjectionService';
import type { ObjectionJourney } from '../types/objectionJourney';

/**
 * Re-reads the journey while any uploaded document is still being virus scanned.
 * After a failed check it waits longer each time. It stops, and hands the failure to `onFailure`, when asking again
 * cannot help: the journey has ended or the service is rate limiting. It starts again when the journey changes.
 */
export function useDocumentScanPolling(
  journey: ObjectionJourney | null,
  onUpdate: (journey: ObjectionJourney) => void,
  onFailure: (failure: unknown) => void,
) {
  const checking = Boolean(journey?.documents.some((document) => document.status === 'checking'));
  const [failedChecks, setFailedChecks] = useState(0);
  const [stoppedFor, setStoppedFor] = useState<ObjectionJourney | null>(null);
  const stopped = journey !== null && stoppedFor === journey;

  useEffect(() => {
    if (!checking || stopped) return undefined;
    let active = true;
    const delay = Math.min(DOCUMENT_SCAN_POLL_MS * 2 ** failedChecks, DOCUMENT_SCAN_POLL_MAX_MS);
    const timer = window.setTimeout(() => {
      publicObjectionService.get()
        .then((updated) => {
          if (!active) return;
          setFailedChecks(0);
          onUpdate(updated);
        })
        .catch((failure) => {
          if (!active) return;
          if (failure instanceof ObjectionJourneyMissing || failure instanceof ObjectionRateLimited) {
            setStoppedFor(journey);
            onFailure(failure);
          } else {
            setFailedChecks((count) => count + 1);
          }
        });
    }, delay);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [checking, stopped, journey, onUpdate, onFailure, failedChecks]);
}
