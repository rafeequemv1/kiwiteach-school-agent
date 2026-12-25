import { AI_MODEL_SLOTS, type ResponseOf, type routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { failureText } from '../review/errors';
import { dollars } from '../settings/use-settings';
import { Chip, PRIMARY, SECONDARY } from './admin-kit';
import { useAiModels, useSetAiModel } from './use-platform-settings';

type Models = ResponseOf<typeof routes.adminAiModels>;
type Slot = (typeof AI_MODEL_SLOTS)[number];

const SECTION = 'rounded-xl border border-kiwi-border bg-kiwi-surface p-4 shadow-sm';

/**
 * Admin → AI models, as the old page: a short note, the models on offer (the
 * old provider cards), the default model per feature, then Save and Reload.
 */
export function AdminAiModels() {
  const models = useAiModels();
  // Kept here: the form starts again from the saved values after a save.
  const [saved, setSaved] = useState(false);
  if (models.isPending) return <p className="text-[12px] text-kiwi-muted">{t('common.loading')}</p>;
  if (models.isError) {
    return (
      <p role="alert" className="text-kiwi-danger text-sm">
        {failureText(models.error)}
      </p>
    );
  }
  return (
    <ModelsForm
      key={models.dataUpdatedAt}
      data={models.data}
      reloading={models.isFetching}
      onReload={() => void models.refetch()}
      saved={saved}
      setSaved={setSaved}
    />
  );
}

function ModelsForm({
  data,
  reloading,
  onReload,
  saved,
  setSaved,
}: {
  data: Models;
  reloading: boolean;
  onReload: () => void;
  saved: boolean;
  setSaved: (v: boolean) => void;
}) {
  const chosenOf = (slot: Slot) => data.slots.find((s) => s.slot === slot)?.chosen ?? '';
  const [draft, setDraft] = useState(
    () => Object.fromEntries(AI_MODEL_SLOTS.map((s) => [s, chosenOf(s)])) as Record<Slot, string>,
  );
  const save = useSetAiModel();
  const changed = AI_MODEL_SLOTS.filter((s) => draft[s] !== chosenOf(s));
  const price = (id: string) => {
    const o = data.options.find((x) => x.id === id);
    return o
      ? t('platform.ai.price', { input: dollars(o.inputMicros), output: dollars(o.outputMicros) })
      : '';
  };
  const nameOf = (id: string) => data.options.find((o) => o.id === id)?.name ?? id;
  const inUse = new Set(
    AI_MODEL_SLOTS.map((s) => {
      const slot = data.slots.find((x) => x.slot === s);
      return slot?.effective ?? slot?.fallback ?? data.fallback;
    }),
  );

  async function saveAll() {
    setSaved(false);
    for (const slot of changed) {
      await save.mutateAsync({ slot, model: draft[slot] || null });
    }
    setSaved(true);
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-1">
      <p className="text-[13px] text-kiwi-text-2 leading-relaxed">{t('platform.ai.hint')}</p>
      <section className={SECTION}>
        <h2 className="font-semibold text-[13px] text-kiwi-text">{t('adminUi.ai.models')}</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {data.options.map((o) => (
            <div
              key={o.id}
              className={`flex min-w-0 flex-col gap-1 rounded-lg border px-3 py-2.5 ${inUse.has(o.id) ? 'border-zinc-800 bg-kiwi-surface-muted dark:border-zinc-300' : 'border-kiwi-border'}`}
            >
              <span className="break-words font-semibold text-[12px] text-kiwi-text">{o.name}</span>
              <span className="text-[11px] text-kiwi-muted">{price(o.id)}</span>
              <span className="flex flex-wrap gap-1">
                {inUse.has(o.id) && <Chip tone="emerald">{t('adminUi.ai.inUse')}</Chip>}
                {o.needsKey && <Chip>{t('platform.ai.needsKey')}</Chip>}
                {o.streams && <Chip>{t('adminUi.ai.streams')}</Chip>}
                {o.tools && <Chip>{t('adminUi.ai.tools')}</Chip>}
              </span>
            </div>
          ))}
        </div>
      </section>
      <section className={SECTION}>
        <h2 className="font-semibold text-[13px] text-kiwi-text">{t('adminUi.ai.perFeature')}</h2>
        <div className="mt-3 flex flex-col gap-4">
          {AI_MODEL_SLOTS.map((slot) => {
            const current = data.slots.find((s) => s.slot === slot);
            const fallback = current?.fallback ?? data.fallback;
            const options = data.options.filter((o) =>
              slot === 'agent' ? o.tools : slot === 'chat' ? o.streams : true,
            );
            return (
              <label key={slot} className="flex flex-col gap-1">
                <span className="font-semibold text-[12px] text-kiwi-text">
                  {t(`platform.ai.slot.${slot}`)}
                </span>
                <span className="text-[11px] text-kiwi-muted">
                  {t('platform.ai.running', { model: nameOf(current?.effective ?? fallback) })} ·{' '}
                  {price(draft[slot] || fallback)}
                </span>
                <select
                  value={draft[slot]}
                  onChange={(e) => {
                    setSaved(false);
                    save.reset();
                    setDraft((d) => ({ ...d, [slot]: e.target.value }));
                  }}
                  className="h-10 rounded-lg border border-kiwi-border bg-kiwi-surface px-3 text-[13px] text-kiwi-text"
                >
                  <option value="">{t('platform.ai.fallback', { model: nameOf(fallback) })}</option>
                  {options.map((o) => (
                    <option key={o.id} value={o.id} disabled={o.needsKey}>
                      {o.needsKey ? `${o.name} (${t('platform.ai.needsKey')})` : o.name}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>
      </section>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={`${PRIMARY} h-10 px-4 text-[13px] normal-case tracking-normal`}
          disabled={changed.length === 0 || save.isPending}
          onClick={() => void saveAll().catch(() => undefined)}
        >
          {t('platform.ai.save')}
        </button>
        <button
          type="button"
          className={`${SECONDARY} h-10 px-4 text-[13px] normal-case tracking-normal`}
          disabled={reloading || save.isPending}
          onClick={onReload}
        >
          {t('adminUi.reload')}
        </button>
        {saved && <p className="text-[12px] text-kiwi-muted">{t('platform.ai.saved')}</p>}
        {save.error && (
          <p role="alert" className="text-kiwi-danger text-sm">
            {failureText(save.error)}
          </p>
        )}
      </div>
    </div>
  );
}
