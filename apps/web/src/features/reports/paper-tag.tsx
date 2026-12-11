import { t } from '../../i18n';

/** Marks a printed test (graded from OMR sheets) among online tests in reports. */
export function PaperTag() {
  return (
    <span
      title={t('reports.paperTagHint')}
      className="ml-1.5 rounded bg-kiwi-hover px-1 py-0.5 align-middle font-medium text-[10px] text-kiwi-muted uppercase"
    >
      {t('reports.paperTag')}
    </span>
  );
}
