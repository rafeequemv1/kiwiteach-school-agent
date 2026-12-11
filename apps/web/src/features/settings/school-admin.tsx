import { formatExamCode, type ResponseOf, type routes } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button, Field, QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { ConfirmButton } from '../students/confirm-button';
import { Card } from './box';
import { useClearStaffCode, useNewStaffCode, useRenameSchool, useStaffCode } from './use-settings';

type Me = ResponseOf<typeof routes.me>;
type School = Me['schools'][number];

/** The owner renames the school. */
export function RenameSchool({ school }: { school: School }) {
  const [name, setName] = useState(school.name);
  const rename = useRenameSchool(school.id);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length >= 2) rename.mutate(name.trim());
  };
  return (
    <Card title={t('settings.school')}>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-60">
          <Field
            label={t('settings.schoolName')}
            value={name}
            minLength={2}
            maxLength={120}
            required
            onChange={(e) => {
              setName(e.target.value);
              rename.reset();
            }}
          />
        </div>
        <Button type="submit" disabled={rename.isPending || name.trim() === school.name}>
          {t('settings.rename')}
        </Button>
      </form>
      {rename.isSuccess && (
        <p role="status" className="text-kiwi-muted text-sm">
          {t('settings.saved')}
        </p>
      )}
      {rename.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(rename.error)}
        </p>
      )}
    </Card>
  );
}

/** The code teachers use to join the school as staff. */
export function StaffCode({ schoolId }: { schoolId: string }) {
  const current = useStaffCode(schoolId);
  const make = useNewStaffCode(schoolId);
  const clear = useClearStaffCode(schoolId);
  const [copied, setCopied] = useState(false);
  const code = current.data?.code ?? null;
  const busy = make.isPending || clear.isPending;
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(formatExamCode(value));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Card title={t('settings.staffCode')}>
      <p className="text-kiwi-muted text-sm">{t('settings.staffCodeHint')}</p>
      {current.isPending ? (
        <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>
      ) : code ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-kiwi-hover px-3 py-1.5 font-mono font-semibold text-lg tracking-wider">
            {formatExamCode(code)}
          </span>
          <QuietButton onClick={() => void copy(code)}>
            {copied ? t('settings.copied') : t('settings.copy')}
          </QuietButton>
          <ConfirmButton
            question={t('settings.newCodeConfirm')}
            disabled={busy}
            onConfirm={() => {
              setCopied(false);
              make.mutate();
            }}
          >
            {t('settings.newCode')}
          </ConfirmButton>
          <ConfirmButton
            danger
            question={t('settings.turnOffConfirm')}
            disabled={busy}
            onConfirm={() => clear.mutate()}
          >
            {t('settings.turnOff')}
          </ConfirmButton>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm">{t('settings.staffCodeNone')}</span>
          <Button disabled={busy} onClick={() => make.mutate()}>
            {t('settings.makeCode')}
          </Button>
        </div>
      )}
      {(current.error || make.error || clear.error) && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(current.error ?? make.error ?? clear.error)}
        </p>
      )}
    </Card>
  );
}
