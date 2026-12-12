import { KB_PROMPT_SECTIONS, type KbPromptSection, type KbPromptSet } from '@kiwiteach/shared';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../workspace';
import { failureText } from '../review/errors';
import { AREA, BOX, ERROR, MUTED } from './ui';
import { usePromptSetActions, usePromptSetHistory } from './use-knowledge';

/** Edits a prompt set's sections as a draft, publishes it, and goes back to older versions. */
export function PromptSetEditor({
  set,
  defaults,
  maxChars,
  onBack,
}: {
  set: KbPromptSet;
  defaults: Record<string, string>;
  maxChars: number;
  onBack: () => void;
}) {
  const actions = usePromptSetActions();
  const history = usePromptSetHistory(set.id);
  const start = set.draft?.prompts ?? set.published?.prompts ?? {};
  const [prompts, setPrompts] = useState<Partial<Record<KbPromptSection, string>>>(start);
  const [name, setName] = useState(set.name);
  const tooLong = KB_PROMPT_SECTIONS.some((k) => (prompts[k]?.length ?? 0) > maxChars);
  const error = failureText(
    actions.save.error ??
      actions.publish.error ??
      actions.discard.error ??
      actions.revert.error ??
      actions.rename.error,
  );
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={LIGHT_BUTTON} onClick={onBack}>
          <ArrowLeft aria-hidden="true" className="size-4" />
          {t('kb.back')}
        </button>
        <input
          aria-label={t('prompts.name')}
          className={`${BOX} w-64 max-w-full`}
          value={name}
          maxLength={100}
          onChange={(e) => setName(e.target.value)}
        />
        <button
          type="button"
          className={LIGHT_BUTTON}
          disabled={!name.trim() || name === set.name || actions.rename.isPending}
          onClick={() => actions.rename.mutate({ setId: set.id, name: name.trim() })}
        >
          {t('prompts.rename')}
        </button>
      </div>
      <p className={MUTED}>
        {set.published
          ? t('prompts.publishedVersion', { version: set.published.version })
          : t('prompts.unpublished')}
        {set.draft && ` · ${t('prompts.draftVersion', { version: set.draft.version })}`}
        {' · '}
        {t('prompts.emptyUsesDefault')}
      </p>
      {KB_PROMPT_SECTIONS.map((key) => (
        <label key={key} className="grid gap-1">
          <span className="font-medium text-sm">{t(`prompts.section.${key}`)}</span>
          <textarea
            className={AREA}
            value={prompts[key] ?? ''}
            placeholder={defaults[key]}
            maxLength={maxChars + 100}
            onChange={(e) => setPrompts((old) => ({ ...old, [key]: e.target.value }))}
          />
          {(prompts[key]?.length ?? 0) > maxChars && (
            <span className={ERROR}>{t('prompts.tooLong', { max: maxChars })}</span>
          )}
        </label>
      ))}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={LIGHT_BUTTON}
          disabled={tooLong || actions.save.isPending}
          onClick={() => actions.save.mutate({ setId: set.id, prompts })}
        >
          {t('prompts.saveDraft')}
        </button>
        <button
          type="button"
          className={DARK_BUTTON}
          disabled={!set.draft || actions.publish.isPending}
          onClick={() => actions.publish.mutate(set.id)}
        >
          {t('prompts.publish')}
        </button>
        {set.draft && (
          <button
            type="button"
            className={LIGHT_BUTTON}
            disabled={actions.discard.isPending}
            onClick={() => {
              actions.discard.mutate(set.id);
              setPrompts(set.published?.prompts ?? {});
            }}
          >
            {t('prompts.discardDraft')}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
      <section className="grid gap-1.5">
        <h3 className="font-medium text-sm">{t('prompts.history')}</h3>
        <ul className="grid gap-1 text-sm">
          {history.data?.versions.map((v) => (
            <li key={v.version} className="flex flex-wrap items-center gap-2">
              <span>
                {t('prompts.version', { version: v.version })} · {t(`prompts.status.${v.status}`)}
              </span>
              {v.status === 'archived' && (
                <button
                  type="button"
                  className="text-xs underline"
                  disabled={actions.revert.isPending}
                  onClick={() => actions.revert.mutate({ setId: set.id, version: v.version })}
                >
                  {t('prompts.revert')}
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
