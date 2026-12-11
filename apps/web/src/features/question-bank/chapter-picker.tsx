import type { BankChaptersResponse } from '@kiwiteach/shared';
import { useMemo, useState } from 'react';
import type * as z from 'zod';
import { t } from '../../i18n';

type Bank = z.infer<typeof BankChaptersResponse>;
export type Chapter = Bank['chapters'][number];

/** Width is set where it is used: full in the picker, natural in the filter bar. */
export const SELECT =
  'h-9 min-w-0 rounded-lg border border-kiwi-border bg-kiwi-surface px-2 text-sm';

const distinct = (values: (string | null)[]) =>
  [...new Set(values.filter((v): v is string => !!v))].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
  );

/** The old reviewer's left column: set, class and subject, then the chapter list with counts. */
export function ChapterPicker<C extends Chapter>({
  bank,
  chapterId,
  onPick,
  count = (c) => c.questionCount,
}: {
  bank: { collections: Bank['collections']; chapters: C[] };
  chapterId: string | null;
  onPick: (chapter: C) => void;
  /** The number shown beside each chapter; the question count unless given. */
  count?: (chapter: C) => number;
}) {
  const [collection, setCollection] = useState(bank.collections[0]?.id ?? '');
  const [className, setClassName] = useState('');
  const [subject, setSubject] = useState('');
  const [search, setSearch] = useState('');

  const inSet = useMemo(
    () => bank.chapters.filter((c) => c.collectionId === collection),
    [bank, collection],
  );
  const classes = distinct(inSet.map((c) => c.className));
  const subjects = distinct(
    inSet.filter((c) => !className || c.className === className).map((c) => c.subjectName),
  );
  const needle = search.trim().toLowerCase();
  const shown = inSet.filter(
    (c) =>
      (!className || c.className === className) &&
      (!subject || c.subjectName === subject) &&
      (!needle || c.name.toLowerCase().includes(needle)),
  );

  return (
    <div className="grid min-h-0 content-start gap-3">
      {bank.collections.length > 1 && (
        <label className="grid gap-1 text-kiwi-muted text-xs">
          {t('bank.collection')}
          <select
            className={`${SELECT} w-full`}
            value={collection}
            onChange={(e) => {
              setCollection(e.target.value);
              setClassName('');
              setSubject('');
            }}
          >
            {bank.collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="grid min-w-0 gap-1 text-kiwi-muted text-xs">
          {t('bank.class')}
          <select
            className={`${SELECT} w-full`}
            value={className}
            onChange={(e) => {
              setClassName(e.target.value);
              setSubject('');
            }}
          >
            <option value="">{t('bank.all')}</option>
            {classes.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-kiwi-muted text-xs">
          {t('bank.subject')}
          <select
            className={`${SELECT} w-full`}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          >
            <option value="">{t('bank.all')}</option>
            {subjects.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t('bank.findChapter')}
        aria-label={t('bank.findChapter')}
        className={`${SELECT} w-full`}
      />
      <nav aria-label={t('bank.chapters')} className="grid gap-0.5">
        {shown.length === 0 && (
          <p className="px-2 py-3 text-kiwi-muted text-sm">{t('bank.noChapters')}</p>
        )}
        {shown.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-current={c.id === chapterId ? 'true' : undefined}
            onClick={() => onPick(c)}
            className={`flex items-baseline gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-kiwi-hover ${
              c.id === chapterId ? 'bg-kiwi-hover font-medium' : 'text-kiwi-text-2'
            }`}
          >
            <span className="min-w-0 flex-1">
              {c.name}
              {!subject && c.subjectName && (
                <span className="block text-[11px] text-kiwi-muted">{c.subjectName}</span>
              )}
            </span>
            <span className="shrink-0 text-[11px] text-kiwi-muted tabular-nums">{count(c)}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
