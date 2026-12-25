import { type AccessToken, ApiCallError, type ResponseOf, type routes } from '@kiwiteach/shared';
import { Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { errorMessage, t } from '../../i18n';
import { Card, SectionHead } from './box';
import { ClientConfigs, CopyButton, endpointUrl } from './connect-config';
import { useAccessTokens, useCreateAccessToken, useRevokeAccessToken } from './use-access-tokens';

/**
 * Settings, Connect Claude / Cursor (the old McpConnectPanel): KiwiTeach as
 * an MCP server for schools on a paid plan (decision 0033). The easy way is
 * to add its address in Claude or ChatGPT and sign in; apps that cannot sign
 * in use a personal access token for one school (shown once).
 * The other direction, the AI chat using outside servers, is MCP servers.
 */

const failure = (err: unknown) =>
  err instanceof ApiCallError ? (errorMessage(err.code) ?? err.message) : t('error.generic');

const INPUT =
  'rounded-lg border border-kiwi-border bg-kiwi-surface px-2.5 py-1.5 text-[13px] text-kiwi-text focus:border-kiwi-border-strong focus:outline-none';
const DAYS = ['30', '90', '365', 'never'] as const;

export function ConnectPanel({ me }: { me: ResponseOf<typeof routes.me> }) {
  const schools = me.schools.filter((s) => s.role !== 'student');
  const [picked, setPicked] = useState(schools[0]?.id ?? null);
  const schoolId = schools.find((s) => s.id === picked)?.id ?? schools[0]?.id ?? null;
  return (
    <div className="grid gap-4">
      <SectionHead
        title={t('wsSettings.nav.connect')}
        subtitle={t('mcpConnect.subtitle')}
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
      <p className="rounded-lg border border-kiwi-border bg-kiwi-surface-muted px-3 py-2 text-[12px] text-kiwi-text-2">
        {t('mcpConnect.readOnly')}
      </p>
      {schoolId ? (
        <Tokens key={schoolId} schoolId={schoolId} />
      ) : (
        <p className="text-[12px] text-kiwi-muted">{t('mcp.noSchool')}</p>
      )}
    </div>
  );
}

function Tokens({ schoolId }: { schoolId: string }) {
  const list = useAccessTokens(schoolId);
  const create = useCreateAccessToken(schoolId);
  const [name, setName] = useState('Claude Desktop');
  const [days, setDays] = useState<(typeof DAYS)[number]>('90');
  const [secret, setSecret] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const d = days === 'never' ? null : (Number(days) as 30 | 90 | 365);
    create.mutate({ name: name.trim(), days: d }, { onSuccess: (r) => setSecret(r.secret) });
  }

  if (list.data && !list.data.paid) {
    return (
      <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[13px] text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
        {t('mcpConnect.paidOnly')}
      </p>
    );
  }

  return (
    <>
      <Card title={t('mcpConnect.easy')}>
        <ol className="grid list-decimal gap-1.5 pl-5 text-[13px] text-kiwi-text-2">
          <li>{t('mcpConnect.easy1')}</li>
          <li>
            {t('mcpConnect.easy2')}{' '}
            <code className="break-all rounded bg-kiwi-surface-muted px-1.5 py-0.5 text-[12px]">
              {endpointUrl()}
            </code>{' '}
            <CopyButton text={endpointUrl()} label={t('mcpConnect.copyUrl')} />
          </li>
          <li>{t('mcpConnect.easy3')}</li>
        </ol>
      </Card>

      <Card title={t('mcpConnect.create')}>
        <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
          <label className="grid gap-1 text-[12px] text-kiwi-text-2">
            {t('mcpConnect.name')}
            <input
              className={INPUT}
              value={name}
              maxLength={60}
              required
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="grid gap-1 text-[12px] text-kiwi-text-2">
            {t('mcpConnect.expires')}
            <select
              className={INPUT}
              value={days}
              onChange={(e) => setDays(e.target.value as (typeof DAYS)[number])}
            >
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d === 'never' ? t('mcpConnect.never') : t('mcpConnect.days', { n: d })}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={create.isPending || !name.trim()}
            className="rounded-lg bg-zinc-900 px-3 py-1.5 font-semibold text-[12px] text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900"
          >
            {create.isPending ? t('mcpConnect.creating') : t('mcpConnect.createButton')}
          </button>
        </form>
        {create.error && (
          <p role="alert" className="text-[12px] text-kiwi-danger">
            {failure(create.error)}
          </p>
        )}
        {secret && (
          <div className="grid gap-1.5 rounded-lg border border-amber-300 bg-amber-50 p-3 dark:border-amber-700 dark:bg-amber-950">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[12px] text-amber-900 dark:text-amber-200">
                {t('mcpConnect.showOnce')}
              </span>
              <CopyButton text={secret} label={t('mcpConnect.copyToken')} />
            </div>
            <code className="break-all text-[11px] text-amber-950 dark:text-amber-100">
              {secret}
            </code>
          </div>
        )}
      </Card>

      <Card title={t('mcpConnect.setup')}>
        <ClientConfigs token={secret ?? undefined} />
      </Card>

      <Card title={t('mcpConnect.tokens')}>
        {list.isPending ? (
          <p className="text-[12px] text-kiwi-muted">{t('common.loading')}</p>
        ) : list.error ? (
          <p role="alert" className="text-[12px] text-kiwi-danger">
            {failure(list.error)}
          </p>
        ) : list.data.tokens.length === 0 ? (
          <p className="text-[12px] text-kiwi-muted">{t('mcpConnect.none')}</p>
        ) : (
          <ul className="divide-y divide-kiwi-border">
            {list.data.tokens.map((token) => (
              <TokenRow key={token.id} schoolId={schoolId} token={token} />
            ))}
          </ul>
        )}
        {list.data && (
          <p className="text-[11px] text-kiwi-muted">
            {t('mcpConnect.tools', { list: list.data.tools.join(', ') || '-' })}
          </p>
        )}
      </Card>
    </>
  );
}

