import type { PaperBranding } from '@kiwiteach/shared';
import { useState } from 'react';
import { type MessageKey, t } from '../../i18n';
import { Button, Field } from '../../ui';
import { usePaperSettings, useSetPaperSettings } from '../class-tests/print/use-paper';
import { failureText } from '../review/errors';
import { Card } from './box';

const TOGGLES: { key: 'watermark' | 'onTest' | 'onKey' | 'onOmr'; label: MessageKey }[] = [
  { key: 'onTest', label: 'paper.onTest' },
  { key: 'onKey', label: 'paper.onKey' },
  { key: 'onOmr', label: 'paper.onOmr' },
  { key: 'watermark', label: 'paper.watermark' },
];

/** The school's logo and footer on printed papers (the old app's "On exports" toggles). */
export function PaperBrandingCard({ schoolId }: { schoolId: string }) {
  const settings = usePaperSettings(schoolId);
  if (!settings.data) {
    return (
      <Card title={t('paper.branding')}>
        <p className="text-kiwi-muted text-sm">
          {settings.isError ? failureText(settings.error) : t('common.loading')}
        </p>
      </Card>
    );
  }
  return <BrandingForm schoolId={schoolId} initial={settings.data.branding} />;
}

function BrandingForm({ schoolId, initial }: { schoolId: string; initial: PaperBranding }) {
  const [draft, setDraft] = useState(initial);
  const save = useSetPaperSettings(schoolId);
  const changed = JSON.stringify(draft) !== JSON.stringify(initial);
  return (
    <Card title={t('paper.branding')}>
      <Field
        label={t('paper.footerText')}
        hint={t('paper.footerHint')}
        maxLength={200}
        value={draft.footerText}
        onChange={(e) => setDraft({ ...draft, footerText: e.target.value })}
      />
      <div className="grid gap-2 sm:grid-cols-2">
        {TOGGLES.map(({ key, label }) => (
          <label
            key={key}
            className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-kiwi-border bg-kiwi-surface-muted px-3 py-2.5"
          >
            <span className="grid">
              <span className="font-medium text-[13px]">{t(label)}</span>
              {key === 'watermark' && (
                <span className="text-kiwi-muted text-xs">{t('paper.watermarkHint')}</span>
              )}
            </span>
            <input
              type="checkbox"
              checked={draft[key]}
              onChange={(e) => setDraft({ ...draft, [key]: e.target.checked })}
            />
          </label>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <Button
          disabled={!changed || save.isPending}
          onClick={() =>
            save.mutate({ branding: { ...draft, footerText: draft.footerText.trim() } })
          }
        >
          {t('settings.save')}
        </Button>
        {save.isSuccess && !changed && (
          <span role="status" className="text-kiwi-muted text-sm">
            {t('paper.brandingSaved')}
          </span>
        )}
      </div>
      {save.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(save.error)}
        </p>
      )}
    </Card>
  );
}
