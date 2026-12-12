import { MATERIAL_MAX_BYTES, MATERIAL_TYPES, type SyllabusChapter } from '@kiwiteach/shared';
import { type FormEvent, useRef, useState } from 'react';
import { t } from '../../../i18n';
import { DARK_BUTTON } from '../../../workspace';
import { failureText } from '../../review/errors';
import { ChapterSelect } from './chapter-select';
import { useAddMaterial } from './use-materials';

type Kind = 'file' | 'link' | 'note';
const KINDS: Kind[] = ['file', 'link', 'note'];
const BOX =
  'rounded-md border border-kiwi-border bg-kiwi-surface px-2 py-1.5 font-normal text-kiwi-text text-sm';
const LABEL = 'grid gap-1 font-medium text-kiwi-muted text-xs';

/** Adding a study material: a PDF or image, a link, or a note. */
export function MaterialForm({ kbId, chapters }: { kbId: string; chapters: SyllabusChapter[] }) {
  const add = useAddMaterial(kbId);
  const fileInput = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<Kind>('file');
  const [chapterId, setChapterId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const [body, setBody] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  function pick(next: File | null) {
    setProblem(null);
    setFile(null);
    if (!next) return;
    if (!(MATERIAL_TYPES as readonly string[]).includes(next.type)) {
      setProblem(t('error.material_type'));
    } else if (next.size > MATERIAL_MAX_BYTES) {
      setProblem(t('error.material_size'));
    } else {
      setFile(next);
      if (!title.trim()) setTitle(next.name.replace(/\.[^.]+$/, '').slice(0, 200));
    }
  }

  const ready =
    title.trim() !== '' &&
    (kind === 'file'
      ? file !== null
      : kind === 'link'
        ? /^https:\/\/\S+$/.test(url.trim())
        : body.trim() !== '');

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    const common = { kbId, chapterId: chapterId || null, title: title.trim(), description };
    const input =
      kind === 'file' && file
        ? { file: { ...common, file } }
        : kind === 'link'
          ? { body: { ...common, kind: 'link' as const, url: url.trim() } }
          : { body: { ...common, kind: 'note' as const, body } };
    add.mutate(input, {
      onSuccess: () => {
        setTitle('');
        setDescription('');
        setFile(null);
        setUrl('');
        setBody('');
        if (fileInput.current) fileInput.current.value = '';
      },
    });
  }

  const error = problem ?? failureText(add.error);
  return (
    <form
      onSubmit={submit}
      aria-label={t('materials.add')}
      className="grid gap-3 rounded-md border border-kiwi-border bg-kiwi-surface p-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-sm">{t('materials.add')}</span>
        <div className="flex gap-1">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={`rounded-md border px-2.5 py-1 text-[12.5px] ${
                kind === k
                  ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900'
                  : 'border-kiwi-border text-kiwi-text-2 hover:bg-kiwi-hover'
              }`}
            >
              {t(`materials.add.${k}`)}
            </button>
          ))}
        </div>
        <span className="ml-auto">
          <ChapterSelect chapters={chapters} value={chapterId} onChange={setChapterId} />
        </span>
      </div>
      {kind === 'file' && (
        <label className={LABEL}>
          {t('materials.file')}
          <input
            ref={fileInput}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
            className="text-sm"
            onChange={(e) => pick(e.target.files?.[0] ?? null)}
          />
          <span className="font-normal">{t('materials.fileHint')}</span>
        </label>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={LABEL}>
          {t('materials.titleLabel')}
          <input
            className={BOX}
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className={LABEL}>
          {t('materials.description')}
          <input
            className={BOX}
            value={description}
            maxLength={2000}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
      </div>
      {kind === 'link' && (
        <label className={LABEL}>
          {t('materials.url')}
          <input
            className={BOX}
            type="url"
            placeholder="https://"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </label>
      )}
      {kind === 'note' && (
        <label className={LABEL}>
          {t('materials.noteBody')}
          <textarea
            className={`${BOX} min-h-32`}
            value={body}
            maxLength={20_000}
            onChange={(e) => setBody(e.target.value)}
          />
        </label>
      )}
      {error && (
        <p role="alert" className="text-rose-600 text-sm">
          {error}
        </p>
      )}
      <button
        type="submit"
        className={`${DARK_BUTTON} justify-self-start`}
        disabled={!ready || add.isPending}
      >
        {add.isPending ? t('materials.saving') : t('materials.publish')}
      </button>
    </form>
  );
}
