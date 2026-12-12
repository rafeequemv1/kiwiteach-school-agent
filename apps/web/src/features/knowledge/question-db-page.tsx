import type { LucideIcon } from 'lucide-react';
import { Anvil, ListChecks, SquareTerminal } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { useSyllabus } from '../question-bank/tools/use-content';
import { Card } from '../settings/card';
import { DraftsPanel } from './drafts-panel';
import { GenerateForm } from './generate-form';
import { PromptSetsPanel } from './prompt-sets-panel';
import { BOX, MUTED } from './ui';
import { useBases } from './use-knowledge';

const TABS = ['forge', 'drafts', 'prompts'] as const;
type Tab = (typeof TABS)[number];
const ICONS: Record<Tab, LucideIcon> = {
  forge: Anvil,
  drafts: ListChecks,
  prompts: SquareTerminal,
};

/**
 * Admin → Question DB (the old Question DB forge, Batch Forge and prompt
 * studio): generate draft questions from the chapters' knowledge, review the
 * drafts, and keep the generation prompt sets.
 */
export function AdminQuestionDb() {
  const bases = useBases();
  const [kbId, setKbId] = useState('');
  const [tab, setTab] = useState<Tab>('forge');
  const [jobId, setJobId] = useState<string | undefined>();
  const current = kbId || bases.data?.bases[0]?.id || '';
  const syllabus = useSyllabus(current || null);
  return (
    <div className="grid min-w-0 gap-4">
      <div className="-mx-4 -mt-4 flex min-h-10 flex-wrap items-center gap-2 border-kiwi-border border-b bg-kiwi-surface px-2 py-1 md:-mx-5 md:-mt-5">
        <div
          role="tablist"
          aria-label={t('adminUi.qdb.work')}
          className="flex items-center gap-0.5"
        >
          <span className="mr-1 hidden font-medium text-[9px] text-kiwi-faint uppercase tracking-wide sm:inline">
            {t('adminUi.qdb.work')}
          </span>
          {TABS.map((k) => {
            const Icon = ICONS[k];
            return (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className="inline-flex h-8 items-center gap-1 rounded px-2 font-medium text-[11px] text-kiwi-text-2 hover:bg-kiwi-hover aria-selected:bg-amber-50 aria-selected:text-kiwi-text aria-selected:ring-1 aria-selected:ring-amber-200 dark:aria-selected:bg-amber-400/10 dark:aria-selected:ring-amber-400/30"
              >
                <Icon aria-hidden="true" className="size-[15px]" />
                {t(`qdb.tab.${k}`)}
              </button>
            );
          })}
        </div>
        <span className="h-4 w-px shrink-0 bg-kiwi-border" aria-hidden="true" />
        <div className="ml-auto flex min-w-0 items-center gap-1.5">
          <span className="hidden font-medium text-[9px] text-kiwi-faint uppercase tracking-wide sm:inline">
            {t('qdb.collection')}
          </span>
          <select
            aria-label={t('qdb.collection')}
            className={`${BOX} h-8 w-60 max-w-full text-[12px]`}
            value={current}
            onChange={(e) => {
              setKbId(e.target.value);
              setJobId(undefined);
            }}
          >
            {bases.data?.bases.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {bases.data && !current && <p className={MUTED}>{t('kb.none')}</p>}
      {current && tab === 'forge' && (
        <Card title={t('qdb.forge')}>
          <p className={MUTED}>{t('qdb.forgeHint')}</p>
          <GenerateForm
            key={current}
            kbId={current}
            chapters={syllabus.data?.chapters ?? []}
            onReview={(id) => {
              setJobId(id);
              setTab('drafts');
            }}
          />
        </Card>
      )}
      {current && tab === 'drafts' && (
        <Card title={t('drafts.title')}>
          <DraftsPanel kbId={current} jobId={jobId} onClearJob={() => setJobId(undefined)} />
        </Card>
      )}
      {current && tab === 'prompts' && (
        <Card title={t('qdb.tab.prompts')}>
          <PromptSetsPanel kbId={current} />
        </Card>
      )}
    </div>
  );
}
