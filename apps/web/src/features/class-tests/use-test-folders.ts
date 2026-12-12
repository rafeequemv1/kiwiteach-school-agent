import { routes } from '@kiwiteach/shared';
import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

/** Every listed school's class test folders. */
export function useAllTestFolders(schoolIds: string[]) {
  return useQueries({
    queries: schoolIds.map((schoolId) => ({
      queryKey: ['test-folders', schoolId],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api(routes.testFolders, { params: { schoolId }, signal }),
    })),
  });
}

/** Create, rename and delete folders of any of the person's schools. */
export function useFolderActions() {
  const client = useQueryClient();
  const refresh = (schoolId: string) => {
    void client.invalidateQueries({ queryKey: ['test-folders', schoolId] });
    void client.invalidateQueries({ queryKey: ['class-tests', schoolId] });
    // Online tests share these folders; a deleted one moves its tests to the top.
    void client.invalidateQueries({ queryKey: ['online-exams', schoolId] });
  };
  const create = useMutation({
    mutationFn: (v: { schoolId: string; name: string; parentId: string | null }) =>
      api(routes.createTestFolder, {
        params: { schoolId: v.schoolId },
        body: { name: v.name, parentId: v.parentId },
      }),
    onSuccess: (_, v) => refresh(v.schoolId),
  });
  const rename = useMutation({
    mutationFn: (v: { schoolId: string; folderId: string; name: string }) =>
      api(routes.renameTestFolder, {
        params: { schoolId: v.schoolId, folderId: v.folderId },
        body: { name: v.name },
      }),
    onSuccess: (_, v) => refresh(v.schoolId),
  });
  const remove = useMutation({
    mutationFn: (v: { schoolId: string; folderId: string }) =>
      api(routes.deleteTestFolder, { params: v }),
    onSuccess: (_, v) => refresh(v.schoolId),
  });
  return { create, rename, remove };
}
