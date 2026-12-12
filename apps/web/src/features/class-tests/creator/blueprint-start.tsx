import type { BankChaptersResponse, Blueprint, ExpandBlueprintResponse } from '@kiwiteach/shared';
import { useState } from 'react';
import type * as z from 'zod';
import { t } from '../../../i18n';
import { QuietButton } from '../../../ui';
import { SELECT } from '../../question-bank/chapter-picker';
import { failureText } from '../../review/errors';
import { useBlueprints, useExpandBlueprint } from '../use-blueprints';

type Bank = z.infer<typeof BankChaptersResponse>;
export type BlueprintPlan = z.infer<typeof ExpandBlueprintResponse> & {
  blueprint: z.infer<typeof Blueprint>;
};

/** "Start from blueprint": a KiwiTeach exam pattern turned into chapter counts for a set. */
export function BlueprintStart({
  schoolId,
  bank,
  onApply,
}: {
  schoolId: string;
  bank: Bank;
  onApply: (plan: BlueprintPlan) => void;
}) {
  const blueprints = useBlueprints();
  const expand = useExpandBlueprint(schoolId);
  const [blueprintId, setBlueprintId] = useState('');
  const [collectionId, setCollectionId] = useState(bank.collections[0]?.id ?? '');
  const list = blueprints.data?.blueprints ?? [];
  const chosen = list.find((b) => b.id === blueprintId);

  if (blueprints.isSuccess && list.length === 0) return null;
  return (
    <section
      aria-label={t('blueprint.start')}
      className="grid gap-2 rounded-xl border border-kiwi-border bg-kiwi-surface-muted p-3"
    >
      <p className="font-semibold text-xs">{t('blueprint.start')}</p>
      <select
        aria-label={t('blueprint.pick')}
        value={blueprintId}
        onChange={(e) => setBlueprintId(e.target.value)}
        className={`${SELECT} w-full`}
      >
        <option value="">{t('blueprint.pick')}</option>
        {list.map((b) => (
          <option key={b.id} value={b.id}>
            {t('blueprint.option', { name: b.name, count: b.totalQuestions })}
          </option>
        ))}
      </select>
      {chosen?.description && <p className="text-[11px] text-kiwi-muted">{chosen.description}</p>}
      {bank.collections.length > 1 && (
        <select
          aria-label={t('bank.collection')}
          value={collectionId}
          onChange={(e) => setCollectionId(e.target.value)}
          className={`${SELECT} w-full`}
        >
          {bank.collections.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      )}
      <QuietButton
        type="button"
        className="justify-self-start border border-kiwi-border bg-kiwi-surface"
        disabled={!chosen || expand.isPending}
        onClick={() =>
          chosen &&
          expand.mutate(
            { blueprintId: chosen.id, collectionId },
            { onSuccess: (data) => onApply({ ...data, blueprint: chosen }) },
          )
        }
      >
        {expand.isPending ? t('blueprint.applying') : t('blueprint.apply')}
      </QuietButton>
      {expand.error && (
        <p role="alert" className="text-rose-600 text-xs">
          {failureText(expand.error)}
        </p>
      )}
    </section>
  );
}
