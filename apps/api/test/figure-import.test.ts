import { env, exports } from 'cloudflare:workers';
import type { TenantDb } from '@kiwiteach/db';
import { beforeAll, describe, expect, it } from 'vitest';
import { checkFigures } from '../src/figures/check';
import { fetchImage, sniffFigure } from '../src/figures/fetch';
import { findUrls, rewrite } from '../src/figures/fields';
import { type FigureCursor, type ImportDeps, importChunk } from '../src/figures/run';
import { asPlatformUserId } from '../src/lib/tenant';
import { sessionFor, TEST_ORIGIN } from './support';

/**
 * Copying figures from outside websites into R2 (figures/run.ts), with a
 * mocked network: success, HTTP errors, non-images, oversize files, blocked
 * hosts, JSON and text fields, and the same address in many questions.
 */

const id = () => crypto.randomUUID();
const operator = id();
const kb = id();
const chapter = id();
const q = { a: id(), b: id(), json: id(), text: id(), bad: id(), ours: id(), moved: id() };
const ref = id();
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const GOOD = 'https://cdn.good.com/a.png';
const SECOND = 'https://cdn.good.com/b.jpg';
const MOVED = 'https://old.supabase.co/storage/v1/object/public/question-images/moved/x.png';
const BROKEN = {
  missing: 'https://cdn.good.com/missing.png',
  html: 'https://cdn.good.com/page.png',
  big: 'https://cdn.good.com/big.png',
  stream: 'https://cdn.good.com/stream.png',
  privateIp: 'https://10.0.0.5/x.png',
  resolvesInside: 'https://sneaky.com/x.png',
  plain: 'http://cdn.good.com/c.png',
};

const calls: string[] = [];
const fetcher = (async (input: RequestInfo | URL) => {
  const url = String(input);
  calls.push(url);
  if (url === GOOD) return new Response(PNG, { headers: { 'content-type': 'image/png' } });
  if (url === 'https://cdn.good.com/old-b.jpg') {
    return new Response(null, { status: 302, headers: { location: '/b.jpg' } });
  }
  if (url === SECOND) {
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 1]);
    return new Response(jpg, { headers: { 'content-type': 'image/jpeg' } });
  }
  if (url === BROKEN.html)
    return new Response('<html/>', { headers: { 'content-type': 'text/html' } });
  if (url === BROKEN.big) {
    return new Response(PNG, {
      headers: { 'content-type': 'image/png', 'content-length': String(6 * 1024 * 1024) },
    });
  }
  if (url === BROKEN.stream) {
    return new Response(new Uint8Array(5 * 1024 * 1024 + 10), {
      headers: { 'content-type': 'image/png' },
    });
  }
  return new Response('nope', { status: 404 });
}) as typeof fetch;

const deps: ImportDeps = {
  files: env.FILES,
  fetcher,
  resolve: async (host) => (host === 'sneaky.com' ? ['10.1.2.3'] : ['93.184.216.34']),
  ownHosts: ['kiwiteach.test'],
  origin: TEST_ORIGIN,
};

const asOperator = <T>(fn: (db: TenantDb) => Promise<T>) =>
  asPlatformUserId(env, operator, ['operator'], fn);

async function runAll(retryBroken = false) {
  let cursor: FigureCursor | null = { source: 0, after: '' };
  let copied = 0;
  let broken = 0;
  for (let i = 0; cursor && i < 50; i++) {
    const at: FigureCursor = cursor;
    const out = await asOperator((db) => importChunk(db, deps, at, retryBroken));
    copied += out.copied;
    broken += out.broken;
    cursor = out.next;
  }
  return { copied, broken };
}

const bankRow = (qid: string) =>
  env.DB.prepare(
    'select figure_url, option_image_urls, explanation from test_bank_questions where id = ?',
  )
    .bind(qid)
    .first<{ figure_url: string | null; option_image_urls: string; explanation: string | null }>();

