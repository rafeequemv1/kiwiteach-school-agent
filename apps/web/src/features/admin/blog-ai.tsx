import { routes } from '@kiwiteach/shared';
import { useMutation } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { api } from '../../lib/api';
import { LIGHT_BUTTON, Panel } from '../../workspace';
import { failureText } from '../review/errors';
import type { BlogForm } from './blog-fields';

type Update = (change: (form: BlogForm) => BlogForm) => void;

/**
 * The blog editor's AI helpers (the old blogAiHelpers): a Markdown draft
 * from a topic, SEO title and description, and FAQs from the article. Each
 * suggestion goes into the form; nothing is saved until the operator saves.
 */
export function BlogAiHelpers({ form, update }: { form: BlogForm; update: Update }) {
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [notice, setNotice] = useState('');
  const article = { title: form.title, excerpt: form.excerpt, body: form.body };

  const draft = useMutation({
    mutationFn: () => api(routes.blogAiDraft, { body: { topic, notes } }),
    onSuccess: (r) => {
      if (form.body.trim() && !window.confirm(t('admin.blog.aiReplace'))) return;
      update((f) => ({ ...f, title: f.title || r.title, body: r.body }));
      setNotice(t('admin.blog.aiDraftDone'));
    },
  });
  const seo = useMutation({
    mutationFn: () => api(routes.blogAiSeo, { body: article }),
    onSuccess: (r) => {
      update((f) => ({ ...f, seoTitle: r.seoTitle, seoDescription: r.seoDescription }));
      setNotice(t('admin.blog.aiSeoDone'));
    },
  });
  const faqs = useMutation({
    mutationFn: () => api(routes.blogAiFaqs, { body: article }),
    onSuccess: (r) => {
      update((f) => ({ ...f, faqs: [...f.faqs, ...r.faqs].slice(0, 20) }));
      setNotice(t('admin.blog.aiFaqsDone', { n: r.faqs.length }));
    },
  });
  const busy = draft.isPending || seo.isPending || faqs.isPending;
  const error = draft.error ?? seo.error ?? faqs.error;
  const run = (m: { mutate: () => void; reset: () => void }) => {
    setNotice('');
    for (const x of [draft, seo, faqs]) x.reset();
    m.mutate();
  };
  const needTitle = !form.title.trim();

  return (
    <Panel title={t('admin.blog.ai')}>
      <div className="grid gap-2 p-3">
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid min-w-0 flex-1 basis-56 gap-1 text-kiwi-muted text-xs">
            {t('admin.blog.aiTopic')}
            <input
              value={topic}
              maxLength={300}
              onChange={(e) => setTopic(e.target.value)}
              className="h-8 rounded-md border border-kiwi-border-strong bg-kiwi-surface px-2 text-kiwi-text text-sm"
            />
          </label>
          <label className="grid min-w-0 flex-1 basis-56 gap-1 text-kiwi-muted text-xs">
            {t('admin.blog.aiNotes')}
            <input
              value={notes}
              maxLength={500}
              onChange={(e) => setNotes(e.target.value)}
              className="h-8 rounded-md border border-kiwi-border-strong bg-kiwi-surface px-2 text-kiwi-text text-sm"
            />
          </label>
          <button
            type="button"
            className={LIGHT_BUTTON}
            disabled={busy || topic.trim().length < 3}
            onClick={() => run(draft)}
          >
            <Sparkles aria-hidden="true" className="size-3.5" />
            {t('admin.blog.aiDraft')}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={LIGHT_BUTTON}
            disabled={busy || needTitle}
            title={needTitle ? t('admin.blog.aiNeedTitle') : undefined}
            onClick={() => run(seo)}
          >
            {t('admin.blog.aiSeo')}
          </button>
          <button
            type="button"
            className={LIGHT_BUTTON}
            disabled={busy || needTitle}
            title={needTitle ? t('admin.blog.aiNeedTitle') : undefined}
            onClick={() => run(faqs)}
          >
            {t('admin.blog.aiFaqs')}
          </button>
          {busy && <span className="text-kiwi-muted text-xs">{t('admin.blog.aiWorking')}</span>}
        </div>
        <p className="text-[11px] text-kiwi-muted">{t('admin.blog.aiHint')}</p>
        {(notice || error) && (
          <p
            role={error ? 'alert' : 'status'}
            className={`text-sm ${error ? 'text-kiwi-danger' : 'text-emerald-700 dark:text-emerald-300'}`}
          >
            {error ? failureText(error) : notice}
          </p>
        )}
      </div>
    </Panel>
  );
}
