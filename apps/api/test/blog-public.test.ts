import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { call, callAs, callWith, seed } from './support';

/** Published posts reach the site, its sitemap and search engines; drafts never do. */

const operator = seed.users.outsider;
const SITE = 'https://www.kiwiteach.com';

const SHELL = `<!DOCTYPE html><html><head>
<title>KiwiTeach home</title>
<meta name="description" content="Home page" />
<link rel="canonical" href="${SITE}/" />
<meta property="og:title" content="Home" />
<script type="application/ld+json">{"@type":"Organization"}</script>
<script type="module" src="/assets/index.js"></script>
</head><body><div id="root"></div></body></html>`;

const INDEX = `<!DOCTYPE html><html><head><title>Blog</title></head><body><main><section><ul>
<li><a href="${SITE}/blog/static-one">Static one</a></li>
</ul></section></main></body></html>`;

const SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE}/blog/static-one</loc></url>
</urlset>
`;

/** The built site, as the Worker's ASSETS binding serves it. */
const ASSETS = {
  async fetch(input: Request | string) {
    const path = new URL(typeof input === 'string' ? input : input.url).pathname;
    if (typeof input !== 'string' && input.headers.has('if-none-match')) {
      return new Response(null, { status: 304 });
    }
    const html = { 'content-type': 'text/html; charset=utf-8' };
    if (path === '/') return new Response(SHELL, { headers: html });
    if (path === '/blog') return new Response(INDEX, { headers: html });
    if (path === '/blog/static-one') return new Response('STATIC PAGE', { headers: html });
    if (path === '/sitemap.xml') {
      return new Response(SITEMAP, { headers: { 'content-type': 'application/xml' } });
    }
    return new Response('SPA FALLBACK', { headers: html });
  },
  connect() {
    throw new Error('not used');
  },
} as unknown as Fetcher;

const site = (path: string) => callWith({ ASSETS }, path);

async function post(slug: string, extra: Record<string, unknown> = {}, publish = true) {
  const created = await callAs<{ post: { id: string } }>(operator, '/api/admin/blog', {
    method: 'POST',
    body: {
      slug,
      title: `Title ${slug}`,
      body: '## Section\n\nEnough words to be published on the site.',
      ...extra,
    },
  });
  expect(created.status).toBe(200);
  const id = created.body.post.id;
  if (publish) {
    const res = await callAs(operator, `/api/admin/blog/${id}/publish`, {
      method: 'POST',
      body: {},
    });
    expect(res.status).toBe(200);
  }
  return id;
}

beforeAll(async () => {
  await env.DB.prepare(`insert into platform_roles (user_id, role) values (?, 'operator')`)
    .bind(operator)
    .run();
});

describe('public blog', () => {
  it('never shows drafts: not in the API, the pages or the sitemap', async () => {
    await post('secret-draft', {}, false);
    const list = (await (await call('/api/public/blog')).json()) as { posts: { slug: string }[] };
    expect(list.posts.map((p) => p.slug)).not.toContain('secret-draft');
    expect((await call('/api/public/blog/secret-draft')).status).toBe(404);
    expect(await (await site('/blog/secret-draft')).text()).toBe('SPA FALLBACK');
    expect(await (await site('/sitemap.xml')).text()).not.toContain('secret-draft');
  });

  it('serves a published post with server-rendered meta, JSON-LD and article', async () => {
    await post('rendered-post', {
      excerpt: 'What the post is about.',
      tags: ['neet', 'tips'],
      coverImageUrl: '/files/blog-images/posts/a.png',
      faqs: [{ question: 'Free?', answer: 'Yes.' }],
    });
    const api = await call('/api/public/blog/rendered-post');
    expect(api.headers.get('cache-control')).toContain('max-age=60');
    const { post: data } = (await api.json()) as { post: { html: string } };
    expect(data.html).toContain('<h2>Section</h2>');

    const res = await site('/blog/rendered-post');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-security-policy')).toContain("default-src 'self'");
    const html = await res.text();
    expect(html).toContain('<title>Title rendered-post | KiwiTeach</title>');
    expect(html).toContain(`<link rel="canonical" href="${SITE}/blog/rendered-post" />`);
    expect(html).toContain('<meta property="og:type" content="article" />');
    expect(html).toContain('<meta name="description" content="What the post is about." />');
    expect(html).toContain(`content="${SITE}/files/blog-images/posts/a.png"`);
    expect(html).toContain('"@type":"BlogPosting"');
    expect(html).toContain('"@type":"FAQPage"');
    expect(html).toContain('<h1>Title rendered-post</h1>');
    expect(html).toContain('<script type="module" src="/assets/index.js"></script>');
    // The home page's own tags are gone.
    expect(html).not.toContain('KiwiTeach home');
    expect(html).not.toContain('Home page');
    expect(html).not.toContain('{"@type":"Organization"}');
  });

  it('escapes every value in the head and the JSON-LD', async () => {
    const evil = '"><script>alert(1)</script>';
    await post('escaped-meta', {
      title: `Bad ${evil}`,
      seoDescription: `Desc </script><script>alert(2)</script> & more`,
      authorName: `<b>Me</b>`,
      tags: [evil],
      body: `<img src=x onerror=alert(3)> and enough text to publish here`,
    });
    const html = await (await site('/blog/escaped-meta')).text();
    expect(html).not.toContain('<script>alert');
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<b>Me</b>');
    expect(html).toContain('Bad &quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain(
      'content="Desc &lt;/script&gt;&lt;script&gt;alert(2)&lt;/script&gt; &amp; more"',
    );
    expect(html).toContain('\\u003c/script\\u003e');
    // Only the shell's module script and the post's JSON-LD are scripts.
    expect(html.match(/<script/g)).toHaveLength(2);
  });

  it('lists published posts in the sitemap and the blog index, once each', async () => {
    await post('in-the-sitemap');
    await post('static-one', { title: 'Replaced static post' });
    const res = await site('/sitemap.xml');
    expect(res.headers.get('content-type')).toContain('application/xml');
    const xml = await res.text();
    expect(xml).toContain(`<loc>${SITE}/blog/in-the-sitemap</loc>`);
    expect(xml.match(/blog\/static-one</g)).toHaveLength(1);
    expect(xml.trim().endsWith('</urlset>')).toBe(true);

    const index = await (await site('/blog')).text();
    expect(index).toContain(`<a href="${SITE}/blog/in-the-sitemap">Title in-the-sitemap</a>`);
    expect(index).toContain('Replaced static post');
    expect(index.match(/blog\/static-one"/g)).toHaveLength(1);
    // A browser revalidating its copy of the static page still gets the posts.
    const again = await callWith({ ASSETS }, '/blog', { headers: { 'if-none-match': '"x"' } });
    expect(again.status).toBe(200);
    expect(await again.text()).toContain('Title in-the-sitemap');
  });

  it('lets a published post replace a static one with the same slug', async () => {
    const html = await (await site('/blog/static-one')).text();
    expect(html).toContain('<h1>Replaced static post</h1>');
    expect(await (await site('/blog/not-a-db-post')).text()).toBe('SPA FALLBACK');
  });

  it('shows an edit at once (the cache is cleared on change)', async () => {
    const id = await post('edited-post');
    expect((await (await call('/api/public/blog/edited-post')).json()) as object).toMatchObject({
      post: { title: 'Title edited-post' },
    });
    await callAs(operator, `/api/admin/blog/${id}`, {
      method: 'PATCH',
      body: {
        slug: 'edited-post',
        title: 'New title',
        body: 'Fresh words for the edited post body.',
      },
    });
    const after = (await (await call('/api/public/blog/edited-post')).json()) as {
      post: { title: string };
    };
    expect(after.post.title).toBe('New title');
  });
});