beforeAll(async () => {
  await sessionFor(operator);
  const insert = (qid: string, figure: string | null, optionImages = '{}', explanation = '') =>
    env.DB.prepare(
      `insert into test_bank_questions (id, chapter_id, question_text, options, correct_index, created_at,
         source, option_image_urls, visual_type, sample_key, student_batch, figure_high_density,
         concept_index, stem_image_urls, figure_layout, tags, figure_url, explanation)
       values (?, ?, 'Figure question', '["a","b"]', 0, '2026', 'test', ?, 'figure', 0.5, 'regular',
         0, 1, '{}', 'auto', '[]', ?, ?)`,
    ).bind(qid, chapter, optionImages, figure, explanation);
  await env.DB.batch([
    env.DB.prepare("insert into platform_roles (user_id, role) values (?, 'operator')").bind(
      operator,
    ),
    env.DB.prepare(
      `insert into knowledge_bases (id, name, created_at, is_catalog) values (?, 'Figures', '2026', 0)`,
    ).bind(kb),
    env.DB.prepare(
      `insert into chapters (id, subject_id, class_id, kb_id, subject_name, name, created_at, figures_metadata)
       values (?, 's', 'c', ?, 'Physics', 'Optics', '2026', ?)`,
    ).bind(chapter, kb, JSON.stringify({ figures: [{ url: GOOD, caption: 'Lens' }] })),
    insert(q.a, GOOD),
    insert(q.b, GOOD),
    insert(q.json, null, JSON.stringify({ '0': GOOD, '1': '/files/question-images/k.png' })),
    insert(q.text, null, '{}', `See <img src="https://cdn.good.com/old-b.jpg"> and ![x](${GOOD})`),
    insert(q.ours, `${TEST_ORIGIN}/files/question-images/ours.png`),
    insert(q.moved, MOVED),
    ...Object.values(BROKEN).map((url, i) => insert(`${q.bad.slice(0, 35)}${i}`, url)),
    env.DB.prepare(
      `insert into reference_questions (id, question_text, import_format, stem_hash, image_url)
       values (?, 'A reference question', 'text', 'h1', ?)`,
    ).bind(ref, GOOD),
  ]);
  await env.FILES.put('question-images/moved/x.png', PNG);
});

describe('finding and rewriting figure addresses', () => {
  it('finds addresses in url, json and text fields', () => {
    expect(findUrls('url', ` ${GOOD} `)).toEqual([GOOD]);
    expect(findUrls('url', '/files/a/b.png')).toEqual([]);
    expect(findUrls('json', JSON.stringify(['x', { src: GOOD }]))).toEqual([GOOD]);
    expect(
      findUrls('text', `<img src='${GOOD}'> see https://a.com/page and ![](${SECOND})`),
    ).toEqual([GOOD, SECOND]);
  });

  it('keeps JSON valid when rewriting', () => {
    const map = new Map([[GOOD, '/files/question-figures/imported/x.png']]);
    const out = rewrite('json', JSON.stringify({ a: GOOD, b: `<img src="${GOOD}">` }), map);
    expect(JSON.parse(out ?? '')).toEqual({
      a: '/files/question-figures/imported/x.png',
      b: '<img src="/files/question-figures/imported/x.png">',
    });
    expect(rewrite('json', '{"a":"other"}', map)).toBeNull();
  });

  it('sniffs image bytes', () => {
    expect(sniffFigure(PNG)).toBe('image/png');
    expect(sniffFigure(new TextEncoder().encode('<svg xmlns="x"></svg>'))).toBe('image/svg+xml');
    expect(sniffFigure(new TextEncoder().encode('hello'))).toBeNull();
  });

  it('refuses unsafe and unusable addresses', async () => {
    const reason = async (url: string) => {
      const got = await fetchImage(url, deps);
      return got.ok ? 'ok' : got.reason;
    };
    expect(await reason(GOOD)).toBe('ok');
    expect(await reason(BROKEN.missing)).toBe('http_error');
    expect(await reason(BROKEN.html)).toBe('not_image');
    expect(await reason(BROKEN.big)).toBe('too_big');
    expect(await reason(BROKEN.stream)).toBe('too_big');
    expect(await reason(BROKEN.privateIp)).toBe('blocked');
    expect(await reason(BROKEN.resolvesInside)).toBe('blocked');
    expect(await reason('https://localhost/x.png')).toBe('blocked');
    expect(await reason(BROKEN.plain)).toBe('not_https');
    expect(calls.some((u) => u.includes('10.0.0.5') || u.includes('sneaky'))).toBe(false);
  });
});

