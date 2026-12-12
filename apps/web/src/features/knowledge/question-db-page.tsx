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
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={t('qdb.collection')}
          className={`${BOX} w-72 max-w-full`}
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
        <div role="tablist" className="flex gap-1">
          {TABS.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className="rounded-lg px-3 py-1.5 text-sm hover:bg-kiwi-hover aria-selected:bg-kiwi-hover aria-selected:font-medium"
            >
              {t(`qdb.tab.${k}`)}
            </button>
          ))}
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
