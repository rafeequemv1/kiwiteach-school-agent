import type { RosterStudent, SchoolClass } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button, Field, QuietButton } from '../../ui';
import { SELECT } from '../question-bank/chapter-picker';
import { failureText } from '../review/errors';
import { useAddStudent, useUpdateStudent } from './use-students';

/** Add a student, or edit one already on the roster. */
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
    <form
      onSubmit={submit}
      className="grid gap-3 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 sm:grid-cols-2 sm:p-5"
    >
      <h2 className="font-semibold sm:col-span-2">
        {student ? t('students.edit') : t('students.add')}
      </h2>
      <Field
        label={t('students.name')}
        required
        maxLength={200}
        value={name}
        onChange={(e) => setName(e.target.value)}
        autoComplete="off"
      />
      <Field
        label={t('students.roll')}
        maxLength={40}
        value={roll}
        onChange={(e) => setRoll(e.target.value)}
        autoComplete="off"
      />
      <Field
        label={t('students.email')}
        hint={t('students.emailHint')}
        type="email"
        maxLength={320}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoComplete="off"
      />
      <Field
        label={t('students.phone')}
        type="tel"
        maxLength={30}
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        autoComplete="off"
      />
      <label className="grid content-start gap-1.5 font-medium text-sm">
        {t('students.col.class')}
        <select className={`${SELECT} h-11`} value={cls} onChange={(e) => setCls(e.target.value)}>
          <option value="">{t('students.noClass')}</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <p role="alert" className="text-kiwi-danger text-sm sm:col-span-2">
          {failureText(error)}
        </p>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" disabled={saving}>
          {student ? t('students.save') : t('students.add')}
        </Button>
        <QuietButton type="button" onClick={onClose}>
          {t('common.cancel')}
        </QuietButton>
      </div>
    </form>
  );
}
