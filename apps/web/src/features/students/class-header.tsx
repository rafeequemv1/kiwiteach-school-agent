import { formatExamCode, type SchoolClass } from '@kiwiteach/shared';
import { BarChart3, Copy } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { QuietButton } from '../../ui';
import { DARK_BUTTON, Panel } from '../../workspace';
import { examLink } from '../online-tests/paths';
import { failureText } from '../review/errors';
import { usePath } from '../shell/route';
import { ConfirmButton } from './confirm-button';
import { classReportPath } from './paths';
import { useDeleteClass, useNewClassCode, useRenameClass } from './use-students';

const ACTION = 'px-2 py-1 text-xs';

/** The class picked in the filter: its name, join code and actions, as a panel above the roster. */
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
    <Panel title={c.name}>
      <div className="grid gap-3 p-4">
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
                className="h-8 rounded-md border border-kiwi-border bg-kiwi-surface px-2 font-medium text-kiwi-text text-sm shadow-sm"
              />
              <button type="submit" className={DARK_BUTTON} disabled={rename.isPending}>
                {t('students.save')}
              </button>
              <QuietButton type="button" className={ACTION} onClick={() => setEditing(false)}>
                {t('common.cancel')}
              </QuietButton>
            </form>
          ) : (
            <span className="text-kiwi-muted text-xs">
              {t('students.count', { count: c.studentCount, joined: c.joinedCount })}
            </span>
          )}
          <div className="ml-auto flex flex-wrap items-center gap-1">
            <QuietButton
              className={`${ACTION} inline-flex items-center gap-1`}
              onClick={() => navigate(classReportPath(schoolId, c.id))}
            >
              <BarChart3 aria-hidden="true" className="size-3.5" />
              {t('section.reports')}
            </QuietButton>
            {!editing && (
              <QuietButton
                className={ACTION}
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

        <div className="grid grid-cols-[minmax(0,1fr)] gap-2 rounded-md border border-kiwi-border bg-kiwi-surface-muted p-3 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-x-6">
          <div className="grid gap-0.5">
            <h3 className="font-black text-[10px] text-kiwi-faint uppercase tracking-widest">
              {t('students.joinCode')}
            </h3>
            <p className="font-mono font-semibold text-2xl text-kiwi-text tracking-wider">
              {formatExamCode(c.joinCode)}
            </p>
          </div>
          <div className="grid min-w-0 gap-2">
            <p className="text-kiwi-muted text-xs">{t('students.joinHint')}</p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="min-w-0 max-w-full truncate rounded-md border border-kiwi-border bg-kiwi-surface px-2 py-1 text-xs">
                {link}
              </code>
              <QuietButton onClick={copy} className={`${ACTION} inline-flex items-center gap-1`}>
                <Copy aria-hidden="true" className="size-3.5" />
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
              <p className="text-kiwi-danger text-xs">{t('exams.copyFailed')}</p>
            )}
          </div>
        </div>
        {error && (
          <p role="alert" className="text-kiwi-danger text-sm">
            {failureText(error)}
          </p>
        )}
      </div>
    </Panel>
  );
}
