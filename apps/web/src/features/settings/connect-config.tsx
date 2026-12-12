import { MCP_ENDPOINT_PATH } from '@kiwiteach/shared';
import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';

/**
 * Copy-paste setup for MCP clients: the endpoint address, and config for
 * Claude Desktop (through the mcp-remote bridge, which sends the token as a
 * header), Cursor and Claude Code. `token` is the new token while it is
 * shown, otherwise a placeholder.
 */

export const endpointUrl = () => `${window.location.origin}${MCP_ENDPOINT_PATH}`;

const PLACEHOLDER = 'kt_pat_YOUR_TOKEN';

export function configs(url: string, token = PLACEHOLDER) {
  const claudeDesktop = {
    mcpServers: {
      kiwiteach: {
        command: 'npx',
        args: ['-y', 'mcp-remote', url, '--header', `Authorization:\${KIWITEACH_AUTH}`],
        env: { KIWITEACH_AUTH: `Bearer ${token}` },
      },
    },
  };
  const cursor = {
    mcpServers: { kiwiteach: { url, headers: { Authorization: `Bearer ${token}` } } },
  };
  return [
    {
      id: 'claude',
      label: t('mcpConnect.clientClaude'),
      file: 'claude_desktop_config.json',
      text: JSON.stringify(claudeDesktop, null, 2),
    },
    {
      id: 'cursor',
      label: t('mcpConnect.clientCursor'),
      file: '~/.cursor/mcp.json',
      text: JSON.stringify(cursor, null, 2),
    },
    {
      id: 'code',
      label: t('mcpConnect.clientCode'),
      file: t('mcpConnect.terminal'),
      text: `claude mcp add --transport http kiwiteach ${url} --header "Authorization: Bearer ${token}"`,
    },
  ] as const;
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }
  return (
    <button
      type="button"
      onClick={() => void copy()}
      className="inline-flex items-center gap-1 rounded-md border border-kiwi-border bg-kiwi-surface px-2 py-1 font-medium text-[11px] text-kiwi-text-2 hover:bg-kiwi-hover"
      aria-label={label}
    >
      {copied ? (
        <Check aria-hidden="true" className="size-3.5" />
      ) : (
        <Copy aria-hidden="true" className="size-3.5" />
      )}
      {copied ? t('mcpConnect.copied') : t('mcpConnect.copy')}
    </button>
  );
}

export function ClientConfigs({ token }: { token?: string }) {
  const url = endpointUrl();
  const all = configs(url, token);
  const [picked, setPicked] = useState<(typeof all)[number]['id']>('claude');
  const current = all.find((c) => c.id === picked) ?? all[0];
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] text-kiwi-muted">{t('mcpConnect.url')}</span>
        <code className="min-w-0 break-all rounded bg-kiwi-surface-muted px-1.5 py-0.5 text-[12px]">
          {url}
        </code>
        <CopyButton text={url} label={t('mcpConnect.copyUrl')} />
      </div>
      <div className="flex flex-wrap gap-1" role="tablist" aria-label={t('mcpConnect.clients')}>
        {all.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={c.id === current.id}
            onClick={() => setPicked(c.id)}
            className={`rounded-md px-2.5 py-1 font-medium text-[12px] ${
              c.id === current.id
                ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                : 'border border-kiwi-border text-kiwi-text-2 hover:bg-kiwi-hover'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="grid gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-kiwi-muted">{current.file}</span>
          <CopyButton text={current.text} label={t('mcpConnect.copyConfig')} />
        </div>
        <pre className="max-h-64 overflow-auto rounded-lg border border-kiwi-border bg-kiwi-surface-muted p-3 text-[11px] leading-relaxed">
          {current.text}
        </pre>
        {!token && <p className="text-[11px] text-kiwi-muted">{t('mcpConnect.placeholderHint')}</p>}
      </div>
    </div>
  );
}
