import { renderBlogMarkdown } from '@kiwiteach/shared';
import { useDeferredValue, useMemo } from 'react';
import { t } from '../../i18n';

/** Styles for the rendered body, close to the site's article page (.blog-prose). */
const PROSE = [
  'grid gap-4 font-serif text-[1.02rem] text-kiwi-text leading-[1.8]',
  '[&_h2]:mt-4 [&_h2]:font-sans [&_h2]:font-semibold [&_h2]:text-2xl [&_h2]:tracking-tight',
  '[&_h3]:mt-2 [&_h3]:font-sans [&_h3]:font-semibold [&_h3]:text-xl',
  '[&_h4]:font-sans [&_h4]:font-semibold [&_h4]:text-lg',
  '[&_a]:text-brand-600 [&_a]:underline',
  '[&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6',
  '[&_blockquote]:border-kiwi-border-strong [&_blockquote]:border-l-4 [&_blockquote]:pl-4 [&_blockquote]:text-kiwi-muted',
  '[&_code]:rounded [&_code]:bg-kiwi-surface-muted [&_code]:px-1 [&_code]:text-[0.9em]',
  '[&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-kiwi-surface-muted [&_pre]:p-3',
  '[&_img]:max-w-full [&_img]:rounded-md',
  '[&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-kiwi-border [&_td]:px-2',
  '[&_th]:border [&_th]:border-kiwi-border [&_th]:bg-kiwi-surface-muted [&_th]:px-2 [&_th]:text-left',
  '[&_hr]:border-kiwi-border',
].join(' ');

/**
 * The post as the site will show it. The body goes through the same renderer
 * as the public pages (packages/shared/src/blog-markdown.ts), which escapes
 * everything and keeps only safe links and images, so setting it as HTML here
 * is as safe as on the site.
 */
export function BlogPreview({
  title,
  body,
  coverImageUrl,
  coverAlt,
  authorName,
  category,
}: {
  title: string;
  body: string;
  coverImageUrl: string;
  coverAlt: string;
  authorName: string;
  category: string;
}) {
  const deferred = useDeferredValue(body);
  const html = useMemo(() => renderBlogMarkdown(deferred), [deferred]);
  return (
    <article aria-label={t('admin.blog.preview')} className="grid min-w-0 content-start gap-4 p-4">
      {coverImageUrl.startsWith('/') && (
        <img
          src={coverImageUrl}
          alt={coverAlt || title}
          className="max-h-64 w-full rounded-md object-cover"
        />
      )}
      <p className="font-semibold text-[10px] text-kiwi-muted uppercase tracking-wider">
        {category}
      </p>
      <h1 className="font-semibold text-3xl leading-tight tracking-tight">
        {title || t('admin.blog.untitled')}
      </h1>
      {authorName && (
        <p className="text-kiwi-muted text-sm">{t('admin.blog.byline', { name: authorName })}</p>
      )}
      <div className={PROSE} dangerouslySetInnerHTML={{ __html: html }} />
    </article>
  );
}
