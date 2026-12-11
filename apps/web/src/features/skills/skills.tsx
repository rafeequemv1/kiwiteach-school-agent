import type { Skill } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { STARTER_SKILLS } from '../../i18n/en-skills';
import { Button, Field, QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { Card } from '../settings/card';
import { ConfirmButton } from '../students/confirm-button';
import {
  useAddMemory,
  useCreateSkill,
  useDeleteMemory,
  useDeleteSkill,
  useMemories,
  useSkills,
  useUpdateSkill,
} from './use-skills';

/** Skills (instructions switched on per chat) and memory notes (used in every chat). */
export function Skills() {
  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] content-start gap-5 p-4 sm:p-6">
      <div className="grid gap-1">
        <h1 className="font-semibold text-xl tracking-tight">{t('section.skills')}</h1>
        <p className="text-kiwi-muted text-sm">{t('skills.intro')}</p>
      </div>
      <SkillList />
      <MemoryList />
    </div>
  );
}

function SkillList() {
  const skills = useSkills();
  const create = useCreateSkill();
  const remove = useDeleteSkill();
  const [editing, setEditing] = useState<Skill | 'new' | null>(null);
  const list = skills.data?.skills ?? [];

  const addStarters = async () => {
    const have = new Set(list.map((s) => s.name));
    for (const s of STARTER_SKILLS) if (!have.has(s.name)) await create.mutateAsync(s);
  };

  return (
    <Card title={t('skills.yours')}>
      {skills.isPending ? (
        <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>
      ) : skills.isError ? (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(skills.error)}
        </p>
      ) : list.length === 0 && editing === null ? (
        <div className="grid justify-items-start gap-3">
          <p className="text-kiwi-muted text-sm">{t('skills.none')}</p>
          <Button disabled={create.isPending} onClick={() => void addStarters()}>
            {t('skills.addStarters')}
          </Button>
        </div>
      ) : (
        <ul className="grid divide-y divide-kiwi-border">
          {list.map((s) =>
            editing !== 'new' && editing?.id === s.id ? (
              <li key={s.id} className="py-3">
                <SkillForm skill={s} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <li key={s.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 py-3">
                <div className="grid min-w-0 flex-1 basis-60 gap-0.5">
                  <span className="font-medium text-sm">{s.name}</span>
                  <span className="line-clamp-2 text-kiwi-muted text-sm">{s.instructions}</span>
                </div>
                <QuietButton
                  aria-label={`${t('skills.editOne')}: ${s.name}`}
                  onClick={() => setEditing(s)}
                >
                  {t('skills.editOne')}
                </QuietButton>
                <ConfirmButton
                  danger
                  question={t('skills.deleteConfirm', { name: s.name })}
                  disabled={remove.isPending}
                  onConfirm={() => remove.mutate(s.id)}
                >
                  {t('skills.deleteOne')}
                </ConfirmButton>
              </li>
            ),
          )}
        </ul>
      )}
      {editing === 'new' ? (
        <SkillForm onDone={() => setEditing(null)} />
      ) : (
        <QuietButton
          className="justify-self-start border border-kiwi-border"
          onClick={() => setEditing('new')}
        >
          {t('skills.new')}
        </QuietButton>
      )}
      {(create.error || remove.error) && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(create.error ?? remove.error)}
        </p>
      )}
    </Card>
  );
}

function SkillForm({ skill, onDone }: { skill?: Skill; onDone: () => void }) {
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
    <form onSubmit={submit} className="grid gap-3 rounded-xl border border-kiwi-border p-3">
      <h3 className="font-medium text-sm">{skill ? t('skills.edit') : t('skills.new')}</h3>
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
        <span className="text-kiwi-muted">{t('skills.instructionsHint')}</span>
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving || !name.trim() || !instructions.trim()}>
          {skill ? t('skills.save') : t('skills.add')}
        </Button>
        <QuietButton onClick={onDone}>{t('common.cancel')}</QuietButton>
      </div>
      {error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(error)}
        </p>
      )}
    </form>
  );
}

function MemoryList() {
  const memories = useMemories();
  const add = useAddMemory();
  const remove = useDeleteMemory();
  const [note, setNote] = useState('');
  const list = memories.data?.memories ?? [];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (note.trim()) add.mutate(note.trim(), { onSuccess: () => setNote('') });
  };

  return (
    <Card title={t('skills.memory')}>
      <p className="text-kiwi-muted text-sm">{t('skills.memoryHint')}</p>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-60">
          <Field
            label={t('skills.note')}
            maxLength={300}
            autoComplete="off"
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              add.reset();
            }}
          />
        </div>
        <Button type="submit" disabled={add.isPending || !note.trim()}>
          {t('skills.remember')}
        </Button>
      </form>
      {memories.isPending ? (
        <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>
      ) : list.length === 0 ? (
        <p className="text-kiwi-muted text-sm">{t('skills.memoryNone')}</p>
      ) : (
        <ul className="grid divide-y divide-kiwi-border text-sm">
          {list.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1 break-words">{m.content}</span>
              <QuietButton
                aria-label={t('skills.forgetFor', { note: m.content })}
                disabled={remove.isPending}
                onClick={() => remove.mutate(m.id)}
              >
                {t('skills.forget')}
              </QuietButton>
            </li>
          ))}
        </ul>
      )}
      {(add.error || remove.error || memories.error) && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(add.error ?? remove.error ?? memories.error)}
        </p>
      )}
    </Card>
  );
}
