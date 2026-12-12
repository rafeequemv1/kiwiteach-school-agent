import { t } from '../../../i18n';
import { useClasses, useRoster } from '../../students/use-students';
import { PanelGroup, SelectControl } from './panel-controls';
import type { OmrStudent } from './paper-omr';

/** Which class's students get OMR sheets with their name, roll number and set filled in. */
export function OmrRosterPanel({
  schoolId,
  classId,
  onClass,
  manySets,
}: {
  schoolId: string;
  classId: string;
  onClass: (classId: string) => void;
  manySets: boolean;
}) {
  const classes = useClasses(schoolId);
  const roster = useOmrRoster(schoolId, classId);
  return (
    <PanelGroup title={t('paper.omrRoster')}>
      <SelectControl
        label={t('paper.omrRosterClass')}
        value={classId}
        options={[
          { value: '', label: t('paper.omrRosterBlank') },
          ...(classes.data?.classes ?? []).map((c) => ({ value: c.id, label: c.name })),
        ]}
        onChange={onClass}
      />
      {classId && (
        <p className="text-kiwi-muted text-xs">
          {t('paper.omrRosterCount', { count: roster.length })}
          {manySets && ` ${t('paper.omrRosterSets')}`}
        </p>
      )}
    </PanelGroup>
  );
}

/** The class's students in roll number order; none when no class is chosen. */
export function useOmrRoster(schoolId: string, classId: string): OmrStudent[] {
  const roster = useRoster(schoolId, classId || null, '');
  if (!classId) return [];
  return [...(roster.data?.students ?? [])]
    .filter((s) => s.classId === classId)
    .sort((a, b) =>
      (a.rollNumber ?? '').localeCompare(b.rollNumber ?? '', undefined, { numeric: true }),
    )
    .map((s) => ({ name: s.name, rollNumber: s.rollNumber }));
}
