import { ApiCallError, CreateSchoolBody, routes } from '@kiwiteach/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import * as z from 'zod';
import { errorMessage, t } from '../../i18n';
import { api } from '../../lib/api';
import { slugify } from '../../lib/slug';
import { Button, Field } from '../../ui';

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
    <section aria-labelledby="create-school" className="grid gap-4">
      <h2 id="create-school" className="font-semibold text-lg">
        {t('createSchool.title')}
      </h2>
      <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:max-w-md">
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
        <Button type="submit" disabled={create.isPending} className="justify-self-start">
          {create.isPending ? t('createSchool.creating') : t('createSchool.submit')}
        </Button>
        {create.isSuccess && (
          <p role="status" className="text-kiwi-800 dark:text-kiwi-300">
            {t('createSchool.created', { name: create.data.school.name })}
          </p>
        )}
        {failure && (
          <p role="alert" className="text-red-700 dark:text-red-400">
            {failure}
          </p>
        )}
      </form>
    </section>
  );
}
