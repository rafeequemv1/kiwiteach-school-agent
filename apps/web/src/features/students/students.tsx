import type { ResponseOf, routes, SchoolClass } from '@kiwiteach/shared';
import { Plus, Users } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button, CenteredMessage } from '../../ui';
import { failureText } from '../review/errors';
import { usePath } from '../shell/route';
import { ClassHeader } from './class-header';
import { STUDENTS_PATH, segments } from './paths';
import { Roster } from './roster';
import { SchoolPicker, staffSchools } from './school-picker';
import { useClasses, useCreateClass } from './use-students';

type Me = ResponseOf<typeof routes.me>;

/** Students: /app/students/<school>/<class> shows a class and its roster; no class shows everyone. */
export function Students({ me }: { me: Me }) {
  const schools = staffSchools(me);
  const [path, navigate] = usePath();
  const [schoolSeg, classSeg] = segments(path, STUDENTS_PATH);
  const school = schools.find((s) => s.id === schoolSeg) ?? schools[0];

  if (!school) {
    return (
      <div className="mx-auto grid w-full max-w-3xl gap-3 p-4 sm:p-6">
        <h1 className="font-semibold text-xl tracking-tight">{t('section.students')}</h1>
        <p className="text-kiwi-muted text-sm">{t('students.noSchool')}</p>
      </div>
    );
  }
  return (
    <div className="grid min-h-full grid-cols-[minmax(0,1fr)] content-start">
      <SchoolPicker
        schools={schools}
        value={school.id}
        onChange={(id) => navigate(`${STUDENTS_PATH}/${id}`)}
      />
      <SchoolStudents
        key={school.id}
        schoolId={school.id}
        classId={classSeg ?? null}
        onClass={(id) => navigate(`${STUDENTS_PATH}/${school.id}${id ? `/${id}` : ''}`)}
      />
    </div>
  );
}

function SchoolStudents({
  schoolId,
  classId,
  onClass,
}: {
  schoolId: string;
  classId: string | null;
  onClass: (classId: string | null) => void;
}) {
  const classes = useClasses(schoolId);
  if (classes.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (classes.isError) {
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {t('students.loadFailed')}
          <Button onClick={() => classes.refetch()}>{t('common.retry')}</Button>
        </span>
      </CenteredMessage>
    );
  }
  const list = classes.data.classes;
  const current = list.find((c) => c.id === classId) ?? null;
  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] content-start gap-5 p-4 sm:p-6 md:grid-cols-[14rem_minmax(0,1fr)]">
      <ClassList
        schoolId={schoolId}
        classes={list}
        current={current?.id ?? null}
        onPick={onClass}
      />
      <div className="grid min-w-0 content-start gap-4">
        {current ? (
          <ClassHeader schoolId={schoolId} schoolClass={current} onDeleted={() => onClass(null)} />
        ) : (
          <h1 className="font-semibold text-xl tracking-tight">{t('students.all')}</h1>
        )}
        <Roster schoolId={schoolId} classes={list} classId={current?.id ?? null} />
      </div>
    </div>
  );
}

function ClassList({
  schoolId,
  classes,
  current,
  onPick,
}: {
  schoolId: string;
  classes: SchoolClass[];
  current: string | null;
  onPick: (classId: string | null) => void;
}) {
  const create = useCreateClass(schoolId);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const item = (active: boolean) =>
    `flex w-full items-baseline gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-kiwi-hover ${active ? 'bg-kiwi-hover font-semibold' : ''}`;

  function submit(e: FormEvent) {
    e.preventDefault();
    create.mutate(name, {
      onSuccess: (data) => {
        setName('');
        setAdding(false);
        onPick(data.class.id);
      },
    });
  }

  return (
    <nav aria-label={t('students.classes')} className="grid content-start gap-1">
      <button
        type="button"
        className={item(current === null)}
        aria-current={current === null || undefined}
        onClick={() => onPick(null)}
      >
        <Users aria-hidden="true" className="size-4 self-center text-kiwi-muted" />
        {t('students.all')}
      </button>
      <h2 className="mt-3 px-3 font-medium text-kiwi-muted text-xs">{t('students.classes')}</h2>
      <ul className="grid gap-1">
        {classes.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              className={item(c.id === current)}
              aria-current={c.id === current || undefined}
              onClick={() => onPick(c.id)}
            >
              <span className="min-w-0 flex-1 truncate">{c.name}</span>
              <span className="text-kiwi-muted text-xs tabular-nums">{c.studentCount}</span>
            </button>
          </li>
        ))}
      </ul>
      {adding ? (
        <form onSubmit={submit} className="mt-1 grid gap-2 px-1">
          <label className="grid gap-1 text-xs font-medium">
            {t('students.className')}
            <input
              // biome-ignore lint/a11y/noAutofocus: opened by the button just pressed
              autoFocus
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('students.classPlaceholder')}
              className="h-9 rounded-lg border border-kiwi-border-strong bg-kiwi-surface px-2 text-sm font-normal"
            />
          </label>
          {create.error && (
            <p role="alert" className="text-kiwi-danger text-xs">
              {failureText(create.error)}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" className="px-3 py-1.5 text-sm" disabled={create.isPending}>
              {t('students.addClass')}
            </Button>
            <button
              type="button"
              className="rounded-lg px-3 py-1.5 text-kiwi-muted text-sm hover:bg-kiwi-hover"
              onClick={() => setAdding(false)}
            >
              {t('common.cancel')}
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-brand-700 text-sm hover:bg-kiwi-hover dark:text-brand-300"
          onClick={() => setAdding(true)}
        >
          <Plus aria-hidden="true" className="size-4" />
          {t('students.newClass')}
        </button>
      )}
    </nav>
  );
}
