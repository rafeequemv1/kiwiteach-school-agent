import type { Skill } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Field } from '../../ui';
import { DARK_BUTTON, LIGHT_BUTTON } from '../../workspace';
import { failureText } from '../review/errors';
import { useCreateSkill, useUpdateSkill } from './use-skills';

/** Write a new skill or change one, in a bordered box inside the list. */
export function SkillForm({ skill, onDone }: { skill?: Skill; onDone: () => void }) {
  const [name, setName] = useState(skill?.name ?? '');
  const [instructions, setInstructions] = useState(skill?.instructions ?? '');
  const create = useCreateSkill();
  const update = useUpdateSkill();
  const saving = create.isPending || update.isPending;
  const error = create.error ?? update.error;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const body = { name: name.trim(), instructions: instructions.trim() };
    if (!body.name || !body.instructions) return;
    if (skill) update.mutate({ skillId: skill.id, body }, { onSuccess: onDone });
    else create.mutate(body, { onSuccess: onDone });
  };

  return (
    <form
      onSubmit={submit}
      className="grid gap-3 rounded-lg border border-kiwi-border bg-kiwi-surface p-3 shadow-sm"
    >
      <h3 className="font-semibold text-kiwi-text text-sm">
        {skill ? t('skills.edit') : t('skills.new')}
      </h3>
      <Field
        label={t('skills.name')}
        required
        maxLength={60}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <label className="grid gap-1.5 text-sm">
        <span className="font-medium">{t('skills.instructions')}</span>
        <textarea
          required
          rows={5}
          maxLength={4000}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          className="rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-3 py-2.5 focus-visible:border-brand-500 focus-visible:outline-2 focus-visible:outline-brand-500"
        />
        <span className="text-[12px] text-kiwi-muted">{t('skills.instructionsHint')}</span>
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          className={DARK_BUTTON}
          disabled={saving || !name.trim() || !instructions.trim()}
        >
          {skill ? t('skills.save') : t('skills.add')}
        </button>
        <button type="button" className={LIGHT_BUTTON} onClick={onDone}>
          {t('common.cancel')}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(error)}
        </p>
      )}
    </form>
  );
}
