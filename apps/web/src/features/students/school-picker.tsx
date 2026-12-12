import type { Permission, ResponseOf, routes } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { SELECT } from '../question-bank/chapter-picker';

type Me = ResponseOf<typeof routes.me>;
const STAFF = new Set(['owner', 'admin', 'teacher']);

/**
 * Schools where this person teaches, or where a custom role grants them
 * `need` (the permission the page's routes check).
 */
export const staffSchools = (me: Me, need: Permission = 'members.read') =>
  me.schools.filter((s) => STAFF.has(s.role) || s.permissions.includes(need));

/** A school picker bar, shown only to people in more than one school. */
export function SchoolPicker({
  schools,
  value,
  onChange,
}: {
  schools: { id: string; name: string }[];
  value: string;
  onChange: (schoolId: string) => void;
}) {
  if (schools.length < 2) return null;
  return (
    <div className="border-kiwi-border border-b px-4 py-2">
      <label className="flex max-w-sm items-center gap-2 text-kiwi-muted text-xs">
        {t('bank.school')}
        <select
          className={`${SELECT} w-full`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          {schools.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
