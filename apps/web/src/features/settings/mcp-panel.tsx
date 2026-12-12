import { ApiCallError, type McpServer, type ResponseOf, type routes } from '@kiwiteach/shared';
import { RefreshCw, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { errorMessage, t } from '../../i18n';
import { Card, SectionHead } from './box';
import {
  useAddMcpServer,
  useDeleteMcpServer,
  useMcpServers,
  useRefreshMcpServer,
  useUpdateMcpServer,
} from './use-mcp';

/**
 * Settings, MCP connect: remote MCP servers the AI chat may use. A server is
 * added by its https address and an optional token (kept encrypted on the
 * server, never shown again); its tools start switched off. The assistant
 * may call a switched-on tool only after the teacher approves each call.
 */

const failure = (err: unknown) =>
  err instanceof ApiCallError ? (errorMessage(err.code) ?? err.message) : t('error.generic');

const INPUT =
  'w-full rounded-lg border border-kiwi-border bg-kiwi-surface px-2.5 py-1.5 text-[13px] text-kiwi-text focus:border-kiwi-border-strong focus:outline-none';
const BUTTON =
  'inline-flex items-center gap-1.5 rounded-lg border border-kiwi-border bg-kiwi-surface px-2.5 py-1.5 font-medium text-[12px] text-kiwi-text-2 hover:bg-kiwi-hover disabled:opacity-50';

/** Servers belong to the teacher in one school; staff of several schools pick one. */
export function McpPanel({ me }: { me: ResponseOf<typeof routes.me> }) {
  const schools = me.schools.filter((s) => s.role !== 'student');
  const [picked, setPicked] = useState(schools[0]?.id ?? null);
  const schoolId = schools.find((s) => s.id === picked)?.id ?? schools[0]?.id ?? null;
  return (
    <div className="grid gap-4">
      <SectionHead
        title={t('wsSettings.nav.mcp')}
        subtitle={t('mcp.subtitle')}
        actions={
          schools.length > 1 ? (
            <select
              value={schoolId ?? ''}
              onChange={(e) => setPicked(e.target.value)}
              aria-label={t('mcp.school')}
              className="rounded-lg border border-kiwi-border bg-kiwi-surface px-2 py-1 text-[12px]"
            >
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          ) : undefined
        }
      />
      {schoolId ? (
        <McpServers key={schoolId} schoolId={schoolId} />
      ) : (
        <p className="text-[12px] text-kiwi-muted">{t('mcp.noSchool')}</p>
      )}
    </div>
  );
}

function McpServers({ schoolId }: { schoolId: string }) {
  const list = useMcpServers(schoolId);
  return (
    <>
      <AddServer schoolId={schoolId} />
      {list.isPending ? (
        <p className="text-[12px] text-kiwi-muted">{t('common.loading')}</p>
      ) : list.isError ? (
        <p role="alert" className="text-[12px] text-kiwi-danger">
          {failure(list.error)}
        </p>
      ) : list.data.servers.length === 0 ? (
        <p className="text-[12px] text-kiwi-muted">{t('mcp.none')}</p>
      ) : (
        list.data.servers.map((s) => <Server key={s.id} schoolId={schoolId} server={s} />)
      )}
    </>
  );
}

function AddServer({ schoolId }: { schoolId: string }) {
  const add = useAddMcpServer(schoolId);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [token, setToken] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    add.mutate(
      { name: name.trim(), url: url.trim(), ...(token.trim() && { token: token.trim() }) },
      {
        onSuccess: () => {
          setName('');
          setUrl('');
          setToken('');
        },
      },
    );
  }
  return (
    <Card title={t('mcp.add')}>
      <form onSubmit={submit} className="grid gap-2">
        <label className="grid gap-1 text-[12px] text-kiwi-text-2">
          {t('mcp.name')}
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={60}
            className={INPUT}
          />
        </label>
        <label className="grid gap-1 text-[12px] text-kiwi-text-2">
          {t('mcp.url')}
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
            type="url"
            pattern="https://.*"
            placeholder="https://"
            maxLength={500}
            className={INPUT}
          />
        </label>
        <label className="grid gap-1 text-[12px] text-kiwi-text-2">
          {t('mcp.token')}
          <input
            value={token}
            onChange={(e) => setToken(e.target.value)}
            type="password"
            autoComplete="off"
            maxLength={2000}
            className={INPUT}
          />
          <span className="text-[11px] text-kiwi-muted">{t('mcp.tokenHint')}</span>
        </label>
        {add.isError && (
          <p role="alert" className="text-[12px] text-kiwi-danger">
            {failure(add.error)}
          </p>
        )}
        <button
          type="submit"
          disabled={add.isPending}
          className="w-fit rounded-lg bg-zinc-900 px-3 py-1.5 font-semibold text-[12px] text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900"
        >
          {add.isPending ? t('mcp.connecting') : t('mcp.connect')}
        </button>
      </form>
    </Card>
  );
}

