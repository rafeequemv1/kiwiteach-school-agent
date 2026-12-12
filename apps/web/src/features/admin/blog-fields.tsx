import { BLOG_IMAGE_TYPES, type BlogPost, type BlogPostBody } from '@kiwiteach/shared';
import { type ReactNode, useId } from 'react';
import { t } from '../../i18n';
import { LIGHT_BUTTON, Panel } from '../../workspace';
import { failureText } from '../review/errors';
import { useSlugCheck, useUploadBlogImage } from './use-admin-blog';

/** The editor's form: what an operator types, before it becomes a BlogPostBody. */
export type BlogForm = {
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  category: string;
  tags: string;
  coverImageUrl: string;
  coverAlt: string;
  authorName: string;
  seoTitle: string;
  seoDescription: string;
  faqs: { question: string; answer: string }[];
};

export const EMPTY_FORM: BlogForm = {
  slug: '',
  title: '',
  excerpt: '',
  body: '',
  category: 'General',
  tags: '',
  coverImageUrl: '',
  coverAlt: '',
  authorName: 'KiwiTeach',
  seoTitle: '',
  seoDescription: '',
  faqs: [],
};

export function formOf(post: BlogPost): BlogForm {
  return {
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    body: post.body,
    category: post.category,
    tags: post.tags.join(', '),
    coverImageUrl: post.coverImageUrl ?? '',
    coverAlt: post.coverAlt,
    authorName: post.authorName,
    seoTitle: post.seoTitle,
    seoDescription: post.seoDescription,
    faqs: post.faqs,
  };
}

export function bodyOf(form: BlogForm): BlogPostBody {
  return {
    ...form,
    slug: form.slug.trim().toLowerCase(),
    category: form.category.trim() || 'General',
    authorName: form.authorName.trim() || 'KiwiTeach',
    tags: form.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
    coverImageUrl: form.coverImageUrl.trim() || null,
    faqs: form.faqs.filter((f) => f.question.trim() && f.answer.trim()),
  };
}

/** A slug from a title: lowercase words joined by single hyphens. */
export const slugify = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);

const INPUT =
  'mt-1 w-full min-w-0 rounded-md border border-kiwi-border-strong bg-kiwi-surface px-3 py-2 font-normal text-kiwi-text text-sm';

export function TextField({
  label,
  value,
  onChange,
  hint,
  rows,
  max,
  className = '',
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: ReactNode;
  rows?: number;
  max?: number;
  className?: string;
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div className={`block font-semibold text-kiwi-muted text-xs ${className}`}>
      <label htmlFor={id}>{label}</label>
      {rows ? (
        <textarea
          id={id}
          value={value}
          rows={rows}
          maxLength={max}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className={INPUT}
        />
      ) : (
        <input
          id={id}
          value={value}
          maxLength={max}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className={INPUT}
        />
      )}
      {(hint || max) && (
        <span className="mt-1 block font-normal text-[11px]">
          {hint}
          {max && value.length > max * 0.8 ? ` ${value.length}/${max}` : ''}
        </span>
      )}
    </div>
  );
}

/** The address, with a live check that no other post uses it. */
export function SlugField({
  value,
  postId,
  onChange,
}: {
  value: string;
  postId: string | null;
  onChange: (v: string) => void;
}) {
  const slug = value.trim().toLowerCase();
  const check = useSlugCheck(slug, postId);
  const hint = !slug
    ? t('admin.blog.slugHint')
    : check.data && !check.data.valid
      ? t('admin.blog.slugInvalid')
      : check.data && !check.data.available
        ? t('admin.blog.slugTaken')
        : check.data
          ? t('admin.blog.slugFree', { path: `/blog/${slug}` })
          : '';
  return (
    <TextField
      label={t('admin.blog.slug')}
      value={value}
      onChange={(v) => onChange(v.toLowerCase())}
      max={120}
      placeholder="my-article-slug"
      hint={
        <span
          role="status"
          className={check.data && !check.data.available ? 'text-kiwi-danger' : undefined}
        >
          {hint}
        </span>
      }
    />
  );
}

/** Upload a PNG, JPEG or WebP; `onUploaded` gets its address on this site. */
export function ImageUpload({
  label,
  onUploaded,
}: {
  label: string;
  onUploaded: (url: string) => void;
}) {
  const upload = useUploadBlogImage();
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <label className={`${LIGHT_BUTTON} cursor-pointer`}>
        {upload.isPending ? t('admin.blog.uploading') : label}
        <input
          type="file"
          accept={BLOG_IMAGE_TYPES.join(',')}
          className="sr-only"
          disabled={upload.isPending}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) upload.mutate(file, { onSuccess: onUploaded });
          }}
        />
      </label>
      {upload.error && (
        <span role="alert" className="text-kiwi-danger text-xs">
          {failureText(upload.error)}
        </span>
      )}
    </span>
  );
}

/** Questions and answers shown under the article (and as FAQ rich results). */
export function FaqFields({
  faqs,
  onChange,
}: {
  faqs: BlogForm['faqs'];
  onChange: (faqs: BlogForm['faqs']) => void;
}) {
  const update = (i: number, patch: Partial<BlogForm['faqs'][number]>) =>
    onChange(faqs.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  return (
    <Panel title={t('admin.blog.faqs')}>
      <div className="grid gap-3 p-3">
        {faqs.length === 0 && <p className="text-kiwi-muted text-sm">{t('admin.blog.noFaqs')}</p>}
        {faqs.map((f, i) => (
          <div key={i} className="grid gap-2 rounded-md border border-kiwi-border p-3">
            <TextField
              label={t('admin.blog.question')}
              value={f.question}
              max={300}
              onChange={(question) => update(i, { question })}
            />
            <TextField
              label={t('admin.blog.answer')}
              value={f.answer}
              rows={3}
              max={2000}
              onChange={(answer) => update(i, { answer })}
            />
            <button
              type="button"
              onClick={() => onChange(faqs.filter((_, j) => j !== i))}
              className="justify-self-start font-semibold text-kiwi-danger text-xs"
            >
              {t('admin.blog.removeFaq')}
            </button>
          </div>
        ))}
        <button
          type="button"
          className={`${LIGHT_BUTTON} justify-self-start`}
          disabled={faqs.length >= 20}
          onClick={() => onChange([...faqs, { question: '', answer: '' }])}
        >
          {t('admin.blog.addFaq')}
        </button>
      </div>
    </Panel>
  );
}
