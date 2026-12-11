import { LOGO_MAX_BYTES, LOGO_TYPES, type ResponseOf, type routes } from '@kiwiteach/shared';
import { type FormEvent, useState } from 'react';
import { t } from '../../i18n';
import { Button, Field, QuietButton } from '../../ui';
import { failureText } from '../review/errors';
import { ConfirmButton } from '../students/confirm-button';
import { Card } from './card';
import {
  logoUrl,
  useDeleteSchool,
  useRemoveLogo,
  useSetBranding,
  useUploadLogo,
} from './use-settings-extras';

type School = ResponseOf<typeof routes.me>['schools'][number];

const DEFAULT_COLOR = '#22a06b';

/** The school's colour and logo, shown in the sidebar for everyone in the school. */
export function SchoolBranding({ school }: { school: School }) {
  const [color, setColor] = useState(school.brandColor ?? DEFAULT_COLOR);
  const brand = useSetBranding(school.id);
  const upload = useUploadLogo(school.id);
  const remove = useRemoveLogo(school.id);
  const [tooBig, setTooBig] = useState(false);
  const failure = brand.error ?? upload.error ?? remove.error;

  return (
    <Card title={t('settings.branding')}>
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-kiwi-border bg-white">
          {school.logoVersion ? (
            <img
              src={logoUrl(school.id, school.logoVersion)}
              alt=""
              className="size-full object-contain"
            />
          ) : (
            <span
              className="flex size-full items-center justify-center font-semibold text-2xl text-white"
              style={{ backgroundColor: color }}
            >
              {school.name.slice(0, 1).toUpperCase()}
            </span>
          )}
        </span>
        <div className="grid gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-sm">
            <span className="rounded-lg border border-kiwi-border px-3 py-2 hover:bg-kiwi-hover">
              {t(school.logoVersion ? 'settings.replaceLogo' : 'settings.uploadLogo')}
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
          {school.logoVersion && (
            <QuietButton className="justify-self-start" onClick={() => remove.mutate()}>
              {t('settings.removeLogo')}
            </QuietButton>
          )}
        </div>
      </div>
      <p className="text-kiwi-muted text-xs">{t('settings.logoHint')}</p>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="h-9 w-12 cursor-pointer rounded border border-kiwi-border bg-transparent"
          />
          {t('settings.brandColor')}
        </label>
        <Button
          disabled={brand.isPending || color === (school.brandColor ?? DEFAULT_COLOR)}
          onClick={() => brand.mutate(color)}
        >
          {t('settings.save')}
        </Button>
        {school.brandColor && (
          <QuietButton
            onClick={() => {
              setColor(DEFAULT_COLOR);
              brand.mutate(null);
            }}
          >
            {t('settings.resetColor')}
          </QuietButton>
        )}
      </div>
      {(failure || tooBig) && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {tooBig ? t('error.logo_size') : failureText(failure)}
        </p>
      )}
    </Card>
  );
}

/** Deleting the school, for its owner: type the web address to confirm. */
export function DeleteSchool({ school }: { school: School }) {
  const [typed, setTyped] = useState('');
  const del = useDeleteSchool(school.id);
  // Enter does nothing: deleting always goes through the confirm button.
  const submit = (e: FormEvent) => e.preventDefault();
  return (
    <Card title={t('settings.deleteSchool')}>
      <p className="text-sm">{t('settings.deleteSchoolHint', { slug: school.slug })}</p>
      <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-60">
          <Field
            label={t('settings.typeSlug')}
            autoComplete="off"
            spellCheck={false}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
        </div>
        <ConfirmButton
          danger
          question={t('settings.deleteSchoolConfirm', { school: school.name })}
          disabled={del.isPending || typed.trim().toLowerCase() !== school.slug}
          onConfirm={() => del.mutate(typed.trim().toLowerCase())}
        >
          {t('settings.deleteSchool')}
        </ConfirmButton>
      </form>
      {del.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(del.error)}
        </p>
      )}
    </Card>
  );
}
