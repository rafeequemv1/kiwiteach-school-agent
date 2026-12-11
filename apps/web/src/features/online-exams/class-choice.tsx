import { t } from '../../i18n';
import { useClasses } from '../students/use-students';

/** Classes a new online test is set for. */
export function ClassChoice({
  schoolId,
  value,
  onChange,
}: {
  schoolId: string;
  value: string[];
  onChange: (classIds: string[]) => void;
}) {
  const classes = useClasses(schoolId);
  const list = classes.data?.classes ?? [];
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 font-medium text-sm">{t('exams.classes')}</legend>
      <p className="text-kiwi-muted text-sm">
        {list.length === 0 && classes.isSuccess ? t('exams.noClasses') : t('exams.classesHint')}
      </p>
      {list.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {list.map((c) => (
            <label
              key={c.id}
              className="flex items-center gap-2 rounded-lg border border-kiwi-border px-3 py-1.5 text-sm has-checked:border-brand-500 has-checked:bg-brand-500/10"
            >
              <input
                type="checkbox"
                className="size-4 accent-brand-600"
                checked={value.includes(c.id)}
                onChange={(e) =>
                  onChange(e.target.checked ? [...value, c.id] : value.filter((id) => id !== c.id))
                }
              />
              {c.name}
              <span className="text-kiwi-muted text-xs tabular-nums">{c.studentCount}</span>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}
