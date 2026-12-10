import { type Dispatch, type RefObject, type SetStateAction, useCallback, useEffect } from 'react';
import { saveOnlineExamDraft } from '../../services/studentTestService';
import type { Question } from '../../types';
import type { AutosaveState, ConnectionState } from './examSessionUtils';

/** Server clock offset, the local draft safety net and autosaving answers to the server. */
export function useExamDraftSync({
  questions,
  attemptId,
  testId,
  topic,
  serverNow,
  endsAt,
  initialAnswers,
  mapDisplayAnswersToServer,
  mapServerAnswersToDisplay,
  setAnswers,
  setAutosaveState,
  setConnectionState,
  isSubmittedRef,
  answersRef,
  serverOffsetMsRef,
  lastAutosaveJsonRef,
  localDraftKeyRef,
}: {
  questions: Question[];
  attemptId?: string | null;
  testId?: string | null;
  topic: string;
  serverNow?: string | null;
  endsAt?: string | null;
  initialAnswers?: Record<number, number>;
  mapDisplayAnswersToServer: (
    displayAnswers: Record<number, number | undefined>,
  ) => Record<number, number | undefined>;
  mapServerAnswersToDisplay: (serverAnswers?: Record<number, number>) => Record<number, number>;
  setAnswers: Dispatch<SetStateAction<Record<number, number>>>;
  setAutosaveState: Dispatch<SetStateAction<AutosaveState>>;
  setConnectionState: Dispatch<SetStateAction<ConnectionState>>;
  isSubmittedRef: RefObject<boolean>;
  answersRef: RefObject<Record<number, number>>;
  serverOffsetMsRef: RefObject<number>;
  lastAutosaveJsonRef: RefObject<string>;
  localDraftKeyRef: RefObject<string>;
}) {
  useEffect(() => {
    if (serverNow) {
      serverOffsetMsRef.current = new Date(serverNow).getTime() - Date.now();
    }
  }, [serverNow]);

  useEffect(() => {
    localDraftKeyRef.current = `kiwi-online-exam-draft:${attemptId || testId || topic}`;
  }, [attemptId, testId, topic]);

  const readLocalDraft = useCallback((): Record<number, number> | null => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(localDraftKeyRef.current);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { answers?: Record<string, number>; savedAt?: string };
      if (!parsed.answers || typeof parsed.answers !== 'object') return null;
      const normalized: Record<number, number> = {};
      Object.entries(parsed.answers).forEach(([key, value]) => {
        const idx = Number(key);
        const selected = Number(value);
        if (Number.isInteger(idx) && idx >= 0 && Number.isInteger(selected) && selected >= 0) {
          normalized[idx] = selected;
        }
      });
      return normalized;
    } catch {
      return null;
    }
  }, []);

  const writeLocalDraft = useCallback(
    (serverAnswers: Record<number, number | undefined>) => {
      if (typeof window === 'undefined') return;
      try {
        window.localStorage.setItem(
          localDraftKeyRef.current,
          JSON.stringify({
            answers: serverAnswers,
            savedAt: new Date().toISOString(),
            attemptId: attemptId ?? null,
            testId: testId ?? null,
          }),
        );
        setConnectionState((prev) => (prev === 'offline' ? 'offline' : 'saved-local'));
      } catch {
        // Local draft is a best-effort safety net.
      }
    },
    [attemptId, testId],
  );

  const clearLocalDraft = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(localDraftKeyRef.current);
    } catch {
      // ignore storage cleanup errors
    }
  }, []);

  useEffect(() => {
    const localDraft = readLocalDraft();
    const displayAnswers = mapServerAnswersToDisplay(localDraft || initialAnswers);
    setAnswers(displayAnswers);
    lastAutosaveJsonRef.current = JSON.stringify(mapDisplayAnswersToServer(displayAnswers));
  }, [
    attemptId,
    initialAnswers,
    mapDisplayAnswersToServer,
    mapServerAnswersToDisplay,
    readLocalDraft,
  ]);

  const getServerRemainingSeconds = useCallback(() => {
    if (!endsAt) return null;
    const correctedNow = Date.now() + serverOffsetMsRef.current;
    return Math.max(0, Math.ceil((new Date(endsAt).getTime() - correctedNow) / 1000));
  }, [endsAt]);

  const saveDraftNow = useCallback(
    async (events: Array<Record<string, unknown>> = []) => {
      if (!attemptId || isSubmittedRef.current) return;
      const snapshot = answersRef.current;
      const serverSnapshot = mapDisplayAnswersToServer(snapshot);
      const json = JSON.stringify(serverSnapshot);
      writeLocalDraft(serverSnapshot);
      if (events.length === 0 && json === lastAutosaveJsonRef.current) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setConnectionState('offline');
        return;
      }
      setAutosaveState('saving');
      setConnectionState('syncing');
      try {
        await saveOnlineExamDraft(attemptId, serverSnapshot, questions.length, events);
        lastAutosaveJsonRef.current = json;
        setAutosaveState('saved');
        setConnectionState('online');
        clearLocalDraft();
      } catch (err) {
        console.warn('Online exam autosave failed:', err instanceof Error ? err.message : err);
        setAutosaveState('error');
        setConnectionState(
          typeof navigator !== 'undefined' && navigator.onLine === false
            ? 'offline'
            : 'saved-local',
        );
      }
    },
    [attemptId, clearLocalDraft, mapDisplayAnswersToServer, questions.length, writeLocalDraft],
  );

  return { writeLocalDraft, clearLocalDraft, getServerRemainingSeconds, saveDraftNow };
}
