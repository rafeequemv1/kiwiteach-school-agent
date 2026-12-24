import { routes, StudyExam } from '@kiwiteach/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../lib/api';
import { examFor } from './study-model';

const CHOICE = 'kiwi:study-exam';

function savedExam(): StudyExam | null {
  try {
    return StudyExam.safeParse(window.localStorage.getItem(CHOICE)).data ?? null;
  } catch {
    return null;
  }
}

export function useStudyProgress() {
  return useQuery({
    queryKey: ['study-progress'],
    queryFn: ({ signal }) => api(routes.studyProgress, { signal }),
  });
}

/** The exam on show (the switch at the top, else what they chose when they joined) and its data. */
export function useStudy() {
  const [picked, setPicked] = useState(savedExam);
  const progress = useStudyProgress();
  const exam = picked ?? (progress.data ? examFor(progress.data) : null);
  const catalog = useQuery({
    queryKey: ['study-catalog', exam],
    queryFn: ({ signal }) =>
      api(routes.studyCatalog, { params: { exam: exam as StudyExam }, signal }),
    enabled: exam !== null,
    staleTime: 5 * 60_000,
  });
  function pick(next: StudyExam) {
    setPicked(next);
    try {
      window.localStorage.setItem(CHOICE, next);
    } catch {
      // Private browsing: the choice lasts until the page closes.
    }
  }
  return { exam, pick, progress, catalog };
}