const when = (seconds: number) => new Date(seconds * 1000).toLocaleString();

function TokenRow({ schoolId, token }: { schoolId: string; token: AccessToken }) {
  const revoke = useRevokeAccessToken(schoolId);
  const expired = token.expiresAt !== null && token.expiresAt * 1000 < Date.now();
  const state = token.revokedAt
    ? t('mcpConnect.revoked')
    : expired
      ? t('mcpConnect.expired')
      : null;
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-[12px]">
      <div className="min-w-0">
        <p className="font-medium text-kiwi-text">
          {token.name} <code className="text-[11px] text-kiwi-muted">{token.prefix}…</code>
          {state && <span className="ml-2 text-kiwi-danger">{state}</span>}
        </p>
        <p className="text-[11px] text-kiwi-muted">
          {t('mcpConnect.createdAt', { when: when(token.createdAt) })} ·{' '}
          {token.lastUsedAt
            ? t('mcpConnect.lastUsed', { when: when(token.lastUsedAt) })
            : t('mcpConnect.neverUsed')}
          {token.expiresAt !== null &&
            ` · ${t('mcpConnect.expiresAt', { when: when(token.expiresAt) })}`}
        </p>
      </div>
      {!token.revokedAt && (
        <button
          type="button"
          disabled={revoke.isPending}
          onClick={() => revoke.mutate(token.id)}
          className="inline-flex items-center gap-1 rounded-md border border-kiwi-border px-2 py-1 font-medium text-[11px] text-kiwi-danger hover:bg-kiwi-hover disabled:opacity-50"
        >
          <Trash2 aria-hidden="true" className="size-3.5" />
          {t('mcpConnect.revoke')}
        </button>
      )}
    </li>
  );
}
