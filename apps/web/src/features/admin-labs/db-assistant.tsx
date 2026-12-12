import type { DbAssistantStep, DbAssistantTool } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { type MessageKey, t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { ChatMarkdown } from '../ai-chat/chat-markdown';
import { failureText } from '../review/errors';
import { INPUT, Panel } from './lab-ui';
import { useAskDbAssistant, useDbAssistantInfo } from './use-labs';

/**
 * Admin → DB assistant: operators ask about platform data; the server
 * answers with a fixed set of read-only summaries (never free-form SQL),
 * metered against the platform's monthly AI limit. The conversation lives
 * only in this page.
 */

type Entry =
  | { role: 'user'; content: string }
  | { role: 'assistant'; content: string; steps: DbAssistantStep[]; costMicros: number };

const toolName = (tool: DbAssistantTool) => t(`dbAsk.tool.${tool}` as MessageKey);
const usd = (micros: number) => `$${(micros / 1_000_000).toFixed(4)}`;
const SHOWN_ROWS = 12;

export function DbAssistant() {
  const info = useDbAssistantInfo();
  const ask = useAskDbAssistant();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [question, setQuestion] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q || ask.isPending) return;
    const history = entries.slice(-12).map((x) => ({ role: x.role, content: x.content }));
    setEntries((list) => [...list, { role: 'user', content: q }]);
    setQuestion('');
    ask.mutate(
      { question: q, history },
      {
        onSuccess: (r) =>
          setEntries((list) => [
            ...list,
            { role: 'assistant', content: r.answer, steps: r.steps, costMicros: r.costMicros },
          ]),
      },
    );
  }

  return (
    <div className="grid min-w-0 gap-5">
      <Panel title={t('admin.tab.db-assistant')}>
        <p className="text-kiwi-muted text-sm">{t('dbAsk.intro')}</p>
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">{t('dbAsk.tools')}</summary>
          <ul className="mt-2 grid list-disc gap-1 pl-5 text-kiwi-muted">
            {info.data?.tools.map((tool) => (
              <li key={tool.name}>
                <span className="font-medium text-kiwi-text">{toolName(tool.name)}</span>:{' '}
                {tool.description}
              </li>
            ))}
          </ul>
        </details>
      </Panel>
      {entries.length > 0 && (
        <ol aria-live="polite" className="grid gap-3">
          {entries.map((entry, i) => (
            <li
              key={i}
              className={`grid min-w-0 gap-2 rounded-2xl border border-kiwi-border p-4 ${
                entry.role === 'user' ? 'bg-kiwi-surface-muted' : 'bg-kiwi-surface'
              }`}
            >
              <span className="font-medium text-kiwi-muted text-xs">
                {entry.role === 'user' ? t('dbAsk.you') : t('dbAsk.assistant')}
              </span>
              {entry.role === 'user' ? (
                <p className="whitespace-pre-wrap text-sm">{entry.content}</p>
              ) : (
                <>
                  <div className="min-w-0 text-sm">
                    <ChatMarkdown text={entry.content} />
                  </div>
                  {entry.steps.map((step, k) => (
                    <StepRows key={k} step={step} />
                  ))}
                  <span className="text-kiwi-muted text-xs">
                    {t('dbAsk.cost', { cost: usd(entry.costMicros) })}
                  </span>
                </>
              )}
            </li>
          ))}
        </ol>
      )}
      {ask.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(ask.error)}
        </p>
      )}
      <form onSubmit={submit} className="grid gap-2">
        <textarea
          aria-label={t('dbAsk.placeholder')}
          placeholder={t('dbAsk.placeholder')}
          rows={3}
          maxLength={1000}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          className={`${INPUT} text-sm`}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={!question.trim() || ask.isPending}>
            {ask.isPending ? t('dbAsk.asking') : t('dbAsk.ask')}
          </Button>
          {entries.length > 0 && (
            <QuietButton
              type="button"
              className="border border-kiwi-border"
              disabled={ask.isPending}
              onClick={() => {
                setEntries([]);
                ask.reset();
              }}
            >
              {t('dbAsk.clear')}
            </QuietButton>
          )}
        </div>
      </form>
    </div>
  );
}

function StepRows({ step }: { step: DbAssistantStep }) {
  const columns = [...new Set(step.rows.flatMap((r) => Object.keys(r)))];
  return (
    <details className="min-w-0 text-xs">
      <summary className="cursor-pointer text-kiwi-muted">
        {t('dbAsk.usedTool', { tool: toolName(step.tool) })}
      </summary>
      {step.rows.length === 0 ? (
        <p className="mt-1 text-kiwi-muted">{t('dbAsk.empty')}</p>
      ) : (
        <div className="mt-1 overflow-x-auto">
          <table className="min-w-full border-collapse">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c} className="border-kiwi-border border-b px-2 py-1 text-left">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {step.rows.slice(0, SHOWN_ROWS).map((row, i) => (
                <tr key={i}>
                  {columns.map((c) => (
                    <td key={c} className="border-kiwi-border border-b px-2 py-1">
                      {String(row[c] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
  );
}
