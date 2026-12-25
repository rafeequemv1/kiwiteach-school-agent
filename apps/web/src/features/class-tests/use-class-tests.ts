import {
  type CreateAiMcqTestBody,
  type CreateTestBody,
  type CreateWrittenTestBody,
  type ReplaceQuery,
  type ResponseOf,
  routes,
  type UpdateTestBody,
} from '@kiwiteach/shared';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../lib/api';

type TestResponse = ResponseOf<typeof routes.classTest>;

export function useClassTests(schoolId: string) {
  return useQuery({
    queryKey: ['class-tests', schoolId],
    queryFn: ({ signal }) => api(routes.classTests, { params: { schoolId }, signal }),
  });
}

/** Every listed school's tests at once, for the explorer's "All" institutes filter. */
export function useAllClassTests(schoolIds: string[]) {
  return useQueries({
    queries: schoolIds.map((schoolId) => ({
      queryKey: ['class-tests', schoolId],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api(routes.classTests, { params: { schoolId }, signal }),
    })),
  });
}

export function useClassTest(schoolId: string, testId: string) {
  return useQuery({
    queryKey: ['class-test', schoolId, testId],
    queryFn: ({ signal }) => api(routes.classTest, { params: { schoolId, testId }, signal }),
  });
}

/** After any change the API answers with the whole test; keep it and refresh the list. */
function useTestChange<V>(schoolId: string, call: (v: V) => Promise<TestResponse>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: call,
    onSuccess: (data) => {
      client.setQueryData(['class-test', schoolId, data.test.id], data);
      void client.invalidateQueries({ queryKey: ['class-tests', schoolId] });
      // The printed paper of the same test, where one is on screen.
      void client.invalidateQueries({ queryKey: ['test-paper', schoolId, data.test.id] });
    },
  });
}

export function useCreateTest(schoolId: string) {
  return useTestChange(schoolId, (body: z.input<typeof CreateTestBody>) =>
    api(routes.createTest, { params: { schoolId }, body }),
  );
}

/** Saves a written paper (the AI chat's descriptive paper) as a class test of its own. */
export function useCreateWrittenTest(schoolId: string) {
  return useTestChange(schoolId, (body: z.input<typeof CreateWrittenTestBody>) =>
    api(routes.createWrittenTest, { params: { schoolId }, body }),
  );
}

/** Saves an MCQ paper the AI chat wrote as a class test of the school's own questions. */
export function useCreateAiMcqTest(schoolId: string) {
  return useTestChange(schoolId, (body: z.input<typeof CreateAiMcqTestBody>) =>
    api(routes.createAiMcqTest, { params: { schoolId }, body }),
  );
}

export function useRenameTest(schoolId: string, testId: string) {
  return useTestChange(schoolId, (name: string) =>
    api(routes.renameTest, { params: { schoolId, testId }, body: { name } }),
  );
}

/** Name, status, date, folder or classes of any test of the school. */
export function useUpdateTest(schoolId: string) {
  return useTestChange(
    schoolId,
    ({ testId, ...body }: { testId: string } & z.input<typeof UpdateTestBody>) =>
      api(routes.renameTest, { params: { schoolId, testId }, body }),
  );
}

export function useDuplicateTest(schoolId: string) {
  return useTestChange(schoolId, (testId: string) =>
    api(routes.duplicateTest, { params: { schoolId, testId } }),
  );
}

export function useMoveTests(schoolId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { testIds: string[]; folderId: string | null }) =>
      api(routes.moveTests, { params: { schoolId }, body }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['class-tests', schoolId] }),
  });
}

export type ReplaceOptions = z.input<typeof ReplaceQuery>;

export function useReplaceQuestion(schoolId: string, testId: string) {
  return useTestChange(
    schoolId,
    ({ questionId, options = {} }: { questionId: string; options?: ReplaceOptions }) =>
      api(routes.replaceTestQuestion, {
        params: { schoolId, testId, questionId },
        query: options,
      }),
  );
}

/** The paper's whole question list, in order (reorder, add, undo, redo). */
export function useSetQuestions(schoolId: string, testId: string) {
  return useTestChange(schoolId, (questionIds: string[]) =>
    api(routes.setTestQuestions, { params: { schoolId, testId }, body: { questionIds } }),
  );
}

export function useRemoveQuestion(schoolId: string, testId: string) {
  return useTestChange(schoolId, (questionId: string) =>
    api(routes.removeTestQuestion, { params: { schoolId, testId, questionId } }),
  );
}

export function useDeleteTest(schoolId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (testId: string) => api(routes.deleteTest, { params: { schoolId, testId } }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['class-tests', schoolId] }),
  });
}

/** Delete a test of any of the person's schools (the explorer's bulk delete). */
export function useDeleteSchoolTest() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (v: { schoolId: string; testId: string }) => api(routes.deleteTest, { params: v }),
    onSuccess: (_, v) => client.invalidateQueries({ queryKey: ['class-tests', v.schoolId] }),
  });
}
