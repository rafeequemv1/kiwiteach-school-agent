import type { DbMapResponse } from '@kiwiteach/shared';
import type * as z from 'zod';
import { type MessageKey, t } from '../../i18n';
import { failureText } from '../review/errors';
import { AI_FLOW, JOURNEYS, PLATFORM } from './arch-diagrams';
import { FlowDiagram } from './flow-diagram';
import { Panel } from './lab-ui';
import { useDbMap } from './use-labs';

type Table = z.infer<typeof DbMapResponse>['tables'][number];
const ORDER: Table['access'][] = ['school', 'user', 'shared', 'platform', 'unreachable'];

/**
 * Admin → App architecture: how KiwiTeach is put together on Cloudflare,
 * drawn as inline SVG, and a database map read live from packages/db (its
 * table list and tenant guard rules), so it is never out of date.
 */
export function Architecture() {
  return (
    <div className="grid min-w-0 gap-5">
      <p className="text-kiwi-muted text-sm">{t('arch.intro')}</p>
      <Panel title={t('arch.platform')}>
        <FlowDiagram title="arch.platform" {...PLATFORM} />
      </Panel>
      <Panel title={t('arch.aiFlow')}>
        <FlowDiagram title="arch.aiFlow" {...AI_FLOW} />
      </Panel>
      <Panel title={t('arch.journeys')}>
        <FlowDiagram title="arch.journeys" {...JOURNEYS} />
      </Panel>
      <DbMap />
    </div>
  );
}

function DbMap() {
  const map = useDbMap();
  const tables = map.data?.tables ?? [];
  return (
    <Panel title={t('arch.dbMap')}>
      {map.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(map.error)}
        </p>
      )}
      {map.data && (
        <p className="text-kiwi-muted text-sm">{t('arch.dbMapHint', { count: tables.length })}</p>
      )}
      {ORDER.map((access) => {
        const group = tables.filter((x) => x.access === access);
        if (group.length === 0) return null;
        return (
          <section key={access} className="grid gap-2">
            <h3 className="font-medium text-sm">
              {t(`arch.access.${access}` as MessageKey)} ({group.length})
            </h3>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-2">
              {group.map((table) => (
                <li
                  key={table.name}
                  className="min-w-0 rounded-lg border border-kiwi-border bg-kiwi-surface-muted p-2"
                >
                  <p className="flex flex-wrap items-baseline gap-x-2 font-mono font-semibold text-xs">
                    {table.name}
                    {table.operatorReads && access !== 'shared' && (
                      <span className="font-normal font-sans text-[10px] text-kiwi-muted">
                        {t('arch.operatorReads')}
                      </span>
                    )}
                  </p>
                  <p className="mt-1 break-words font-mono text-[10px] text-kiwi-muted leading-snug">
                    {table.columns.join(', ')}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </Panel>
  );
}
