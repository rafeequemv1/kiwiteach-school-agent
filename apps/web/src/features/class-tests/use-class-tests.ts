import { type CreateTestBody, type ResponseOf, routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../lib/api';

type TestResponse = ResponseOf<typeof routes.classTest>;

export function useClassTests(schoolId: string) {
  return useQuery({
    queryKey: ['class-tests', schoolId],
    queryFn: ({ signal }) => api(routes.classTests, { params: { schoolId }, signal }),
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
    },
  });
}

export function useCreateTest(schoolId: string) {
  return useTestChange(schoolId, (body: z.input<typeof CreateTestBody>) =>
    api(routes.createTest, { params: { schoolId }, body }),
  );
}

export function useRenameTest(schoolId: string, testId: string) {
  return useTestChange(schoolId, (name: string) =>
    api(routes.renameTest, { params: { schoolId, testId }, body: { name } }),
  );
}

export function useReplaceQuestion(schoolId: string, testId: string) {
  return useTestChange(schoolId, (questionId: string) =>
    api(routes.replaceTestQuestion, { params: { schoolId, testId, questionId } }),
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
