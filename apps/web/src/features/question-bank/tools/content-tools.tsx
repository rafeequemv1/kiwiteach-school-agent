import { useState } from 'react';
import { t } from '../../../i18n';
import { Button, CenteredMessage } from '../../../ui';
import { SELECT } from '../chapter-picker';
import { MaterialsPanel } from '../materials/materials-panel';
import { ReferencesPanel } from '../references/references-panel';
import { DuplicatesPanel } from './duplicates-panel';
import { ImportPanel } from './import-panel';
import { PyqPanel } from './pyq-panel';
import { RetiredPanel } from './retired-panel';
import { SyllabusPanel } from './syllabus-panel';
import { useCollections } from './use-content';

const TOOLS = [
  'import',
  'duplicates',
  'retired',
  'syllabus',
  'pyq',
  'materials',
  'references',
] as const;
/** Tools that are not about one collection. */
const GLOBAL: Tool[] = ['pyq', 'references'];
type Tool = (typeof TOOLS)[number];

/**
 * KiwiTeach operators' content tools (decision 0016), as in the old admin
 * console's Question DB, PYQ and Syllabus pages: one collection at a time.
 */
export function ContentTools() {
  const collections = useCollections();
  const [tool, setTool] = useState<Tool>('import');
  const [picked, setPicked] = useState<string | null>(null);

  if (collections.isPending) return <CenteredMessage>{t('common.loading')}</CenteredMessage>;
  if (collections.isError) {
    return (
      <CenteredMessage>
        <span className="grid justify-items-center gap-3">
          {t('admin.loadFailed')}
          <Button onClick={() => collections.refetch()}>{t('common.retry')}</Button>
        </span>
      </CenteredMessage>
    );
  }
  const list = collections.data.collections;
  const kbId = picked ?? list[0]?.id ?? null;

  return (
    <div className="mx-auto grid w-full max-w-5xl grid-cols-[minmax(0,1fr)] gap-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <nav aria-label={t('content.tools')} className="flex flex-wrap gap-1">
          {TOOLS.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={tool === item}
              onClick={() => setTool(item)}
              className={`rounded-md border px-3 py-1.5 text-[12.5px] ${
                tool === item
                  ? 'border-zinc-900 bg-zinc-900 font-medium text-white dark:border-white dark:bg-white dark:text-zinc-900'
                  : 'border-kiwi-border bg-kiwi-surface text-kiwi-text-2 hover:bg-kiwi-hover'
              }`}
            >
              {t(`content.tool.${item}`)}
            </button>
          ))}
        </nav>
        {!GLOBAL.includes(tool) && (
          <label className="ml-auto flex items-center gap-2 text-kiwi-muted text-xs">
            {t('content.collection')}
            <select
              className={`${SELECT} w-auto max-w-full`}
              value={kbId ?? ''}
              onChange={(e) => setPicked(e.target.value)}
            >
              {list.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {tool === 'pyq' ? (
        <PyqPanel />
      ) : tool === 'references' ? (
        <ReferencesPanel />
      ) : !kbId ? (
        <p className="py-10 text-center text-kiwi-muted text-sm">{t('content.noCollections')}</p>
      ) : (
        <>
          {tool === 'import' && <ImportPanel key={kbId} kbId={kbId} />}
          {tool === 'duplicates' && <DuplicatesPanel key={kbId} kbId={kbId} />}
          {tool === 'retired' && <RetiredPanel key={kbId} kbId={kbId} />}
          {tool === 'syllabus' && <SyllabusPanel key={kbId} kbId={kbId} />}
          {tool === 'materials' && <MaterialsPanel key={kbId} kbId={kbId} />}
        </>
      )}
    </div>
  );
}
