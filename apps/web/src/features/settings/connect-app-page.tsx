import { ApiCallError, type McpConnectRequest, routes } from '@kiwiteach/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { errorMessage, t } from '../../i18n';
import { api } from '../../lib/api';
import { CenteredMessage } from '../../ui';

/**
 * "Claude wants to connect to KiwiTeach" (decision 0033): an app sent the
 * teacher here to sign in. They pick a school on a paid plan and press Allow,
 * and the browser goes back to the app.
 */

const failure = (err: unknown) =>
  err instanceof ApiCallError ? (errorMessage(err.code) ?? err.message) : t('error.generic');

/** The app's request ran out, or it sent something KiwiTeach cannot accept. */
const startAgain = (err: unknown) => err instanceof ApiCallError && err.status === 410;

export function ConnectAppPage() {
  const problem = new URLSearchParams(window.location.search).has('problem');
  const request = useQuery({
    queryKey: ['mcp-connect'],
    queryFn: ({ signal }) => api(routes.mcpConnectRequest, { signal }),
    enabled: !problem,
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
  if (problem || startAgain(request.error)) {
    return (
      <CenteredMessage>
        <span role="alert">{t('connectApp.again')}</span>
      </CenteredMessage>
    );
  }
  if (request.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (request.isError) {
    return (
      <CenteredMessage>
        <span role="alert">{failure(request.error)}</span>
      </CenteredMessage>
    );
  }
  return <Ask request={request.data} />;
}

function Ask({ request }: { request: McpConnectRequest }) {
  const paid = request.schools.filter((s) => s.paid);
  const [schoolId, setSchoolId] = useState(paid[0]?.id ?? '');
  const answer = useMutation({
    mutationFn: (allow: boolean) =>
      api(routes.answerMcpConnect, {
        body: allow
          ? { allow: true, nonce: request.nonce, schoolId }
          : { allow: false, nonce: request.nonce },
      }),
    onSuccess: (r) => window.location.assign(r.redirect),
  });
  const busy = answer.isPending || answer.isSuccess;
  return (
    <main className="flex min-h-dvh items-center justify-center bg-kiwi-surface-muted p-4">
      <div className="grid w-full max-w-md gap-4 rounded-2xl border border-kiwi-border bg-kiwi-surface p-6 shadow-sm">
        <h1 className="break-words font-semibold text-kiwi-text text-lg">
          {t('connectApp.title', { app: request.appName })}
        </h1>
        <p className="break-words text-[13px] text-kiwi-text-2">
          {request.sendsTo
            ? t('connectApp.sendsTo', { site: request.sendsTo })
            : t('connectApp.sendsHere')}
        </p>
        {paid.length === 0 ? (
          <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[13px] text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
            {request.schools.length === 0 ? t('mcp.noSchool') : t('mcpConnect.paidOnly')}
          </p>
        ) : (
          <>
            <label className="grid gap-1 font-medium text-[12px] text-kiwi-text-2">
              {t('mcp.school')}
              <select
                value={schoolId}
                onChange={(e) => setSchoolId(e.target.value)}
                className="h-10 rounded-lg border border-kiwi-border bg-kiwi-surface px-3 text-[13px] text-kiwi-text"
              >
                {request.schools.map((s) => (
                  <option key={s.id} value={s.id} disabled={!s.paid}>
                    {s.paid ? s.name : t('connectApp.notPaid', { school: s.name })}
                  </option>
                ))}
              </select>
            </label>
            <ul className="grid list-disc gap-1 pl-5 text-[13px] text-kiwi-text-2">
              <li>{t('connectApp.canRead')}</li>
              <li>{t('connectApp.canMake')}</li>
              <li>{t('connectApp.cannot')}</li>
            </ul>
            <p className="text-[12px] text-kiwi-muted">{t('connectApp.stop')}</p>
          </>
        )}
        {answer.error && (
          <p role="alert" className="text-[13px] text-kiwi-danger">
            {startAgain(answer.error) ? t('connectApp.again') : failure(answer.error)}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => answer.mutate(false)}
            className="h-10 rounded-lg border border-kiwi-border px-4 font-medium text-[13px] text-kiwi-text hover:bg-kiwi-hover disabled:opacity-50"
          >
            {t('connectApp.deny')}
          </button>
          {paid.length > 0 && (
            <button
              type="button"
              disabled={busy || !schoolId}
              onClick={() => answer.mutate(true)}
              className="h-10 rounded-lg bg-zinc-900 px-4 font-semibold text-[13px] text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900"
            >
              {t('connectApp.allow')}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
