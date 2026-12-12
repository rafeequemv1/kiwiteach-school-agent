import type { BlogPost } from '@kiwiteach/shared';
import { useRef, useState } from 'react';
import { t } from '../../i18n';
import { DARK_BUTTON, LIGHT_BUTTON, Panel } from '../../workspace';
import { failureText } from '../review/errors';
import { BlogAiHelpers } from './blog-ai';
import {
  type BlogForm,
  bodyOf,
  EMPTY_FORM,
  FaqFields,
  formOf,
  ImageUpload,
  SlugField,
  slugify,
  TextField,
} from './blog-fields';
import { BlogPreview } from './blog-preview';
import { dateTime, StatusPill } from './blog-status';
import {
  useBlogPost,
  useDeleteBlogPost,
  usePublishBlogPost,
  useSaveBlogPost,
  useUnpublishBlogPost,
} from './use-admin-blog';

/** A post being written: loads it (or starts empty), then the form. */
export function BlogEditor({ postId, onClose }: { postId: string | null; onClose: () => void }) {
  const loaded = useBlogPost(postId);
  if (postId && loaded.isPending) {
    return <p className="text-kiwi-muted text-sm">{t('common.loading')}</p>;
  }
  if (postId && loaded.error) {
    return (
      <p role="alert" className="text-kiwi-danger text-sm">
        {failureText(loaded.error)}
      </p>
    );
  }
  const post = loaded.data?.post ?? null;
  return <EditorForm post={post} onClose={onClose} />;
}

