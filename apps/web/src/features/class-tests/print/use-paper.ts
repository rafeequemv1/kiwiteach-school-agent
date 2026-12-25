import { type PaperBranding, type PaperLayout, type ResponseOf, routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api';

/** The printable paper of a test, its layout and sets, and the school's paper settings. */

export type PaperData = ResponseOf<typeof routes.testPaper>;
const paperKey = (schoolId: string, testId: string) => ['test-paper', schoolId, testId];

export function useTestPaper(schoolId: string, testId: string) {
  return useQuery({
    queryKey: paperKey(schoolId, testId),
    queryFn: ({ signal }) => api(routes.testPaper, { params: { schoolId, testId }, signal }),
  });
}

/** Saves the layout without refetching: the page already shows what was saved. */
export function useSavePaperLayout(schoolId: string, testId: string) {
  const client = useQueryClient();
  return useMutation({
    // Quick changes are saved one after another, so the last one stays.
    scope: { id: `paper-layout-${testId}` },
    mutationFn: (layout: PaperLayout) =>
      api(routes.setPaperLayout, { params: { schoolId, testId }, body: { layout } }),
    onSuccess: ({ layout }) =>
      client.setQueryData<PaperData>(paperKey(schoolId, testId), (old) =>
        old ? { ...old, layout, layoutSaved: true } : old,
      ),
  });
}

export function useMakeVariants(schoolId: string, testId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { sets: number; shuffleOptions: boolean }) =>
      api(routes.makePaperVariants, { params: { schoolId, testId }, body }),
    onSuccess: ({ variants }) =>
      client.setQueryData<PaperData>(paperKey(schoolId, testId), (old) =>
        old ? { ...old, variants } : old,
      ),
  });
}

export function useClearVariants(schoolId: string, testId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api(routes.clearPaperVariants, { params: { schoolId, testId } }),
    onSuccess: () =>
      client.setQueryData<PaperData>(paperKey(schoolId, testId), (old) =>
        old ? { ...old, variants: [] } : old,
      ),
  });
}

export function usePaperSettings(schoolId: string) {
  return useQuery({
    queryKey: ['paper-settings', schoolId],
    queryFn: ({ signal }) => api(routes.paperSettings, { params: { schoolId }, signal }),
  });
}

export function useSetPaperSettings(schoolId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { branding?: PaperBranding; defaults?: PaperLayout }) =>
      api(routes.setPaperSettings, { params: { schoolId }, body }),
    onSuccess: (data) => {
      client.setQueryData(['paper-settings', schoolId], data);
      void client.invalidateQueries({ queryKey: ['test-paper', schoolId] });
    },
  });
}
