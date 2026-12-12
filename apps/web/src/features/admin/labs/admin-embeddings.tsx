import { EMBEDDING_SOURCES, type EmbeddingSource } from '@kiwiteach/shared';
import { useState } from 'react';
import { t } from '../../../i18n';
import { LIGHT_BUTTON } from '../../../workspace';
import { SELECT } from '../../question-bank/chapter-picker';
import { failureText } from '../../review/errors';
import { Card } from '../../settings/card';
import { type ColourBy, ScatterPlot } from './scatter-plot';
import { ScopePicker, useScope } from './scope-picker';
import { SimilarPanel } from './similar-panel';
import { useBackfill, useEmbeddingMap, useEmbeddingStats, useNearDuplicates } from './use-labs';

/**
 * Admin → Embeddings: how much of each bank is embedded (and a backfill that
 * runs batch after batch while the page is open), find similar, near
 * duplicates in a chapter and a map of a subject's questions.
 */
export function AdminEmbeddings() {
  const [similarTo, setSimilarTo] = useState<{ id: string; source: EmbeddingSource } | null>(null);
  return (
    <div className="grid min-w-0 gap-4">
      <Coverage />
      <NearDuplicates onSimilar={(id) => setSimilarTo({ id, source: 'bank' })} />
      <SimilarPanel key={similarTo?.id ?? ''} initial={similarTo} />
      <MapCard />
    </div>
  );
}

function Coverage() {
  const stats = useEmbeddingStats();
  return (
    <Card title={t('labs.coverage.title')}>
      {stats.isPending ? (
        <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>
      ) : stats.isError ? (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(stats.error)}
        </p>
      ) : (
        <>
          <p className="text-kiwi-muted text-xs">
            {t('labs.coverage.model', { model: stats.data.model, dims: stats.data.dims })}
          </p>
          <ul className="grid gap-3">
            {EMBEDDING_SOURCES.map((s) => {
              const row = stats.data.sources.find((r) => r.source === s);
              return row ? (
                <SourceRow key={s} source={s} total={row.total} embedded={row.embedded} />
              ) : null;
            })}
          </ul>
        </>
      )}
    </Card>
  );
}

function SourceRow({
  source,
  total,
  embedded,
}: {
  source: EmbeddingSource;
  total: number;
  embedded: number;
}) {
  const run = useBackfill(source);
  const share = total > 0 ? embedded / total : 1;
  return (
    <li className="grid gap-1.5">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">{t(`labs.source.${source}`)}</span>
        <span className="text-kiwi-muted">
          {t('labs.coverage.count', { embedded, total, percent: Math.round(share * 100) })}
        </span>
        <span className="ml-auto">
          {run.running ? (
            <button type="button" className={LIGHT_BUTTON} onClick={run.stop}>
              {t('labs.coverage.stop')}
            </button>
          ) : (
            <button
              type="button"
              className={LIGHT_BUTTON}
              disabled={embedded >= total}
              onClick={run.start}
            >
              {t('labs.coverage.run')}
            </button>
          )}
        </span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-kiwi-surface-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={embedded}
        aria-label={t(`labs.source.${source}`)}
      >
        <div className="h-full rounded-full bg-[#257de0]" style={{ width: `${share * 100}%` }} />
      </div>
      {run.running && (
        <p className="text-kiwi-muted text-xs">
          {t('labs.coverage.running', { left: run.remaining ?? total - embedded })}
        </p>
      )}
      {run.error != null && (
        <p role="alert" className="text-kiwi-danger text-xs">
          {failureText(run.error)}
        </p>
      )}
    </li>
  );
}

const THRESHOLDS = [0.98, 0.95, 0.92, 0.88, 0.85];

function NearDuplicates({ onSimilar }: { onSimilar: (id: string) => void }) {
  const [scope, setScope] = useScope();
  const [threshold, setThreshold] = useState(0.92);
  const dupes = useNearDuplicates(scope.chapterId, threshold);
  return (
    <Card title={t('labs.dupes.title')}>
      <div className="flex flex-wrap items-center gap-2">
        <ScopePicker scope={scope} onChange={setScope} />
        <select
          aria-label={t('labs.dupes.threshold')}
          className={`${SELECT} w-auto`}
          value={threshold}
          onChange={(e) => setThreshold(Number(e.target.value))}
        >
          {THRESHOLDS.map((v) => (
            <option key={v} value={v}>
              {t('labs.dupes.atLeast', { value: v })}
            </option>
          ))}
        </select>
      </div>
      {dupes.isError && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(dupes.error)}
        </p>
      )}
      {dupes.data && (
        <>
          <p className="text-kiwi-muted text-xs">
            {t('labs.dupes.summary', {
              pairs: dupes.data.pairs.length,
              scanned: dupes.data.scanned,
              missing: dupes.data.missing,
            })}
          </p>
          <ul className="grid gap-2">
            {dupes.data.pairs.map((p) => (
              <li
                key={`${p.a.id}:${p.b.id}`}
                className="grid gap-2 rounded-md border border-kiwi-border p-3 text-sm"
              >
                <span className="font-medium text-kiwi-muted text-xs">
                  {t('labs.similarity', { value: p.score.toFixed(3) })}
                </span>
                {[p.a, p.b].map((q) => (
                  <div key={q.id} className="flex items-start gap-2">
                    <p className="line-clamp-3 min-w-0 flex-1">{q.questionText}</p>
                    <button type="button" className={LIGHT_BUTTON} onClick={() => onSimilar(q.id)}>
                      {t('labs.similar.find')}
                    </button>
                  </div>
                ))}
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

function MapCard() {
  const [scope, setScope] = useScope();
  const [colourBy, setColourBy] = useState<ColourBy>('chapter');
  const map = useEmbeddingMap(scope.kbId, scope.subjectName);
  return (
    <Card title={t('labs.map.title')}>
      <div className="flex flex-wrap items-center gap-2">
        <ScopePicker scope={scope} onChange={setScope} chapter={false} />
        <select
          aria-label={t('labs.map.colourBy')}
          className={`${SELECT} w-auto`}
          value={colourBy}
          onChange={(e) => setColourBy(e.target.value as ColourBy)}
        >
          <option value="chapter">{t('labs.map.byChapter')}</option>
          <option value="difficulty">{t('labs.map.byDifficulty')}</option>
        </select>
      </div>
      {map.isPending && scope.subjectName !== null && (
        <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>
      )}
      {map.isError && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(map.error)}
        </p>
      )}
      {map.data &&
        (map.data.points.length < 3 ? (
          <p className="text-kiwi-muted text-sm">{t('labs.map.empty')}</p>
        ) : (
          <>
            <ScatterPlot points={map.data.points} colourBy={colourBy} />
            <p className="text-kiwi-muted text-xs">
              {t('labs.map.explained', {
                count: map.data.points.length,
                percent: Math.round(map.data.explained * 100),
              })}
            </p>
          </>
        ))}
    </Card>
  );
}
