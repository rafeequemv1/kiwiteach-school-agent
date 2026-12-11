import { ApiCallError, CreateSchoolBody, routes } from '@kiwiteach/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import * as z from 'zod';
import { errorMessage, t } from '../../i18n';
import { api } from '../../lib/api';
import { slugify } from '../../lib/slug';
import { Field } from '../../ui';
import { DARK_BUTTON } from '../../workspace';

type FieldErrors = Partial<Record<'name' | 'slug', string[]>>;

export function CreateSchoolForm() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const create = useMutation({
    mutationFn: (body: z.output<typeof CreateSchoolBody>) => api(routes.createSchool, { body }),
    onSuccess: () => {
      setName('');
      setSlug('');
      setSlugTouched(false);
      return queryClient.invalidateQueries({ queryKey: ['me'] });
    },
    onError: (err) => {
      if (err instanceof ApiCallError && err.details) setFieldErrors(err.details);
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The same schema the API uses, so most mistakes never leave the browser.
    const parsed = CreateSchoolBody.safeParse({ name, slug });
    if (!parsed.success) {
      setFieldErrors(z.flattenError(parsed.error).fieldErrors);
      return;
    }
    setFieldErrors({});
    create.mutate(parsed.data);
  }

  const failure =
    create.error instanceof ApiCallError && !create.error.details
      ? (errorMessage(create.error.code) ?? t('error.generic'))
      : create.error && !(create.error instanceof ApiCallError)
        ? t('error.generic')
        : null;

  return (
    <section aria-labelledby="create-school" className="grid gap-3 p-4">
      <h3 id="create-school" className="font-semibold text-kiwi-text text-sm">
        {t('createSchool.title')}
      </h3>
      <form onSubmit={onSubmit} noValidate className="grid gap-3 text-sm">
        <Field
          label={t('createSchool.name')}
          autoComplete="organization"
          value={name}
          errors={fieldErrors.name}
          onChange={(e) => {
            setName(e.target.value);
            if (!slugTouched) setSlug(slugify(e.target.value));
          }}
        />
        <Field
          label={t('createSchool.slug')}
          hint={t('createSchool.slugHint')}
          autoCapitalize="none"
          spellCheck={false}
          value={slug}
          errors={fieldErrors.slug}
          onChange={(e) => {
            setSlug(e.target.value);
            setSlugTouched(true);
          }}
        />
        <button
          type="submit"
          disabled={create.isPending}
          className={`${DARK_BUTTON} justify-self-start`}
        >
          {create.isPending ? t('createSchool.creating') : t('createSchool.submit')}
        </button>
        {create.isSuccess && (
          <p role="status" className="text-emerald-700 dark:text-emerald-400">
            {t('createSchool.created', { name: create.data.school.name })}
          </p>
        )}
        {failure && (
          <p role="alert" className="text-kiwi-danger">
            {failure}
          </p>
        )}
      </form>
    </section>
  );
}
