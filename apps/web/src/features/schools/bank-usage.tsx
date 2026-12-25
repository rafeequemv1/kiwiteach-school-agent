import type { BankCount } from '@kiwiteach/shared';
import { t } from '../../i18n';
import { Button } from '../../ui';
import { Panel } from '../../workspace';
import { useBankUsage } from '../question-bank/use-usage';
import { UsesTable } from '../question-bank/uses-table';

const n = (value: number) => value.toLocaleString('en-IN');

/** Overview: how many questions the school's banks hold, how many were used, and where. */
export function BankUsage({ schoolId, title }: { schoolId: string; title: string }) {
  const usage = useBankUsage(schoolId);
  if (usage.isPending) {
    return (
      <Panel title={title}>
        <p className="p-4 text-kiwi-muted text-sm">{t('common.loading')}</p>
      </Panel>
    );
  }
  if (usage.isError) {
    return (
      <Panel title={title}>
        <div className="grid justify-items-start gap-3 p-4 text-sm">
          {t('usage.loadFailed')}
          <Button onClick={() => usage.refetch()}>{t('common.retry')}</Button>
        </div>
      </Panel>
    );
  }
  const { banks, recent } = usage.data;
  const sum = (key: 'total' | 'used' | 'mine') => banks.reduce((s, b) => s + b[key], 0);
  const all: BankCount = {
    name: t('usage.all'),
    total: sum('total'),
    used: sum('used'),
    mine: sum('mine'),
  };
  return (
    <Panel title={title}>
      <ul className="grid gap-px border-kiwi-border border-b bg-kiwi-border sm:grid-cols-2 lg:grid-cols-3">
        {(banks.length > 1 ? [all, ...banks] : banks).map((b) => (
          <Bank key={b.name} bank={b} />
        ))}
      </ul>
      <h3 className="px-4 pt-3 pb-1 font-semibold text-[13px] text-kiwi-text">
        {t('usage.where')}
      </h3>
      {recent.length === 0 ? (
        <p className="px-4 pb-4 text-kiwi-muted text-sm">{t('usage.none')}</p>
      ) : (
        <div className="max-h-80 overflow-y-auto px-1 pb-2">
          <UsesTable uses={recent} />
        </div>
      )}
    </Panel>
  );
}

function Bank({ bank: b }: { bank: BankCount }) {
  const share = b.total > 0 ? (b.used / b.total) * 100 : 0;
  return (
    <li className="bg-kiwi-surface p-4">
      <p className="font-semibold text-[13px] text-kiwi-text">{b.name}</p>
      <p className="mt-1">
        <span className="font-semibold text-2xl text-kiwi-text tabular-nums tracking-tight">
          {n(b.total)}
        </span>{' '}
        <span className="text-[12px] text-kiwi-muted">{t('usage.inBank')}</span>
      </p>
      <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-kiwi-hover">
        <div
          className="h-full rounded-full bg-brand-600"
          style={{ width: `${b.used > 0 ? Math.max(1, share) : 0}%` }}
        />
      </div>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-[11px] text-kiwi-muted">
        <Count label={t('usage.usedByYou')} value={b.mine} />
        <Count label={t('usage.usedBySchool')} value={b.used} />
        <Count label={t('usage.freshLeft')} value={b.total - b.used} />
      </dl>
    </li>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col">
      <dt className="order-2">{label}</dt>
      <dd className="font-semibold text-[14px] text-kiwi-text tabular-nums">{n(value)}</dd>
    </div>
  );
}