function Server({ schoolId, server }: { schoolId: string; server: McpServer }) {
  const update = useUpdateMcpServer(schoolId);
  const refresh = useRefreshMcpServer(schoolId);
  const remove = useDeleteMcpServer(schoolId);
  const error = update.error ?? refresh.error ?? remove.error;
  return (
    <Card title={server.name}>
      <p className="break-all text-[12px] text-kiwi-muted">
        {server.url}
        {server.hasToken && ` · ${t('mcp.hasToken')}`}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-1.5 text-[12px] text-kiwi-text">
          <input
            type="checkbox"
            checked={server.enabled}
            onChange={(e) =>
              update.mutate({ serverId: server.id, body: { enabled: e.target.checked } })
            }
          />
          {t('mcp.enabled')}
        </label>
        <button
          type="button"
          onClick={() => refresh.mutate(server.id)}
          disabled={refresh.isPending}
          className={BUTTON}
        >
          <RefreshCw aria-hidden="true" className="size-3.5" />
          {t('mcp.refresh')}
        </button>
        {server.hasToken && (
          <button
            type="button"
            onClick={() => update.mutate({ serverId: server.id, body: { token: null } })}
            className={BUTTON}
          >
            {t('mcp.removeToken')}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            if (window.confirm(t('mcp.confirmDelete', { name: server.name }))) {
              remove.mutate(server.id);
            }
          }}
          className={`${BUTTON} text-kiwi-danger`}
        >
          <Trash2 aria-hidden="true" className="size-3.5" />
          {t('mcp.delete')}
        </button>
      </div>
      {server.lastError && (
        <p className="text-[12px] text-amber-700 dark:text-amber-400">
          {t('mcp.lastError', { error: server.lastError })}
        </p>
      )}
      {error && (
        <p role="alert" className="text-[12px] text-kiwi-danger">
          {failure(error)}
        </p>
      )}
      <fieldset className="grid gap-1.5">
        <legend className="mb-1 font-medium text-[12px] text-kiwi-text-2">
          {t('mcp.tools', { count: server.tools.length })}
        </legend>
        {server.tools.length === 0 && (
          <p className="text-[12px] text-kiwi-muted">{t('mcp.noTools')}</p>
        )}
        {server.tools.map((tool) => (
          <label key={tool.name} className="flex items-start gap-2 text-[12px]">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={tool.enabled}
              disabled={update.isPending}
              onChange={(e) =>
                update.mutate({
                  serverId: server.id,
                  body: { tools: { [tool.name]: e.target.checked } },
                })
              }
            />
            <span className="grid min-w-0">
              <span className="font-mono text-kiwi-text">{tool.name}</span>
              {tool.description && (
                <span className="text-[11px] text-kiwi-muted">{tool.description}</span>
              )}
            </span>
          </label>
        ))}
      </fieldset>
    </Card>
  );
}
