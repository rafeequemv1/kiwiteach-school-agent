import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { readFaqs, splitDraft } from '../src/routes/blog-ai';
import { callAs, callWith, type ErrorJson, seed, sessionFor } from './support';

/** Blog editor AI helpers: operators only, on Workers AI, booked against the platform ceiling. */

const operator = crypto.randomUUID();
const article = {
  title: 'Revising optics for NEET',
  excerpt: '',
  body: '## Lenses\nConvex lenses.',
};

/** A Workers AI binding that answers with `text` and records what it was asked. */
function fakeAi(text: string, asked: unknown[] = []) {
  return {
    AI_FAKE: '0',
    AI: {
      run: async (_model: string, input: unknown) => {
        asked.push(input);
        return { response: text, usage: { prompt_tokens: 100, completion_tokens: 50 } };
      },
    } as unknown as Ai,
  };
}

async function post(path: string, body: unknown, reply: string, asked: unknown[] = []) {
  const res = await callWith(fakeAi(reply, asked), `/api/admin/blog-ai/${path}`, {
    method: 'POST',
    body,
    session: await sessionFor(operator),
  });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> & ErrorJson };
}

beforeAll(async () => {
  await sessionFor(operator);
  await env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'operator')")
    .bind(operator)
    .run();
});

describe('blog AI helpers', () => {
  it('are for operators only', async () => {
    for (const path of ['draft', 'seo', 'faqs']) {
      const res = await callAs<ErrorJson>(seed.users.aOwner, `/api/admin/blog-ai/${path}`, {
        method: 'POST',
        body: path === 'draft' ? { topic: 'Optics revision' } : article,
      });
      expect(res.status).toBe(403);
    }
  });

  it('drafts an article from a topic and books the cost', async () => {
    const before = await env.DB.prepare(
      'select sum(spent_micros) as n from ai_platform_spend',
    ).first<{
      n: number | null;
    }>();
    const asked: unknown[] = [];
    const res = await post(
      'draft',
      { topic: 'Optics revision', notes: 'For class 12' },
      '# Optics in 30 days\n\n## Week 1\nLenses and mirrors.',
      asked,
    );
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      title: 'Optics in 30 days',
      body: '## Week 1\nLenses and mirrors.',
    });
    expect(JSON.stringify(asked)).toContain('For class 12');
    const after = await env.DB.prepare(
      'select sum(spent_micros) as n from ai_platform_spend',
    ).first<{
      n: number | null;
    }>();
    expect(after?.n ?? 0).toBeGreaterThan(before?.n ?? 0);
  });

  it('suggests an SEO title and description', async () => {
    const res = await post(
      'seo',
      article,
      'Sure! ```json\n{"seoTitle": "Optics for NEET", "seoDescription": "Revise lenses fast."}\n```',
    );
    expect(res.body).toEqual({
      seoTitle: 'Optics for NEET',
      seoDescription: 'Revise lenses fast.',
    });
    const bad = await post('seo', article, 'I cannot help with that.');
    expect(bad.status).toBe(502);
    expect(bad.body.error.code).toBe('ai_unusable');
  });

  it('generates FAQs', async () => {
    const res = await post(
      'faqs',
      article,
      '[{"question": "What is a convex lens?", "answer": "A lens that converges light."}, {"question": ""}]',
    );
    expect(res.body).toEqual({
      faqs: [{ question: 'What is a convex lens?', answer: 'A lens that converges light.' }],
    });
  });
});

describe('reading replies', () => {
  it('splits a draft and keeps the topic when there is no title', () => {
    expect(splitDraft('Just text', 'Topic')).toEqual({ title: 'Topic', body: 'Just text' });
    expect(splitDraft('```markdown\n# T\nBody\n```', 'x')).toEqual({ title: 'T', body: 'Body' });
  });
  it('caps FAQs at eight', () => {
    const many = JSON.stringify(
      Array.from({ length: 12 }, (_, i) => ({ question: `Q${i}`, answer: 'A' })),
    );
    expect(readFaqs(many)).toHaveLength(8);
  });
});
