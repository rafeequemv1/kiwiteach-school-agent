import {
  type Answers,
  type AnswerValue,
  ApiCallError,
  type AttemptStatus,
  type Integrity,
  routes,
} from '@kiwiteach/shared';
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';

/**
 * A student's answers during an online test.
 *
 * Every change is written to this device at once, so a refresh, a crash or a
 * dropped connection loses nothing, and sent to the server a moment later
 * (several quick changes become one save). Failed saves retry with backoff and
 * resume when the browser comes back online. The server keeps the time, so a
 * device clock cannot extend the test.
 */

export type SaveState = 'saved' | 'saving' | 'offline';

interface Local {
  answers: Answers;
  marked: string[];
}

const SAVE_DELAY_MS = 1500;
const MAX_RETRY_MS = 30_000;
/** Where this device keeps an attempt's answers; retakes get their own place. */
export const examStorageKey = (examId: string, attemptNo: number) =>
  attemptNo === 1 ? `kt-exam:${examId}` : `kt-exam:${examId}:${attemptNo}`;

function readLocal(key: string): Local | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Local) : null;
  } catch {
    return null;
  }
}

function writeLocal(key: string, value: Local) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the server copy still holds the answers.
  }
}

export function clearLocal(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing kept.
  }
}

/** Errors that mean saving is over for this attempt, not a network hiccup. */
const FINAL = new Set(['time_up', 'already_submitted', 'attempt_not_found']);

export function useExamAnswers(
  examId: string,
  fromServer: Answers,
  attemptNo: number,
  /** Integrity counters, sent with every save. */
  integrity: RefObject<Integrity>,
) {
  const key = examStorageKey(examId, attemptNo);
  const [answers, setAnswers] = useState<Answers>(() => ({
    ...fromServer,
    // This device saw every change first, so its copy wins.
    ...readLocal(key)?.answers,
  }));
  const [marked, setMarked] = useState<Set<string>>(() => new Set(readLocal(key)?.marked ?? []));
  const [state, setState] = useState<SaveState>('saved');
  /** The server handed the attempt in (the violation limit was reached). */
  const [handedIn, setHandedIn] = useState(false);
  const latest = useRef(answers);
  const sentVersion = useRef(0);
  const version = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const retryMs = useRef(2000);
  const closed = useRef(false);
  const inFlight = useRef<Promise<boolean> | null>(null);

  const send = useCallback(async (): Promise<boolean> => {
    if (closed.current) return true;
    if (inFlight.current) await inFlight.current;
    if (sentVersion.current === version.current) return true;
    const v = version.current;
    setState('saving');
    const body = { answers: latest.current, attempt: attemptNo, integrity: integrity.current };
    const run = api(routes.saveAnswers, { params: { examId }, body })
      .then((saved) => {
        if (saved.submitted) {
          closed.current = true;
          clearLocal(key);
          setHandedIn(true);
        }
        sentVersion.current = Math.max(sentVersion.current, v);
        retryMs.current = 2000;
        setState(sentVersion.current === version.current ? 'saved' : 'saving');
        return true;
      })
      .catch((err: unknown) => {
        if (err instanceof ApiCallError && FINAL.has(err.code)) {
          closed.current = true;
          setState('saved');
          return true;
        }
        setState('offline');
        clearTimeout(timer.current);
        timer.current = setTimeout(() => void send(), retryMs.current);
        retryMs.current = Math.min(retryMs.current * 2, MAX_RETRY_MS);
        return false;
      })
      .finally(() => {
        inFlight.current = null;
      });
    inFlight.current = run;
    return run;
  }, [examId, attemptNo, integrity, key]);

  useEffect(() => {
    latest.current = answers;
    writeLocal(key, { answers, marked: [...marked] });
  }, [key, answers, marked]);

  // Local answers the server has not seen yet (from before a reload) go up now.
  useEffect(() => {
    const server = JSON.stringify(fromServer);
    if (JSON.stringify(latest.current) !== server) {
      version.current++;
      void send();
    }
  }, [fromServer, send]);

  useEffect(() => {
    const online = () => void send();
    window.addEventListener('online', online);
    return () => {
      window.removeEventListener('online', online);
      clearTimeout(timer.current);
    };
  }, [send]);

  const choose = useCallback(
    (questionId: string, answer: AnswerValue | null) => {
      setAnswers((prev) => {
        const next = { ...prev };
        if (answer === null) delete next[questionId];
        else next[questionId] = answer;
        return next;
      });
      version.current++;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void send(), SAVE_DELAY_MS);
    },
    [send],
  );

  /** Something to report besides answers (an integrity event): save soon. */
  const bump = useCallback(() => {
    version.current++;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void send(), 300);
  }, [send]);

  const toggleMark = useCallback((questionId: string) => {
    setMarked((prev) => {
      const next = new Set(prev);
      if (!next.delete(questionId)) next.add(questionId);
      return next;
    });
  }, []);

  /** Sends the last answers, then hands in. The server grades. */
  const submit = useCallback(async (): Promise<AttemptStatus> => {
    clearTimeout(timer.current);
    await send();
    const status = await api(routes.submitExam, {
      params: { examId },
      query: { attempt: attemptNo },
    });
    closed.current = true;
    clearLocal(key);
    return status;
  }, [examId, attemptNo, key, send]);

  return { answers, marked, state, handedIn, choose, toggleMark, bump, submit };
}
