import { DEFAULT_PLATFORM_BRANDING, LOGO_MAX_BYTES, LOGO_TYPES } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button, Field, QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { Card } from '../settings/card';
import {
  platformLogoUrl,
  usePlatformBranding,
  usePlatformBrandingQuery,
} from '../shell/use-platform-branding';
import {
  useRemovePlatformLogo,
  useSavePlatformBranding,
  useUploadPlatformLogo,
} from './use-platform-settings';

interface Draft {
  name: string;
  tagline: string;
  supportEmail: string;
  primaryColor: string;
  accentColor: string;
}

const DEFAULT_DRAFT: Draft = {
  ...DEFAULT_PLATFORM_BRANDING,
  tagline: DEFAULT_PLATFORM_BRANDING.tagline,
  supportEmail: DEFAULT_PLATFORM_BRANDING.supportEmail,
};

/** Admin → Branding: KiwiTeach's own name, logo and colours, as the old Platform branding page. */
export function AdminBranding() {
  const query = usePlatformBrandingQuery();
  if (query.isPending) return <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>;
  return <BrandingForm />;
}

function BrandingForm() {
  const current = usePlatformBranding();
  const [draft, setDraft] = useState<Draft>(() => ({
    name: current.name,
    tagline: current.tagline ?? '',
    supportEmail: current.supportEmail ?? '',
    primaryColor: current.primaryColor,
    accentColor: current.accentColor,
  }));
  const save = useSavePlatformBranding();
  const upload = useUploadPlatformLogo();
  const remove = useRemovePlatformLogo();
  const [tooBig, setTooBig] = useState(false);
  const failure = save.error ?? upload.error ?? remove.error;
  const patch = (key: keyof Draft, value: string) => {
    save.reset();
    setDraft((d) => ({ ...d, [key]: value }));
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate({
      name: draft.name,
      tagline: draft.tagline.trim() || null,
      supportEmail: draft.supportEmail.trim() || null,
      primaryColor: draft.primaryColor,
      accentColor: draft.accentColor,
    });
  }

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <Card title={t('platform.branding.title')}>
        <p className="text-kiwi-muted text-sm">{t('platform.branding.hint')}</p>
        <form onSubmit={submit} className="grid gap-3">
          <Field
            label={t('platform.name')}
            value={draft.name}
            maxLength={60}
            required
            onChange={(e) => patch('name', e.target.value)}
          />
          <Field
            label={t('platform.tagline')}
            value={draft.tagline}
            maxLength={120}
            onChange={(e) => patch('tagline', e.target.value)}
          />
          <Field
            label={t('platform.supportEmail')}
            type="email"
            value={draft.supportEmail}
            maxLength={254}
            onChange={(e) => patch('supportEmail', e.target.value)}
          />
          <div className="flex flex-wrap gap-4">
            <ColorField
              label={t('platform.primary')}
              value={draft.primaryColor}
              onChange={(v) => patch('primaryColor', v)}
            />
            <ColorField
              label={t('platform.accent')}
              value={draft.accentColor}
              onChange={(v) => patch('accentColor', v)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={save.isPending || !draft.name.trim()}>
              {t('platform.save')}
            </Button>
            <QuietButton type="button" onClick={() => setDraft(DEFAULT_DRAFT)}>
              {t('platform.reset')}
            </QuietButton>
            {save.isSuccess && (
              <span role="status" className="text-kiwi-muted text-sm">
                {t('platform.saved')}
              </span>
            )}
          </div>
        </form>
        <div className="grid gap-2 border-kiwi-border border-t pt-3">
          <h3 className="font-medium text-sm">{t('platform.logo')}</h3>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-sm">
              <span className="rounded-lg border border-kiwi-border px-3 py-2 hover:bg-kiwi-hover">
                {t(current.logoVersion ? 'platform.replaceLogo' : 'platform.uploadLogo')}
              </span>
              <input
                type="file"
                accept={LOGO_TYPES.join(',')}
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  setTooBig(file.size > LOGO_MAX_BYTES);
                  if (file.size <= LOGO_MAX_BYTES) upload.mutate(file);
                }}
              />
            </label>
            {current.logoVersion && (
              <QuietButton onClick={() => remove.mutate()}>{t('platform.removeLogo')}</QuietButton>
            )}
          </div>
          <p className="text-kiwi-muted text-xs">{t('platform.logoHint')}</p>
        </div>
        {(failure || tooBig) && (
          <p role="alert" className="text-kiwi-danger text-sm">
            {tooBig ? t('error.logo_size') : failureText(failure)}
          </p>
        )}
      </Card>
      <Preview draft={draft} logoVersion={current.logoVersion} />
    </div>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value.toLowerCase())}
        className="h-9 w-12 cursor-pointer rounded border border-kiwi-border bg-transparent"
      />
      <span className="grid">
        <span className="font-medium">{label}</span>
        <span className="font-mono text-kiwi-muted text-xs">{value}</span>
      </span>
    </label>
  );
}

/** The old page's live preview: a small sidebar and card in the form's colours. */
function Preview({ draft, logoVersion }: { draft: Draft; logoVersion: string | null }) {
  return (
    <section className="grid content-start gap-2 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4">
      <h2 className="font-semibold text-kiwi-muted text-xs uppercase tracking-wider">
        {t('platform.preview')}
      </h2>
      <p className="text-kiwi-muted text-xs">{t('platform.previewHint')}</p>
      <div className="flex min-h-48 overflow-hidden rounded-xl border border-kiwi-border bg-kiwi-bg">
        <div className="flex w-24 shrink-0 flex-col gap-1 bg-kiwi-sidebar p-2">
          <div className="mb-1 flex items-center gap-1.5">
            {logoVersion ? (
              <img
                src={platformLogoUrl(logoVersion)}
                alt=""
                className="size-6 rounded bg-white object-contain"
              />
            ) : (
              <span
                className="flex size-6 items-center justify-center rounded font-semibold text-[10px] text-white"
                style={{ backgroundColor: draft.primaryColor }}
              >
                {draft.name.slice(0, 1).toUpperCase()}
              </span>
            )}
            <span className="truncate font-semibold text-[10px]">{draft.name}</span>
          </div>
          <span
            className="rounded-md px-2 py-1 font-semibold text-[10px] text-white"
            style={{ backgroundColor: draft.primaryColor }}
          >
            {t('platform.previewActive')}
          </span>
          <span className="px-2 py-1 text-[10px] text-kiwi-muted">{t('platform.previewItem')}</span>
        </div>
        <div className="min-w-0 flex-1 p-3">
          <div className="rounded-lg border border-kiwi-border bg-kiwi-surface p-3">
            <p className="font-bold text-[11px]">{draft.name}</p>
            {draft.tagline && <p className="text-[10px] text-kiwi-muted">{draft.tagline}</p>}
            <p className="mt-1 text-[10px] text-kiwi-muted">{t('platform.previewBody')}</p>
            <span
              className="mt-2 inline-block rounded-md px-2 py-1 font-medium text-[10px] text-white"
              style={{ backgroundColor: draft.accentColor }}
            >
              {t('platform.previewButton')}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