/** "2026-12-12T09:30" in the browser's time zone, for a datetime-local input. */
const localInput = (seconds: number) => {
  const d = new Date(seconds * 1000);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

function EditorForm({ post: initial, onClose }: { post: BlogPost | null; onClose: () => void }) {
  const [post, setPost] = useState(initial);
  const [form, setForm] = useState<BlogForm>(initial ? formOf(initial) : EMPTY_FORM);
  const [schedule, setSchedule] = useState(
    initial?.status === 'scheduled' && initial.publishedAt ? localInput(initial.publishedAt) : '',
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const save = useSaveBlogPost();
  const publish = usePublishBlogPost();
  const unpublish = useUnpublishBlogPost();
  const remove = useDeleteBlogPost();
  const busy = save.isPending || publish.isPending || unpublish.isPending || remove.isPending;
  const error = save.error ?? publish.error ?? unpublish.error ?? remove.error;

  const set = <K extends keyof BlogForm>(key: K, value: BlogForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const publishAt = schedule ? Math.floor(new Date(schedule).getTime() / 1000) : null;
  const scheduling = publishAt !== null && publishAt * 1000 > Date.now();

  async function saveNow(): Promise<string> {
    const saved = await save.mutateAsync({ postId: post?.id ?? null, body: bodyOf(form) });
    setPost(saved.post);
    return saved.post.id;
  }

  const run = (work: () => Promise<string | undefined>) => {
    setNotice('');
    work().then(
      (message) => message && setNotice(message),
      () => undefined, // Shown from the mutation's error.
    );
  };

  const onSave = () =>
    run(async () => {
      await saveNow();
      return t('admin.blog.saved');
    });
  const onPublish = () =>
    run(async () => {
      const id = await saveNow();
      const done = await publish.mutateAsync({ postId: id, publishAt });
      setPost(done.post);
      return done.post.status === 'scheduled'
        ? t('admin.blog.scheduledFor', { when: dateTime(done.post.publishedAt ?? 0) })
        : t('admin.blog.published');
    });
  const onUnpublish = () =>
    run(async () => {
      if (!post) return undefined;
      const done = await unpublish.mutateAsync(post.id);
      setPost(done.post);
      setSchedule('');
      return t('admin.blog.unpublished');
    });
  const onDelete = () =>
    run(async () => {
      if (post) await remove.mutateAsync(post.id);
      onClose();
      return undefined;
    });

  const insertImage = (url: string) => {
    const el = bodyRef.current;
    const at = el?.selectionStart ?? form.body.length;
    const snippet = `\n![${t('admin.blog.imageAlt')}](${url})\n`;
    set('body', form.body.slice(0, at) + snippet + form.body.slice(at));
  };

  return (
    <div className="grid min-w-0 gap-4">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-md border border-kiwi-border bg-kiwi-surface p-2 shadow-sm">
        <button type="button" className={LIGHT_BUTTON} onClick={onClose}>
          {t('admin.blog.back')}
        </button>
        {post && <StatusPill status={post.status} />}
        <span className="flex-1" />
        <button type="button" className={LIGHT_BUTTON} disabled={busy} onClick={onSave}>
          {t('admin.blog.save')}
        </button>
        <label className="flex items-center gap-1 text-kiwi-muted text-xs">
          {t('admin.blog.schedule')}
          <input
            type="datetime-local"
            value={schedule}
            onChange={(e) => setSchedule(e.target.value)}
            className="h-8 rounded-md border border-kiwi-border-strong bg-kiwi-surface px-2 text-kiwi-text text-xs"
          />
        </label>
        <button type="button" className={DARK_BUTTON} disabled={busy} onClick={onPublish}>
          {scheduling ? t('admin.blog.scheduleButton') : t('admin.blog.publish')}
        </button>
        {post && post.status !== 'draft' && (
          <button type="button" className={LIGHT_BUTTON} disabled={busy} onClick={onUnpublish}>
            {t('admin.blog.unpublish')}
          </button>
        )}
        {post?.status === 'published' && (
          <a
            className={LIGHT_BUTTON}
            href={`/blog/${post.slug}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t('admin.blog.view')}
          </a>
        )}
      </div>
      {(notice || error) && (
        <p
          role={error ? 'alert' : 'status'}
          className={`text-sm ${error ? 'text-kiwi-danger' : 'text-emerald-700 dark:text-emerald-300'}`}
        >
          {error ? failureText(error) : notice}
        </p>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <TextField
          className="md:col-span-2"
          label={t('admin.blog.title')}
          value={form.title}
          max={200}
          onChange={(title) =>
            setForm((f) => ({
              ...f,
              title,
              // A new post's address follows its title until someone edits it.
              slug:
                !post && (f.slug === '' || f.slug === slugify(f.title)) ? slugify(title) : f.slug,
            }))
          }
        />
        <SlugField value={form.slug} postId={post?.id ?? null} onChange={(v) => set('slug', v)} />
        <TextField
          label={t('admin.blog.category')}
          value={form.category}
          max={60}
          onChange={(v) => set('category', v)}
        />
        <TextField
          className="md:col-span-2"
          label={t('admin.blog.excerpt')}
          value={form.excerpt}
          rows={2}
          max={500}
          onChange={(v) => set('excerpt', v)}
        />
        <TextField
          label={t('admin.blog.author')}
          value={form.authorName}
          max={120}
          onChange={(v) => set('authorName', v)}
        />
        <TextField
          label={t('admin.blog.tags')}
          value={form.tags}
          hint={t('admin.blog.tagsHint')}
          onChange={(v) => set('tags', v)}
        />
        <div className="grid gap-2 md:col-span-2">
          <TextField
            label={t('admin.blog.cover')}
            value={form.coverImageUrl}
            placeholder="/files/blog-images/... or https://..."
            onChange={(v) => set('coverImageUrl', v)}
          />
          <div className="flex flex-wrap items-end gap-2">
            <ImageUpload
              label={t('admin.blog.uploadCover')}
              onUploaded={(url) => set('coverImageUrl', url)}
            />
            <TextField
              className="min-w-0 flex-1"
              label={t('admin.blog.coverAlt')}
              value={form.coverAlt}
              max={300}
              onChange={(v) => set('coverAlt', v)}
            />
          </div>
        </div>
      </div>

      <BlogAiHelpers form={form} update={setForm} />

      <Panel title={t('admin.blog.seo')}>
        <div className="grid gap-3 p-3 md:grid-cols-2">
          <TextField
            label={t('admin.blog.seoTitle')}
            value={form.seoTitle}
            max={200}
            placeholder={form.title ? `${form.title} | KiwiTeach` : ''}
            hint={t('admin.blog.seoTitleHint')}
            onChange={(v) => set('seoTitle', v)}
          />
          <TextField
            label={t('admin.blog.seoDescription')}
            value={form.seoDescription}
            rows={2}
            max={320}
            hint={t('admin.blog.seoDescriptionHint')}
            onChange={(v) => set('seoDescription', v)}
          />
        </div>
      </Panel>

      <Panel title={t('admin.blog.body')}>
        <div className="grid min-w-0 lg:grid-cols-2">
          <div className="grid min-w-0 content-start gap-2 border-kiwi-border p-3 lg:border-r">
            <div className="flex flex-wrap items-center gap-2">
              <ImageUpload label={t('admin.blog.insertImage')} onUploaded={insertImage} />
              <span className="text-[11px] text-kiwi-muted">{t('admin.blog.markdownHint')}</span>
            </div>
            <textarea
              ref={bodyRef}
              aria-label={t('admin.blog.body')}
              value={form.body}
              onChange={(e) => set('body', e.target.value)}
              rows={24}
              className="min-h-[24rem] w-full min-w-0 rounded-md border border-kiwi-border-strong bg-kiwi-surface p-3 font-mono text-[13px] leading-relaxed"
            />
          </div>
          <div className="min-w-0 border-kiwi-border border-t lg:border-t-0">
            <BlogPreview
              title={form.title}
              body={form.body}
              coverImageUrl={form.coverImageUrl}
              coverAlt={form.coverAlt}
              authorName={form.authorName}
              category={form.category}
            />
          </div>
        </div>
      </Panel>

      <FaqFields faqs={form.faqs} onChange={(faqs) => set('faqs', faqs)} />

      {post && (
        <div className="flex flex-wrap items-center gap-2">
          {confirmDelete ? (
            <>
              <span className="text-sm">{t('admin.blog.deleteConfirm')}</span>
              <button
                type="button"
                className={`${LIGHT_BUTTON} text-kiwi-danger`}
                disabled={busy}
                onClick={onDelete}
              >
                {t('admin.blog.deleteYes')}
              </button>
              <button
                type="button"
                className={LIGHT_BUTTON}
                onClick={() => setConfirmDelete(false)}
              >
                {t('common.cancel')}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="font-semibold text-kiwi-danger text-sm hover:underline"
              onClick={() => setConfirmDelete(true)}
            >
              {t('admin.blog.delete')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
