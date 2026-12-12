import type { ResponseOf, routes } from '@kiwiteach/shared';
import { ArrowLeft } from 'lucide-react';
import { useId, useState } from 'react';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import {
  useDiscardPromptDraft,
  usePromptHistory,
  usePublishPrompt,
  useRevertPrompt,
  useSavePromptDraft,
} from './use-platform-settings';

type Section = ResponseOf<typeof routes.adminPrompts>['sections'][number];

export const sectionLabel = (key: Section['key']) => t(`platform.prompts.section.${key}`);

/** One prompt section: edit a draft, publish it, or go back to an older text. */
export function PromptEditor({
  section,
  maxChars,
  onBack,
}: {
  section: Section;
  maxChars: number;
  onBack: () => void;
}) {
  const live = section.published?.body ?? section.defaultBody;
  const [text, setText] = useState(section.draft?.body ?? live);
  const [showHistory, setShowHistory] = useState(false);
  const save = useSavePromptDraft(section.key);
  const discard = useDiscardPromptDraft(section.key);
  const publish = usePublishPrompt(section.key);
  const revert = useRevertPrompt(section.key);
  const history = usePromptHistory(section.key, showHistory);
  const failure = save.error ?? discard.error ?? publish.error ?? revert.error ?? history.error;
  const busy = save.isPending || discard.isPending || publish.isPending || revert.isPending;
  const id = useId();
  const unsaved = text.trim() !== (section.draft?.body ?? live).trim();
  const label = sectionLabel(section.key);

  return (
    <section className="grid min-w-0 gap-3 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 sm:p-5">
      <QuietButton className="justify-self-start" onClick={onBack}>
        <span className="inline-flex items-center gap-1">
          <ArrowLeft aria-hidden="true" className="size-4" />
          {t('platform.prompts.title')}
        </span>
      </QuietButton>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold">{label}</h2>
        <StatusBadges section={section} />
      </div>
      <label htmlFor={id} className="sr-only">
        {t('platform.prompts.text', { section: label })}
      </label>
      <textarea
        id={id}
        value={text}
        maxLength={maxChars}
        rows={12}
        spellCheck={false}
        onChange={(e) => setText(e.target.value)}
        className="min-h-48 w-full rounded-lg border border-kiwi-border-strong bg-kiwi-surface p-3 font-mono text-[12px] leading-relaxed"
      />
      <p className="text-kiwi-muted text-xs tabular-nums">
        {t('platform.prompts.chars', { n: text.length, max: maxChars })}
      </p>
      {section.fixedRules && (
        <div className="grid gap-1 rounded-lg border border-kiwi-border bg-kiwi-surface-muted p-3">
          <p className="font-medium text-kiwi-muted text-xs uppercase tracking-wide">
            {t('platform.prompts.fixed')}
          </p>
          <pre className="whitespace-pre-wrap font-mono text-[12px] text-kiwi-text-2">
            {section.fixedRules}
          </pre>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={busy || !text.trim() || !unsaved}
          onClick={() => save.mutate(text.trim())}
        >
          {t('platform.prompts.saveDraft')}
        </Button>
        <Button disabled={busy || unsaved || !section.draft} onClick={() => publish.mutate()}>
          {t('platform.prompts.publish')}
        </Button>
        {section.draft && (
          <QuietButton
            disabled={busy}
            onClick={() => {
              discard.mutate(undefined, { onSuccess: () => setText(live) });
            }}
          >
            {t('platform.prompts.discard')}
          </QuietButton>
        )}
        {section.published && (
          <QuietButton disabled={busy} onClick={() => revert.mutate(null)}>
            {t('platform.prompts.useBuiltIn')}
          </QuietButton>
        )}
        <QuietButton onClick={() => setShowHistory((v) => !v)} aria-expanded={showHistory}>
          {t('platform.prompts.history')}
        </QuietButton>
      </div>
      {failure && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(failure)}
        </p>
      )}
      {showHistory && history.data && (
        <ul className="grid gap-2">
          {history.data.versions.length === 0 && (
            <li className="text-kiwi-muted text-sm">{t('platform.prompts.noHistory')}</li>
          )}
          {history.data.versions.map((v) => (
            <li key={v.version} className="grid gap-1 rounded-lg border border-kiwi-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-kiwi-muted text-xs">
                  {t('platform.prompts.versionRow', {
                    version: v.version,
                    status: t(`platform.prompts.status.${v.status}`),
                    author: v.author ?? '—',
                  })}
                </span>
                {v.status === 'archived' && (
                  <QuietButton disabled={busy} onClick={() => revert.mutate(v.version)}>
                    {t('platform.prompts.republish', { version: v.version })}
                  </QuietButton>
                )}
              </div>
              <pre className="max-h-32 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] text-kiwi-text-2">
                {v.body}
              </pre>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function StatusBadges({ section }: { section: Section }) {
  const badge = 'rounded-md px-2 py-0.5 font-medium text-[11px]';
  return (
    <span className="flex flex-wrap gap-1">
      {section.published ? (
        <span className={`${badge} bg-brand-500 text-white`}>
          {t('platform.prompts.published', { version: section.published.version })}
        </span>
      ) : (
        <span className={`${badge} bg-kiwi-surface-muted text-kiwi-muted`}>
          {t('platform.prompts.builtIn')}
        </span>
      )}
      {section.draft && (
        <span className={`${badge} border border-amber-500/40 bg-amber-500/10`}>
          {t('platform.prompts.draft', { version: section.draft.version })}
        </span>
      )}
    </span>
  );
}
