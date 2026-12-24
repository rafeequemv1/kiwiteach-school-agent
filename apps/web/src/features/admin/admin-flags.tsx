import {
  FLAG_PAGE,
  FLAG_REASON_TEXT,
  FLAG_REASONS,
  FLAG_STATUSES,
  type FlaggedQuestion,
  type FlagReason,
  routes,
} from '@kiwiteach/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Flag, Pencil, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { QuestionCard } from '../question-bank/question-card';
import { failureText } from '../review/errors';
import { QuestionEdit } from '../review/question-edit';
import { AdminLoading, Chip, EmptyState, INPUT, PANEL, PRIMARY, SECONDARY } from './admin-kit';
import { dateTime, Pager } from './pager';

type Status = (typeof FLAG_STATUSES)[number];

/** Admin > Flags: the questions people flagged, with what they said, to correct and settle. */
export function AdminFlags() {
  const [status, setStatus] = useState<Status>('open');
  const [exam, setExam] = useState('');
  const [reason, setReason] = useState<FlagReason | ''>('');
  const [offset, setOffset] = useState(0);
  const list = useQuery({
    queryKey: ['admin-flags', status, exam, reason, offset],
    queryFn: ({ signal }) =>
      api(routes.adminFlags, {
        query: { status, exam: exam || undefined, reason: reason || undefined, offset },
        signal,
      }),
    placeholderData: keepPreviousData,
  });
  if (list.isPending) return <AdminLoading>{t('common.loading')}</AdminLoading>;
  if (list.isError) {
    return (
      <p role="alert" className="text-kiwi-danger text-sm">
        {failureText(list.error)}
      </p>
    );
  }
  const { questions, total, counts, exams } = list.data;
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <fieldset className="inline-flex gap-1 rounded-xl border border-kiwi-border bg-kiwi-surface-muted p-1">
          <legend className="sr-only">{t('flags.status')}</legend>
          {FLAG_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={status === s}
              onClick={() => {
                setStatus(s);
                setOffset(0);
              }}
              className="rounded-lg px-3 py-1.5 font-semibold text-kiwi-text-2 text-xs hover:bg-kiwi-hover aria-pressed:bg-zinc-900 aria-pressed:text-white dark:aria-pressed:bg-white dark:aria-pressed:text-zinc-900"
            >
              {t(`flags.status.${s}`, { count: counts[s] })}
            </button>
          ))}
        </fieldset>
        <select
          value={exam}
          aria-label={t('flags.exam')}
          onChange={(e) => {
            setExam(e.target.value);
            setOffset(0);
          }}
          className={`${INPUT} max-w-52`}
        >
          <option value="">{t('flags.allExams')}</option>
          {exams.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
        <select
          value={reason}
          aria-label={t('flag.reason')}
          onChange={(e) => {
            setReason(e.target.value as FlagReason | '');
            setOffset(0);
          }}
          className={`${INPUT} max-w-60`}
        >
          <option value="">{t('flags.allReasons')}</option>
          {FLAG_REASONS.map((r) => (
            <option key={r} value={r}>
              {FLAG_REASON_TEXT[r]}
            </option>
          ))}
        </select>
      </div>
      {questions.length === 0 && <EmptyState icon={Flag}>{t('flags.none')}</EmptyState>}
      {questions.map((q, i) => (
        <Flagged key={q.question.id} item={q} number={offset + i + 1} status={status} />
      ))}
      {total > 0 && (
        <Pager
          offset={offset}
          shown={questions.length}
          total={total}
          size={FLAG_PAGE}
          onOffset={setOffset}
        />
      )}
    </div>
  );
}

function Flagged({
  item,
  number,
  status,
}: {
  item: FlaggedQuestion;
  number: number;
  status: Status;
}) {
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  const settle = useMutation({
    mutationFn: (to: Status) =>
      api(routes.settleFlags, { params: { questionId: item.question.id }, body: { status: to } }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin-flags'] }),
  });
  const Icon = status === 'open' ? Check : RotateCcw;
  return (
    <section
      aria-label={t('flags.item', { n: number })}
      className={`${PANEL} grid grid-cols-[minmax(0,1fr)] gap-3 p-4`}
    >
      <p className="text-kiwi-muted text-xs">
        {[item.examName, item.chapterName].filter(Boolean).join(' · ')}
      </p>
      <ul className="grid gap-2">
        {item.flags.map((f) => (
          <li key={f.id} className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
            <Chip tone="rose">{FLAG_REASON_TEXT[f.reason]}</Chip>
            {f.note && <span className="wrap-anywhere text-kiwi-text">{f.note}</span>}
            <span className="text-kiwi-muted text-xs">
              {f.displayName ?? f.email} · {t(`people.type.${f.accountType ?? 'unset'}`)} ·{' '}
              {dateTime(f.createdAt)}
            </span>
          </li>
        ))}
      </ul>
      {editing ? (
        <QuestionEdit question={item.question} onClose={() => setEditing(false)} />
      ) : (
        <QuestionCard question={item.question} number={number} />
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {settle.error && (
          <p role="alert" className="mr-auto text-kiwi-danger text-xs">
            {failureText(settle.error)}
          </p>
        )}
        <button type="button" className={SECONDARY} onClick={() => setEditing((v) => !v)}>
          <Pencil aria-hidden="true" className="size-3.5" />
          {t('admin.editQuestion')}
        </button>
        <button
          type="button"
          className={status === 'open' ? PRIMARY : SECONDARY}
          disabled={settle.isPending}
          onClick={() => settle.mutate(status === 'open' ? 'done' : 'open')}
        >
          <Icon aria-hidden="true" className="size-3.5" />
          {t(status === 'open' ? 'flags.done' : 'flags.reopen')}
        </button>
      </div>
    </section>
  );
}
