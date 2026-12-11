import { formatExamCode, type ResponseOf, type routes } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button, Field, QuietButton } from '../../ui';
import { SELECT } from '../question-bank/chapter-picker';
import { failureText } from '../review/errors';
import { ConfirmButton } from '../students/confirm-button';
import { Card } from './card';
import { SchoolAudit } from './school-audit';
import { DeleteSchool, SchoolBranding } from './school-branding';
import { SchoolInvites } from './school-invites';
import { SchoolMembers } from './school-members';
import {
  dollars,
  useAiUsage,
  useClearStaffCode,
  useNewStaffCode,
  useRenameSchool,
  useStaffCode,
} from './use-settings';

type Me = ResponseOf<typeof routes.me>;
type School = Me['schools'][number];

/** One school's settings, for its owner and admins; a picker when they run several. */
export function SchoolAdmin({ me, schools }: { me: Me; schools: School[] }) {
  const [schoolId, setSchoolId] = useState(schools[0]?.id ?? '');
  const school = schools.find((s) => s.id === schoolId) ?? schools[0];
  if (!school) return null;
  return (
    <div className="grid min-w-0 gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <h2 className="font-semibold text-lg tracking-tight">{t('settings.manage')}</h2>
        {schools.length > 1 && (
          <label className="flex min-w-0 items-center gap-2 text-kiwi-muted text-xs">
            {t('settings.school')}
            <select
              className={`${SELECT} max-w-64`}
              value={school.id}
              onChange={(e) => setSchoolId(e.target.value)}
            >
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {school.role === 'owner' && <RenameSchool key={`n${school.id}`} school={school} />}
      {school.role === 'owner' && <SchoolBranding key={`b${school.id}`} school={school} />}
      <SchoolInvites key={`i${school.id}`} schoolId={school.id} actor={school.role} />
      <StaffCode key={`c${school.id}`} schoolId={school.id} />
      <SchoolMembers key={`m${school.id}`} me={me} school={school} />
      <AiUsage key={`a${school.id}`} schoolId={school.id} />
      <SchoolAudit key={`l${school.id}`} schoolId={school.id} />
      {school.role === 'owner' && <DeleteSchool key={`d${school.id}`} school={school} />}
    </div>
  );
}

function RenameSchool({ school }: { school: School }) {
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

function StaffCode({ schoolId }: { schoolId: string }) {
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

function AiUsage({ schoolId }: { schoolId: string }) {
  const usage = useAiUsage(schoolId);
  const data = usage.data;
  const share = data && data.limitMicros > 0 ? Math.min(1, data.spentMicros / data.limitMicros) : 0;
  return (
    <Card title={t('settings.aiUsage')}>
      {usage.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(usage.error)}
        </p>
      )}
      {!data ? (
        !usage.error && <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>
      ) : (
        <>
          <p className="font-semibold text-2xl tabular-nums tracking-tight">
            {t('settings.aiUsageOf', {
              spent: dollars(data.spentMicros),
              limit: dollars(data.limitMicros),
            })}
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-kiwi-hover" aria-hidden="true">
            <div
              className={`h-full rounded-full ${share > 0.9 ? 'bg-kiwi-danger' : 'bg-brand-500'}`}
              style={{ width: `${share * 100}%` }}
            />
          </div>
          {data.reservedMicros > 0 && (
            <p className="text-kiwi-muted text-xs">
              {t('settings.aiReserved', { amount: dollars(data.reservedMicros) })}
            </p>
          )}
          {data.teachers.length === 0 ? (
            <p className="text-kiwi-muted text-sm">{t('settings.aiNone')}</p>
          ) : (
            <ul className="grid divide-y divide-kiwi-border text-sm">
              {data.teachers.map((row) => (
                <li
                  key={row.userId ?? 'gone'}
                  className="flex flex-wrap justify-between gap-2 py-2"
                >
                  <span className="min-w-0 truncate">
                    {row.displayName ??
                      t(row.userId ? 'settings.unnamed' : 'settings.formerMember')}
                  </span>
                  <span className="text-kiwi-muted tabular-nums">
                    {t('settings.aiTeacherRow', {
                      questions: row.questions,
                      cost: dollars(row.costMicros),
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-kiwi-muted text-xs">{t('settings.aiAsk')}</p>
        </>
      )}
    </Card>
  );
}
