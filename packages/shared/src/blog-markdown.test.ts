import { describe, expect, it } from 'vitest';
import { BlogPostBody } from './blog';
import { markdownToText, renderBlogMarkdown, safeHref } from './blog-markdown';

describe('blog markdown', () => {
  it('renders headings, lists, emphasis, links, images, code, quotes and tables', () => {
    const html = renderBlogMarkdown(
      [
        '# Big',
        '### Small',
        'Some **bold**, *soft* and `x<y` text with [a link](/tools) and',
        '[out](https://example.com).',
        '',
        '- one',
        '- two',
        '',
        '3. three',
        '4. four',
        '',
        '> quoted',
        '',
        '![chart](/files/blog-images/posts/a.png)',
        '',
        '```',
        '<b>raw</b>',
        '```',
        '',
        '| A | B |',
        '| --- | --- |',
        '| 1 | 2 |',
        '',
        '---',
      ].join('\n'),
    );
    expect(html).toContain('<h2>Big</h2>');
    expect(html).toContain('<h3>Small</h3>');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<em>soft</em>');
    expect(html).toContain('<code>x&lt;y</code>');
    expect(html).toContain('<a href="/tools">a link</a>');
    expect(html).toContain('<a href="https://example.com" rel="noopener noreferrer">out</a>');
    expect(html).toContain('<ul><li>one</li><li>two</li></ul>');
    expect(html).toContain('<ol start="3"><li>three</li><li>four</li></ol>');
    expect(html).toContain('<blockquote><p>quoted</p></blockquote>');
    expect(html).toContain('<img src="/files/blog-images/posts/a.png" alt="chart"');
    expect(html).toContain('<pre><code>&lt;b&gt;raw&lt;/b&gt;</code></pre>');
    expect(html).toContain('<thead><tr><th>A</th><th>B</th></tr></thead>');
    expect(html).toContain('<hr>');
  });

  it('never lets raw HTML or script addresses through', () => {
    const html = renderBlogMarkdown(
      [
        '<script>alert(1)</script>',
        '<img src=x onerror=alert(1)>',
        '[click](javascript:alert(1)) [p](//evil.example/x) [d](data:text/html,hi)',
        '![x](javascript:alert(1)) ![y](http://insecure.example/a.png)',
        '[q](https://e.example/"onmouseover="x)',
      ].join('\n\n'),
    );
    expect(html).not.toMatch(/<script|<img src=x|href="javascript|href="\/\/|href="data/);
    expect(html).not.toMatch(/<[^>]*onerror/);
    expect(html).not.toContain('src="javascript');
    expect(html).not.toContain('src="http://');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('"onmouseover');
  });

  it('accepts only safe link targets', () => {
    expect(safeHref('/blog/x')).toBe('/blog/x');
    expect(safeHref('#faq')).toBe('#faq');
    expect(safeHref('mailto:a@b.c')).toBe('mailto:a@b.c');
    expect(safeHref(' JavaScript:alert(1)')).toBeNull();
    expect(safeHref('/\\evil.example')).toBeNull();
  });

  it('gives plain text for descriptions', () => {
    expect(markdownToText('## Hi & bye\n\nA **b** <c>')).toBe('Hi & bye A b <c>');
  });

  it('checks slugs and cover addresses in the post body', () => {
    const ok = BlogPostBody.safeParse({ slug: 'My-Post-2', title: 'T' });
    expect(ok.success && ok.data.slug).toBe('my-post-2');
    for (const slug of ['a--b', '-a', 'a b', 'ä', '']) {
      expect(BlogPostBody.safeParse({ slug, title: 'T' }).success, slug).toBe(false);
    }
    for (const coverImageUrl of ['javascript:x', 'http://a.example/x.png', '//a.example/x']) {
      expect(BlogPostBody.safeParse({ slug: 'a', title: 'T', coverImageUrl }).success).toBe(false);
    }
  });
});
