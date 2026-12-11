import { formatExamCode, type SchoolClass } from '@kiwiteach/shared';
import { BarChart3, Copy } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { examLink } from '../online-tests/paths';
import { failureText } from '../review/errors';
import { usePath } from '../shell/route';
import { ConfirmButton } from './confirm-button';
import { classReportPath } from './paths';
import { useDeleteClass, useNewClassCode, useRenameClass } from './use-students';

/** A class's name, join code and actions. */
export function ClassHeader({
  schoolId,
  schoolClass: c,
  onDeleted,
}: {
  schoolId: string;
  schoolClass: SchoolClass;
  onDeleted: () => void;
}) {
  const [, navigate] = usePath();
  const rename = useRenameClass(schoolId);
  const newCode = useNewClassCode(schoolId);
  const remove = useDeleteClass(schoolId);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(c.name);
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const link = examLink(c.joinCode);
  const error = rename.error ?? newCode.error ?? remove.error;

  function save(e: FormEvent) {
    e.preventDefault();
    rename.mutate({ classId: c.id, name }, { onSuccess: () => setEditing(false) });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {editing ? (
          <form onSubmit={save} className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="class-name">
              {t('students.className')}
            </label>
            <input
              id="class-name"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-3 font-semibold"
            />
            <Button type="submit" className="py-2" disabled={rename.isPending}>
              {t('students.save')}
            </Button>
            <QuietButton type="button" onClick={() => setEditing(false)}>
              {t('common.cancel')}
            </QuietButton>
          </form>
        ) : (
          <h1 className="min-w-0 font-semibold text-xl tracking-tight">{c.name}</h1>
        )}
        <span className="text-kiwi-muted text-sm">
          {t('students.count', { count: c.studentCount, joined: c.joinedCount })}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-1">
          <QuietButton
            className="inline-flex items-center gap-1"
            onClick={() => navigate(classReportPath(schoolId, c.id))}
          >
            <BarChart3 aria-hidden="true" className="size-4" />
            {t('section.reports')}
          </QuietButton>
          {!editing && (
            <QuietButton
              onClick={() => {
                setName(c.name);
                setEditing(true);
              }}
            >
              {t('students.rename')}
            </QuietButton>
          )}
          <ConfirmButton
            danger
            question={t('students.deleteClassConfirm')}
            disabled={remove.isPending}
            onConfirm={() => remove.mutate(c.id, { onSuccess: onDeleted })}
          >
            {t('students.deleteClass')}
          </ConfirmButton>
        </div>
      </div>

      <section className="grid grid-cols-[minmax(0,1fr)] gap-2 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-x-6 sm:p-5">
        <div className="grid gap-1">
          <h2 className="text-kiwi-muted text-sm">{t('students.joinCode')}</h2>
          <p className="font-mono font-semibold text-3xl tracking-wider">
            {formatExamCode(c.joinCode)}
          </p>
        </div>
        <div className="grid min-w-0 gap-2">
          <p className="text-kiwi-muted text-sm">{t('students.joinHint')}</p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="min-w-0 max-w-full truncate rounded-lg bg-kiwi-hover px-2 py-1 text-xs">
              {link}
            </code>
            <QuietButton onClick={copy} className="inline-flex items-center gap-1">
              <Copy aria-hidden="true" className="size-4" />
              {copied === 'yes' ? t('exams.copied') : t('exams.copyLink')}
            </QuietButton>
            <ConfirmButton
              question={t('students.newCodeConfirm')}
              disabled={newCode.isPending}
              onConfirm={() => newCode.mutate(c.id, { onSuccess: () => setCopied('no') })}
            >
              {t('students.newCode')}
            </ConfirmButton>
          </div>
          {copied === 'failed' && (
            <p className="text-kiwi-danger text-sm">{t('exams.copyFailed')}</p>
          )}
        </div>
      </section>
      {error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(error)}
        </p>
      )}
    </div>
  );
}
