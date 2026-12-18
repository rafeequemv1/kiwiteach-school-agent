import type { Question } from '../features/quiz/types';
import {
  fetchPyqFilterOptions,
  fetchPyqPracticeQuestions,
  fetchPyqYearCounts,
  fetchPyqYearPreview,
  fetchPyqYearQuestions,
  type PyqFilterOptions,
  type PyqPracticeRow,
  type PyqYearQuestionRow,
} from './pyqRepository';

export type QuestionBankAccess = {
  fetchReplacementCandidates(input: {
    difficulty?: string | null;
    questionType?: string | null;
    topicTag?: string | null;
    requireFigure?: boolean;
    excludeIds?: string[];
    limit: number;
  }): Promise<Question[]>;
};

export type PyqAccess = {
  fetchFilterOptions(): Promise<PyqFilterOptions>;
  fetchPracticeQuestions(input: {
    year?: number | null;
    subjectName?: string | null;
    limit: number;
  }): Promise<PyqPracticeRow[]>;
  fetchYearCounts(
    minYear?: number,
    maxYear?: number,
    exam?: string,
  ): Promise<Record<number, number>>;
  fetchYearQuestions(year: number, limit?: number, exam?: string): Promise<PyqYearQuestionRow[]>;
  fetchYearPreview(year: number, exam?: string): Promise<PyqYearQuestionRow[]>;
};

export type AppDatabaseAdapter = {
  questionBank: QuestionBankAccess;
  pyq: PyqAccess;
};

export const apiDatabaseAdapter: AppDatabaseAdapter = {
  questionBank: {
    // The question bank is not part of the public website.
    fetchReplacementCandidates: async () => [],
  },
  pyq: {
    fetchFilterOptions: fetchPyqFilterOptions,
    fetchPracticeQuestions: fetchPyqPracticeQuestions,
    fetchYearCounts: fetchPyqYearCounts,
    fetchYearQuestions: fetchPyqYearQuestions,
    fetchYearPreview: fetchPyqYearPreview,
  },
};
