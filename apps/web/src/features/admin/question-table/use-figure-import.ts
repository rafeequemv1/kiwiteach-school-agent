import { type FigureSource, routes } from '@kiwiteach/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api';

/** Data for the figure import panel: the dry-run check, the copy job and the broken-figure log. */

const JOB = ['admin-figure-job'];
const ISSUES = 'admin-figure-issues';
const POLL_MS = 2000;

export function useFigureCheck() {
  return useMutation({ mutationFn: () => api(routes.figureCheck) });
}

export function useFigureJob() {
  const client = useQueryClient();
  const status = useQuery({
    queryKey: JOB,
    queryFn: ({ signal }) => api(routes.figureJob, { signal }),
    refetchInterval: (q) => (q.state.data?.job?.status === 'running' ? POLL_MS : false),
  });
  const done = () => client.invalidateQueries({ queryKey: [ISSUES] });
  const start = useMutation({
    mutationFn: (retryBroken: boolean) => api(routes.figureJobStart, { body: { retryBroken } }),
    onSuccess: (res) => client.setQueryData(JOB, res),
  });
  const stop = useMutation({
    mutationFn: () => api(routes.figureJobCancel),
    onSuccess: (res) => {
      client.setQueryData(JOB, res);
      void done();
    },
  });
  return { job: status.data?.job ?? null, start, stop };
}

export function useFigureIssues(source: FigureSource | undefined, page: number, tick: number) {
  return useQuery({
    queryKey: [ISSUES, source, page, tick],
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      api(routes.figureIssues, { query: { ...(source && { source }), page }, signal }),
  });
}
