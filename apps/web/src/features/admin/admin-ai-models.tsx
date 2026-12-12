import { AI_MODEL_SLOTS, type ResponseOf, type routes } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../i18n';
import { Button } from '../../ui';
import { failureText } from '../review/errors';
import { Card } from '../settings/card';
import { dollars } from '../settings/use-settings';
import { useAiModels, useSetAiModel } from './use-platform-settings';

type Models = ResponseOf<typeof routes.adminAiModels>;
type Slot = (typeof AI_MODEL_SLOTS)[number];

/** Admin → AI models: the Workers AI model for the chat, the agent's tool loop and the smaller jobs. */
export function AdminAiModels() {
  const models = useAiModels();
  if (models.isPending) return <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>;
  if (models.isError) {
    return (
      <p role="alert" className="text-kiwi-danger text-sm">
        {failureText(models.error)}
      </p>
    );
  }
  return (
    <Card title={t('platform.ai.title')}>
      <p className="text-kiwi-muted text-sm">{t('platform.ai.hint')}</p>
      <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
        {t('platform.ai.evals')}
      </p>
      {AI_MODEL_SLOTS.map((slot) => (
        <SlotPicker key={`${slot}${models.dataUpdatedAt}`} slot={slot} data={models.data} />
      ))}
    </Card>
  );
}

function SlotPicker({ slot, data }: { slot: Slot; data: Models }) {
  const current = data.slots.find((s) => s.slot === slot);
  const [choice, setChoice] = useState(current?.chosen ?? '');
  const save = useSetAiModel();
  const options = data.options.filter((o) =>
    slot === 'agent' ? o.tools : slot === 'chat' ? o.streams : true,
  );
  const fallback = current?.fallback ?? data.fallback;
  const price = (id: string) => {
    const o = data.options.find((x) => x.id === id);
    return o
      ? t('platform.ai.price', { input: dollars(o.inputMicros), output: dollars(o.outputMicros) })
      : '';
  };
  const label = t(`platform.ai.slot.${slot}`);
  return (
    <div className="grid gap-2 border-kiwi-border border-t pt-3">
      <label className="grid gap-1.5">
        <span className="font-medium text-sm">{label}</span>
        <select
          value={choice}
          onChange={(e) => {
            save.reset();
            setChoice(e.target.value);
          }}
          className="h-10 min-w-0 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-3 text-sm"
        >
          <option value="">{t('platform.ai.fallback', { model: fallback })}</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.id}
            </option>
          ))}
        </select>
      </label>
      <p className="text-kiwi-muted text-xs">{price(choice || fallback)}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          disabled={save.isPending || choice === (current?.chosen ?? '')}
          onClick={() => save.mutate({ slot, model: choice || null })}
        >
          {t('platform.ai.save')}
        </Button>
        <span className="text-kiwi-muted text-sm">
          {save.isSuccess
            ? t('platform.ai.saved')
            : t('platform.ai.running', { model: current?.effective ?? fallback })}
        </span>
      </div>
      {save.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(save.error)}
        </p>
      )}
    </div>
  );
}
