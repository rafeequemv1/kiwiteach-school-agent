import { BLOG_STATUSES, type BlogStatus } from '@kiwiteach/shared';
import { useDeferredValue, useState } from 'react';
import { t } from '../../i18n';
import { DARK_BUTTON } from '../../workspace';
import { failureText } from '../review/errors';
import { BlogEditor } from './blog-editor';
import { dateTime, StatusPill } from './blog-status';
import { useBlogPosts } from './use-admin-blog';

type Filter = BlogStatus | 'all';
const FILTERS: Filter[] = ['all', ...BLOG_STATUSES];

/** The old admin's Blog page: every post, filtered by status, and the editor. */
export function AdminBlog() {
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const q = useDeferredValue(search.trim());
  const posts = useBlogPosts(filter, q);

  if (editing !== null) {
    return (
      <BlogEditor postId={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
    );
  }

  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 basis-60 text-kiwi-muted text-sm">{t('admin.blog.about')}</p>
        <button type="button" className={DARK_BUTTON} onClick={() => setEditing('new')}>
          {t('admin.blog.new')}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <fieldset className="flex flex-wrap gap-1">
          <legend className="sr-only">{t('admin.blog.filter')}</legend>
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`rounded-full border px-3 py-1 font-medium text-xs ${
                filter === f
                  ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900'
                  : 'border-kiwi-border bg-kiwi-surface text-kiwi-muted hover:text-kiwi-text'
              }`}
            >
              {f === 'all' ? t('admin.blog.all') : t(`admin.blog.status.${f}`)}
            </button>
          ))}
        </fieldset>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('admin.blog.search')}
          aria-label={t('admin.blog.search')}
          className="h-8 min-w-0 flex-1 basis-48 rounded-md border border-kiwi-border-strong bg-kiwi-surface px-3 text-sm"
        />
      </div>
      {posts.isPending && <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>}
      {posts.error && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(posts.error)}
        </p>
      )}
      {posts.data?.posts.length === 0 && (
        <p className="text-kiwi-muted text-sm">{t('admin.blog.none')}</p>
      )}
      {posts.data && posts.data.posts.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-kiwi-border bg-kiwi-surface">
          <table className="w-full min-w-[36rem] text-sm">
            <thead className="text-kiwi-muted text-xs">
              <tr className="border-kiwi-border border-b text-left">
                <th className="px-4 py-2 font-medium">{t('admin.blog.title')}</th>
                <th className="px-4 py-2 font-medium">{t('admin.blog.status')}</th>
                <th className="px-4 py-2 font-medium">{t('admin.blog.updated')}</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {posts.data.posts.map((p) => (
                <tr key={p.id} className="border-kiwi-border border-b last:border-0">
                  <td className="px-4 py-2">
                    <span className="block font-medium">{p.title}</span>
                    <span className="text-kiwi-muted text-xs">/blog/{p.slug}</span>
                  </td>
                  <td className="px-4 py-2">
                    <StatusPill status={p.status} />
                    {p.status === 'scheduled' && p.publishedAt !== null && (
                      <span className="block text-kiwi-muted text-xs">
                        {dateTime(p.publishedAt)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-kiwi-muted text-xs">{dateTime(p.updatedAt)}</td>
                  <td className="px-4 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => setEditing(p.id)}
                      className="font-semibold text-brand-600 hover:underline"
                      aria-label={t('admin.blog.editPost', { title: p.title })}
                    >
                      {t('admin.blog.edit')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
