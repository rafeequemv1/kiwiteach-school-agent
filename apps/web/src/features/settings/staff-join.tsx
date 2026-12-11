import { formatExamCode, normalizeExamCode, routes } from '@kiwiteach/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { Button, Field } from '../../ui';
import { failureText } from '../review/errors';

/** A teacher types a school's staff code, sees which school it is, and joins. */
export function StaffJoin() {
  const [code, setCode] = useState('');
  const client = useQueryClient();
  const lookup = useMutation({
    mutationFn: (value: string) => api(routes.lookupCode, { params: { code: value } }),
  });
  const join = useMutation({
    mutationFn: (value: string) => api(routes.joinClass, { params: { code: value } }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['me'] }),
  });
  const found = lookup.data?.kind === 'staff' ? lookup.data : null;
  const wrongKind = lookup.data && !found;

  const check = (e: FormEvent) => {
    e.preventDefault();
    join.reset();
    const value = normalizeExamCode(code);
    if (value.length === 10) lookup.mutate(value);
  };

  return (
    <div className="grid gap-3 border-kiwi-border border-t pt-3">
      <h3 className="font-medium text-sm">{t('settings.joinStaff')}</h3>
      <p className="text-kiwi-muted text-sm">{t('settings.joinStaffHint')}</p>
      <form onSubmit={check} className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-56">
          <Field
            label={t('settings.code')}
            value={code}
            maxLength={14}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              lookup.reset();
            }}
          />
        </div>
        <Button type="submit" disabled={lookup.isPending || normalizeExamCode(code).length !== 10}>
          {t('settings.check')}
        </Button>
      </form>
      {lookup.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(lookup.error)}
        </p>
      )}
      {wrongKind && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {t('settings.notStaffCode')}
        </p>
      )}
      {found &&
        (found.joined || join.isSuccess ? (
          <p role="status" className="font-medium text-sm">
            {join.isSuccess
              ? t('settings.joined', { school: found.schoolName })
              : t('settings.alreadyIn', { school: found.schoolName })}
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={join.isPending} onClick={() => join.mutate(normalizeExamCode(code))}>
              {t('settings.joinAs', { school: found.schoolName })}
            </Button>
            <span className="font-mono text-kiwi-muted text-sm">
              {formatExamCode(normalizeExamCode(code))}
            </span>
            {join.error && (
              <span role="alert" className="text-kiwi-danger text-sm">
                {failureText(join.error)}
              </span>
            )}
          </div>
        ))}
    </div>
  );
}
