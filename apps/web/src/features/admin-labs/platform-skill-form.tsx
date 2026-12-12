import { AgentToolName, type PlatformSkill, type PlatformSkillBody } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button, Field, QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { TextArea } from './lab-ui';

/** Write or change a platform skill (Admin → Skills catalog). */
export function PlatformSkillForm({
  initial,
  busy,
  error,
  onSave,
  onCancel,
}: {
  initial: PlatformSkill | null;
  busy: boolean;
  error: unknown;
  onSave: (body: PlatformSkillBody) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [instructions, setInstructions] = useState(initial?.instructions ?? '');
  const [tools, setTools] = useState<string[]>(initial?.tools ?? []);
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);

  function submit(e: FormEvent) {
    e.preventDefault();
    onSave({
      name: name.trim(),
      description: description.trim(),
      instructions: instructions.trim(),
      tools: AgentToolName.options.filter((x) => tools.includes(x)),
      enabled,
    });
  }

  return (
    <form
      onSubmit={submit}
      className="grid gap-4 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 sm:p-5"
    >
      <h2 className="font-semibold">{initial ? t('catalog.edit') : t('catalog.new')}</h2>
      <Field
        label={t('catalog.name')}
        required
        maxLength={60}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Field
        label={t('catalog.description')}
        maxLength={300}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <TextArea
        label={t('catalog.instructions')}
        required
        rows={7}
        maxLength={4000}
        value={instructions}
        onChange={(e) => setInstructions(e.target.value)}
        className="font-sans"
      />
      <fieldset className="grid gap-2">
        <legend className="mb-1 font-medium text-sm">{t('catalog.tools')}</legend>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-1.5">
          {AgentToolName.options.map((tool) => (
            <label key={tool} className="flex items-center gap-2 font-mono text-xs">
              <input
                type="checkbox"
                checked={tools.includes(tool)}
                onChange={(e) =>
                  setTools((list) =>
                    e.target.checked ? [...list, tool] : list.filter((x) => x !== tool),
                  )
                }
              />
              {tool}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        {t('catalog.enabled')}
      </label>
      {Boolean(error) && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(error)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy || !name.trim() || !instructions.trim()}>
          {t('catalog.save')}
        </Button>
        <QuietButton type="button" className="border border-kiwi-border" onClick={onCancel}>
          {t('catalog.cancel')}
        </QuietButton>
      </div>
    </form>
  );
}
