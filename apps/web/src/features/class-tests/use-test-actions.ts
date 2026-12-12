import { routes, type UpdateTestBody } from '@kiwiteach/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../lib/api';

type Update = { schoolId: string; testId: string } & z.input<typeof UpdateTestBody>;

/** Explorer actions on tests of any of the person's schools. */
export function useTestActions() {
  const client = useQueryClient();
  const refresh = (schoolId: string) =>
    client.invalidateQueries({ queryKey: ['class-tests', schoolId] });
  const update = useMutation({
    mutationFn: ({ schoolId, testId, ...body }: Update) =>
      api(routes.renameTest, { params: { schoolId, testId }, body }),
    onSuccess: (data, v) => {
      client.setQueryData(['class-test', v.schoolId, v.testId], data);
      return refresh(v.schoolId);
    },
  });
  const duplicate = useMutation({
    mutationFn: (v: { schoolId: string; testId: string }) =>
      api(routes.duplicateTest, { params: v }),
    onSuccess: (_, v) => refresh(v.schoolId),
  });
  const move = useMutation({
    mutationFn: (v: { schoolId: string; testIds: string[]; folderId: string | null }) =>
      api(routes.moveTests, {
        params: { schoolId: v.schoolId },
        body: { testIds: v.testIds, folderId: v.folderId },
      }),
    onSuccess: (_, v) => refresh(v.schoolId),
  });
  return { update, duplicate, move };
}
