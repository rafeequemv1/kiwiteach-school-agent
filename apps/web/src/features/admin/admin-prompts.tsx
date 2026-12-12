import { ANSWER_FORMATS, type PromptKey } from '@kiwiteach/shared';
import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { Card } from '../settings/card';
import { PromptEditor, StatusBadges, sectionLabel } from './prompt-editor';
import { usePromptPreview, usePrompts } from './use-platform-settings';

/**
 * Admin → Prompts: the old Prompts hub (a card per prompt, with a preview of
 * its text), now editable: overrides for each section of the AI chat prompt
 * and each skill's instructions, drafted, previewed and published.
 */
export function AdminPrompts() {
  const prompts = usePrompts();
  const [open, setOpen] = useState<PromptKey | null>(null);
  if (prompts.isPending) return <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>;
  if (prompts.isError) {
    return (
      <p role="alert" className="text-kiwi-danger text-sm">
        {failureText(prompts.error)}
      </p>
    );
  }
  const { sections, tag, maxChars } = prompts.data;
  const editing = sections.find((s) => s.key === open);
  if (editing) {
    return (
      <PromptEditor
        key={editing.key}
        section={editing}
        maxChars={maxChars}
        onBack={() => setOpen(null)}
      />
    );
  }
  return (
    <div className="grid min-w-0 gap-4">
      <Card title={t('platform.prompts.title')}>
        <p className="text-kiwi-muted text-sm">{t('platform.prompts.hint')}</p>
        <p className="text-kiwi-muted text-xs">{t('platform.prompts.tag', { tag })}</p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {sections.map((s) => (
            <li key={s.key}>
              <button
                type="button"
                onClick={() => setOpen(s.key)}
                className="grid h-full w-full content-start gap-2 rounded-xl border border-kiwi-border bg-kiwi-surface p-3 text-left transition-colors hover:border-kiwi-border-strong hover:bg-kiwi-hover"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="font-medium text-sm">{sectionLabel(s.key)}</span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-kiwi-muted" />
                </span>
                <StatusBadges section={s} />
                <span className="line-clamp-3 font-mono text-[11px] text-kiwi-muted">
                  {s.draft?.body ?? s.published?.body ?? s.defaultBody}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
      <PromptPreview />
    </div>
  );
}

/** The whole system prompt as the model would get it, with sample context. */
function PromptPreview() {
  const [shown, setShown] = useState(false);
  const [format, setFormat] = useState<(typeof ANSWER_FORMATS)[number]>('answer');
  const [agent, setAgent] = useState(false);
  const [drafts, setDrafts] = useState(true);
  const preview = usePromptPreview(
    { format, agent: agent ? '1' : '0', drafts: drafts ? '1' : '0' },
    shown,
  );
  return (
    <Card title={t('platform.prompts.preview')}>
      {!shown ? (
        <QuietButton
          className="justify-self-start border border-kiwi-border"
          onClick={() => setShown(true)}
        >
          {t('platform.prompts.preview')}
        </QuietButton>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <label className="flex items-center gap-2">
              {t('platform.prompts.previewFormat')}
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as typeof format)}
                className="h-9 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-2"
              >
                {ANSWER_FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f === 'answer'
                      ? t('platform.prompts.format.answer')
                      : sectionLabel(f as PromptKey)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={agent} onChange={(e) => setAgent(e.target.checked)} />
              {t('platform.prompts.previewTools')}
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={drafts}
                onChange={(e) => setDrafts(e.target.checked)}
              />
              {t('platform.prompts.previewDrafts')}
            </label>
            <QuietButton onClick={() => setShown(false)}>{t('platform.prompts.close')}</QuietButton>
          </div>
          {preview.error && (
            <p role="alert" className="text-kiwi-danger text-sm">
              {failureText(preview.error)}
            </p>
          )}
          {preview.data && (
            <>
              <p className="text-kiwi-muted text-xs">
                {t('platform.prompts.tag', { tag: preview.data.tag })} ·{' '}
                {t('platform.prompts.chars', {
                  n: preview.data.prompt.length,
                  max: '—',
                })}
              </p>
              <pre
                data-testid="prompt-preview"
                className="max-h-[28rem] overflow-auto whitespace-pre-wrap rounded-lg border border-kiwi-border bg-kiwi-surface-muted p-3 font-mono text-[12px] leading-relaxed"
              >
                {preview.data.prompt}
              </pre>
            </>
          )}
        </>
      )}
    </Card>
  );
}
