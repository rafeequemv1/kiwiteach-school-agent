import { t } from '../../../i18n';
import { DARK_BUTTON, LIGHT_BUTTON, Panel } from '../../../workspace';
import { MathText } from '../math';
import type { ChapterRef, Checked } from './check';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
/** Shown in the preview at most; all of them are checked and imported. */
const SHOWN = 300;

/** The preview before committing: every question with what is wrong with it. */
export function ImportPreview({
  name,
  checked,
  chapters,
  busy,
  onImport,
  onCancel,
}: {
  name: string;
  checked: Checked[];
  chapters: ChapterRef[];
  busy: boolean;
  onImport: () => void;
  onCancel: () => void;
}) {
  const ready = checked.filter((c) => c.row).length;
  const chapterName = new Map(chapters.map((c) => [c.id, c.name]));
  return (
    <Panel title={t('content.preview.title', { name })}>
      <div className="flex flex-wrap items-center gap-2 border-kiwi-border border-b p-3 text-sm">
        <span>{t('content.preview.summary', { ready, problems: checked.length - ready })}</span>
        <span className="ml-auto flex gap-2">
          <button type="button" className={LIGHT_BUTTON} onClick={onCancel} disabled={busy}>
            {t('review.cancel')}
          </button>
          <button
            type="button"
            className={DARK_BUTTON}
            onClick={onImport}
            disabled={busy || ready === 0}
          >
            {t('content.preview.import', { count: ready })}
          </button>
        </span>
      </div>
      <p className="px-3 pt-2 text-kiwi-muted text-xs">{t('content.preview.note')}</p>
      <div className="overflow-x-auto p-3">
        <table className="w-full text-left text-[13px]">
          <thead className="text-kiwi-muted text-xs">
            <tr>
              <th className="py-1 pr-2 font-medium">{t('content.preview.row')}</th>
              <th className="py-1 pr-2 font-medium">{t('content.preview.question')}</th>
              <th className="py-1 pr-2 font-medium">{t('content.preview.answer')}</th>
              <th className="py-1 pr-2 font-medium">{t('content.preview.chapter')}</th>
              <th className="py-1 font-medium">{t('content.preview.status')}</th>
            </tr>
          </thead>
          <tbody>
            {checked.slice(0, SHOWN).map((c, i) => (
              <tr key={`${c.draft.line}-${i}`} className="border-kiwi-border border-t align-top">
                <td className="py-2 pr-2 text-kiwi-muted">{c.draft.line}</td>
                <td className="max-w-md py-2 pr-2">
                  <MathText text={c.draft.questionText.slice(0, 300)} className="line-clamp-3" />
                  <span className="text-kiwi-muted text-xs">
                    {t('content.preview.options', { count: c.draft.options.length })}
                  </span>
                </td>
                <td className="py-2 pr-2">
                  {c.row ? LETTERS[c.row.correctIndex] : c.draft.answer || '—'}
                </td>
                <td className="py-2 pr-2">
                  {c.row ? chapterName.get(c.row.chapterId) : c.draft.chapter || '—'}
                </td>
                <td className="py-2">
                  {c.problems.length === 0 ? (
                    <span className="text-emerald-700 dark:text-emerald-300">
                      {t('content.preview.ok')}
                    </span>
                  ) : (
                    <ul className="grid gap-0.5 text-rose-700 text-xs dark:text-rose-300">
                      {c.problems.map((p) => (
                        <li key={p}>{t(`content.problem.${p}`)}</li>
                      ))}
                    </ul>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {checked.length > SHOWN && (
          <p className="pt-2 text-kiwi-muted text-xs">
            {t('content.preview.more', { count: checked.length - SHOWN })}
          </p>
        )}
      </div>
    </Panel>
  );
}