describe('the copy job', () => {
  it('dry run counts outside addresses without changing anything', async () => {
    const check = await asOperator((db) => checkFigures(db, deps));
    expect(check.external).toBeGreaterThanOrEqual(9);
    expect(check.byHost[0]).toMatchObject({ host: 'cdn.good.com' });
    expect(check.alreadyStored).toBeGreaterThanOrEqual(1);
    expect(check.probes.length).toBeGreaterThan(0);
    expect((await bankRow(q.a))?.figure_url).toBe(GOOD);
  });

  it('copies figures, rewrites rows and logs broken ones', async () => {
    calls.length = 0;
    const out = await runAll();
    // GOOD is fetched once for every question, field and table that uses it.
    expect(calls.filter((u) => u === GOOD)).toHaveLength(1);
    const a = await bankRow(q.a);
    const b = await bankRow(q.b);
    expect(a?.figure_url).toMatch(/^\/files\/question-figures\/imported\/[0-9a-f]{40}\.png$/);
    expect(b?.figure_url).toBe(a?.figure_url);
    const json = await bankRow(q.json);
    expect(JSON.parse(json?.option_image_urls ?? '')).toEqual({
      '0': a?.figure_url,
      '1': '/files/question-images/k.png',
    });
    const text = await bankRow(q.text);
    expect(text?.explanation).toContain(`![x](${a?.figure_url})`);
    expect(text?.explanation).toMatch(/<img src="\/files\/question-figures\/imported\/\w+\.jpg">/);
    expect((await bankRow(q.ours))?.figure_url).toBe(
      `${TEST_ORIGIN}/files/question-images/ours.png`,
    );
    expect((await bankRow(q.moved))?.figure_url).toBe('/files/question-images/moved/x.png');
    const chap = await env.DB.prepare('select figures_metadata from chapters where id = ?')
      .bind(chapter)
      .first<{ figures_metadata: string }>();
    expect(JSON.parse(chap?.figures_metadata ?? '')).toEqual({
      figures: [{ url: a?.figure_url, caption: 'Lens' }],
    });
    const refRow = await env.DB.prepare('select image_url from reference_questions where id = ?')
      .bind(ref)
      .first<{ image_url: string }>();
    expect(refRow?.image_url).toBe(`${TEST_ORIGIN}${a?.figure_url}`);

    const issues = await env.DB.prepare(
      'select url, reason from figure_import_issues order by url',
    ).all<{ url: string; reason: string }>();
    expect(Object.fromEntries(issues.results.map((r) => [r.url, r.reason]))).toEqual({
      [BROKEN.missing]: 'http_error',
      [BROKEN.html]: 'not_image',
      [BROKEN.big]: 'too_big',
      [BROKEN.stream]: 'too_big',
      [BROKEN.privateIp]: 'blocked',
      [BROKEN.resolvesInside]: 'blocked',
      [BROKEN.plain]: 'not_https',
    });
    expect(out.broken).toBe(7);
    // Broken rows keep their address.
    const bad = await bankRow(`${q.bad.slice(0, 35)}0`);
    expect(bad?.figure_url).toBe(BROKEN.missing);

    const served = await exports.default.fetch(new Request(`${TEST_ORIGIN}${a?.figure_url}`));
    expect(served.status).toBe(200);
    expect(served.headers.get('content-type')).toBe('image/png');
  });

  it('a second run fetches nothing and changes nothing', async () => {
    calls.length = 0;
    const before = await bankRow(q.a);
    const out = await runAll();
    expect(out).toEqual({ copied: 0, broken: 0 });
    expect(calls).toEqual([]);
    expect(await bankRow(q.a)).toEqual(before);
    const count = await env.DB.prepare('select count(*) as n from figure_import_issues').first<{
      n: number;
    }>();
    expect(count?.n).toBe(7);
  });

  it('retrying broken ones fetches them again and keeps them logged', async () => {
    calls.length = 0;
    const out = await runAll(true);
    expect(out.broken).toBe(7);
    expect(calls).toContain(BROKEN.missing);
  });
});
