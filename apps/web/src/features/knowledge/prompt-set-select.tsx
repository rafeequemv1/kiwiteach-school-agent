import { t } from '../../i18n';
import { BOX } from './ui';
import { usePromptSets } from './use-knowledge';

/** The prompt set to generate with; "" is the built-in prompts. */
export function PromptSetSelect({
  kbId,
  value,
  onChange,
}: {
  kbId: string;
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const sets = usePromptSets(kbId);
  return (
    <select
      aria-label={t('gen.promptSet')}
      className={BOX}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || null)}
    >
      <option value="">{t('prompts.builtIn')}</option>
      {sets.data?.sets.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
          {s.published ? '' : ` (${t('prompts.unpublished')})`}
        </option>
      ))}
    </select>
  );
}
