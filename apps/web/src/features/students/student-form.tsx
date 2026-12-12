import type { RosterStudent, SchoolClass } from '@kiwiteach/shared';
import { type FormEvent, type InputHTMLAttributes, useId, useState } from 'react';
import { t } from '../../i18n';
import { failureText } from '../review/errors';
import { UpgradeLink } from '../settings/upgrade-link';
import { useAddStudent, useUpdateStudent } from './use-students';

const LABEL = 'mb-1.5 block font-bold text-[10px] text-kiwi-muted uppercase tracking-wider';
const INPUT =
  'w-full rounded-xl border border-kiwi-border bg-kiwi-surface-muted px-4 py-2.5 text-kiwi-text text-sm outline-none focus:border-brand-500';

function Input({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
        {input.required && <span className="text-rose-500"> *</span>}
      </label>
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        autoComplete="off"
        className={INPUT}
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-[11px] text-kiwi-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

/** The old "Add Student" dialog body; also edits a student already on the roster. */
export function StudentForm({
  schoolId,
  classes,
  student,
  classId,
  onClose,
}: {
  schoolId: string;
  classes: SchoolClass[];
  /** The student to edit; none to add one. */
  student?: RosterStudent;
  /** The class a new student goes into. */
  classId: string | null;
  onClose: () => void;
}) {
  const add = useAddStudent(schoolId);
  const update = useUpdateStudent(schoolId);
  const [name, setName] = useState(student?.name ?? '');
  const [roll, setRoll] = useState(student?.rollNumber ?? '');
  const [email, setEmail] = useState(student?.email ?? '');
  const [phone, setPhone] = useState(student?.phone ?? '');
  const [cls, setCls] = useState(student ? (student.classId ?? '') : (classId ?? ''));
  const saving = add.isPending || update.isPending;
  const error = add.error ?? update.error;

  function submit(e: FormEvent) {
    e.preventDefault();
    const body = { name, rollNumber: roll, email, phone, classId: cls || null };
    if (student) update.mutate({ studentId: student.id, body }, { onSuccess: onClose });
    else add.mutate(body, { onSuccess: onClose });
  }

  return (
    <form onSubmit={submit} className="space-y-4 p-6">
      <h2 className="pr-10 font-semibold text-kiwi-text text-lg">
        {student ? t('students.edit') : t('students.add')}
      </h2>
      <Input
        label={t('students.name')}
        required
        maxLength={200}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Input
        label={t('students.roll')}
        maxLength={40}
        value={roll}
        onChange={(e) => setRoll(e.target.value)}
      />
      <Input
        label={t('students.email')}
        hint={t('students.emailHint')}
        type="email"
        maxLength={320}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <Input
        label={t('students.phone')}
        type="tel"
        maxLength={30}
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />
      <div>
        <label htmlFor="student-class" className={LABEL}>
          {t('students.col.class')}
        </label>
        <select
          id="student-class"
          className={INPUT}
          value={cls}
          onChange={(e) => setCls(e.target.value)}
        >
          <option value="">{t('students.noClass')}</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      {error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(error)}
        </p>
      )}
      {error && <UpgradeLink error={error} />}
      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 rounded-lg border border-kiwi-border py-3 font-medium text-kiwi-muted text-xs hover:bg-kiwi-hover"
        >
          {t('common.cancel')}
        </button>
        <button
          type="submit"
          disabled={saving || !name.trim()}
          className="flex-1 rounded-lg bg-brand-500 py-3 font-bold text-sm text-white shadow-md hover:bg-brand-600 disabled:opacity-40"
        >
          {student ? t('students.save') : t('ws.students.saveStudent')}
        </button>
      </div>
    </form>
  );
}
