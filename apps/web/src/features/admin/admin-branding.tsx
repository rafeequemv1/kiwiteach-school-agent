import { DEFAULT_PLATFORM_BRANDING, LOGO_MAX_BYTES, LOGO_TYPES } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Field, QuietButton } from '../../ui';
import { failureText } from '../review/errors';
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
    <div className="flex min-w-0 flex-col gap-4 md:flex-row md:gap-6">
      <form onSubmit={submit} className="min-w-0 flex-1 space-y-6 md:max-w-xl">
        <p className="text-[12px] text-kiwi-muted">{t('platform.branding.hint')}</p>
        <section className={SECTION}>
          <h2 className="font-semibold text-kiwi-text text-sm">{t('adminUi.branding.product')}</h2>
          <p className="mt-1 text-[12px] text-kiwi-muted">{t('adminUi.branding.productHint')}</p>
          <div className="mt-4 grid gap-3">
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
          </div>
        </section>
        <section className={SECTION}>
          <h2 className="font-semibold text-kiwi-text text-sm">{t('adminUi.branding.colors')}</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ColorField
              key={`p${draft.primaryColor === DEFAULT_DRAFT.primaryColor}`}
              label={t('platform.primary')}
              value={draft.primaryColor}
              onChange={(v) => patch('primaryColor', v)}
            />
            <ColorField
              key={`a${draft.accentColor === DEFAULT_DRAFT.accentColor}`}
              label={t('platform.accent')}
              value={draft.accentColor}
              onChange={(v) => patch('accentColor', v)}
            />
          </div>
        </section>
        <section className={SECTION}>
          <h2 className="font-semibold text-kiwi-text text-sm">{t('platform.logo')}</h2>
          <p className="mt-1 text-[12px] text-kiwi-muted">{t('platform.logoHint')}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-sm">
              <span className="rounded-xl border border-kiwi-border px-4 py-2 hover:bg-kiwi-hover">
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
              <QuietButton type="button" onClick={() => remove.mutate()}>
                {t('platform.removeLogo')}
              </QuietButton>
            )}
          </div>
        </section>
        <div className="flex flex-wrap items-center gap-2 pb-4">
          <button
            type="submit"
            className="rounded-xl bg-zinc-900 px-5 py-2.5 font-semibold text-sm text-white shadow-sm hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900"
            disabled={save.isPending || !draft.name.trim()}
          >
            {t('platform.save')}
          </button>
          <button
            type="button"
            className="rounded-xl border border-kiwi-border bg-kiwi-surface px-4 py-2.5 font-medium text-kiwi-text-2 text-sm hover:bg-kiwi-hover"
            onClick={() => setDraft(DEFAULT_DRAFT)}
          >
            {t('platform.reset')}
          </button>
          {save.isSuccess && (
            <span role="status" className="text-kiwi-muted text-sm">
              {t('platform.saved')}
            </span>
          )}
        </div>
        {(failure || tooBig) && (
          <p role="alert" className="text-kiwi-danger text-sm">
            {tooBig ? t('error.logo_size') : failureText(failure)}
          </p>
        )}
      </form>
      <div className="w-full shrink-0 space-y-4 md:w-[340px] lg:sticky lg:top-0 lg:self-start">
        <Preview draft={draft} logoVersion={current.logoVersion} />
        <TokenMap draft={draft} />
      </div>
    </div>
  );
}

const SECTION = 'rounded-2xl border border-kiwi-border bg-kiwi-surface p-5 shadow-sm';

/** The old page's token map: each colour in use, with its swatch and hex. */
function TokenMap({ draft }: { draft: Draft }) {
  const rows = [
    { key: 'primary', label: t('adminUi.branding.tokenPrimary'), hex: draft.primaryColor },
    { key: 'accent', label: t('adminUi.branding.tokenAccent'), hex: draft.accentColor },
  ];
  return (
    <section className="rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 shadow-sm">
      <h2 className="font-semibold text-kiwi-muted text-xs uppercase tracking-wider">
        {t('adminUi.branding.tokens')}
      </h2>
      <ul className="mt-3 space-y-2 text-[11px]">
        {rows.map((r) => (
          <li
            key={r.key}
            className="flex items-center justify-between gap-2 border-kiwi-border border-b pb-2 last:border-0"
          >
            <span className="min-w-0 flex-1 text-kiwi-muted">{r.label}</span>
            <span className="flex items-center gap-2 font-mono text-kiwi-text">
              <span
                className="size-5 shrink-0 rounded border border-kiwi-border"
                style={{ backgroundColor: r.hex }}
              />
              {r.hex}
            </span>
          </li>
        ))}
      </ul>
    </section>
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
  const [text, setText] = useState(value);
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex items-center justify-between gap-2">
        <span className="font-semibold text-[12px] text-kiwi-text">{label}</span>
        <input
          type="color"
          value={value}
          onChange={(e) => {
            const v = e.target.value.toLowerCase();
            setText(v);
            onChange(v);
          }}
          className="h-8 w-10 cursor-pointer rounded border border-kiwi-border bg-kiwi-surface p-0.5"
        />
      </label>
      <input
        type="text"
        aria-label={t('adminUi.branding.hex', { label })}
        value={text}
        spellCheck={false}
        placeholder="#000000"
        onChange={(e) => {
          const v = e.target.value.trim();
          setText(v);
          if (/^#[0-9a-fA-F]{6}$/.test(v)) onChange(v.toLowerCase());
        }}
        className="rounded-lg border border-kiwi-border bg-kiwi-surface px-3 py-2 font-mono text-[12px] text-kiwi-text outline-none focus:border-kiwi-border-strong"
      />
    </div>
  );
}

/** The old page's live preview: a small sidebar and card in the form's colours. */
function Preview({ draft, logoVersion }: { draft: Draft; logoVersion: string | null }) {
  return (
    <section className="grid content-start gap-2 rounded-2xl border border-kiwi-border bg-kiwi-surface p-4 shadow-sm">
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
