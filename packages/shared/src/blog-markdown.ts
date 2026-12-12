/**
 * Markdown for blog posts (decision 0022), rendered to HTML the same way by
 * the Worker (server-rendered post pages), the public site and the admin
 * editor's live preview.
 *
 * Safety: every character of the source is escaped; only the tags below are
 * ever produced, and links and images keep only safe addresses (http(s),
 * mailto, site paths, #anchors; images https or site paths). Raw HTML in the
 * source shows as text. Nothing here emits attributes that run script or
 * style, so the output fits the site's content security policy.
 */

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => ESCAPES[ch] ?? ch);
}

/** A link target that cannot run script: http(s), mailto, a site path or an anchor. */
export function safeHref(raw: string): string | null {
  const url = raw.trim();
  if (/^https?:\/\/[^\s]+$/i.test(url)) return url;
  if (/^mailto:[^\s]+$/i.test(url)) return url;
  if (/^\/(?![/\\])[^\s]*$/.test(url)) return url;
  if (/^#[\w-]*$/.test(url)) return url;
  return null;
}

/** An image address: https or a path on this site (uploads live under /files/). */
export function safeImageSrc(raw: string): string | null {
  const url = raw.trim();
  if (/^https:\/\/[^\s]+$/i.test(url)) return url;
  if (/^\/(?![/\\])[^\s]*$/.test(url)) return url;
  return null;
}

const INLINE_RULES: { re: RegExp; render: (m: RegExpExecArray) => string }[] = [
  { re: /^`([^`]+)`/, render: (m) => `<code>${escapeHtml(m[1] ?? '')}</code>` },
  {
    re: /^!\[([^\]]*)\]\(([^)\s]+)\)/,
    render: (m) => {
      const src = safeImageSrc(m[2] ?? '');
      const alt = escapeHtml(m[1] ?? '');
      return src
        ? `<img src="${escapeHtml(src)}" alt="${alt}" loading="lazy" decoding="async">`
        : alt;
    },
  },
  {
    re: /^\[([^\]]+)\]\(([^)\s]+)\)/,
    render: (m) => {
      const href = safeHref(m[2] ?? '');
      const text = inline(m[1] ?? '');
      if (!href) return text;
      const external = /^https?:/i.test(href) ? ' rel="noopener noreferrer"' : '';
      return `<a href="${escapeHtml(href)}"${external}>${text}</a>`;
    },
  },
  { re: /^\*\*(?=\S)([\s\S]*?\S)\*\*/, render: (m) => `<strong>${inline(m[1] ?? '')}</strong>` },
  { re: /^__(?=\S)([\s\S]*?\S)__/, render: (m) => `<strong>${inline(m[1] ?? '')}</strong>` },
  { re: /^\*(?=\S)([^*]*?\S)\*/, render: (m) => `<em>${inline(m[1] ?? '')}</em>` },
  { re: /^_(?=\S)([^_]*?\S)_(?![A-Za-z0-9])/, render: (m) => `<em>${inline(m[1] ?? '')}</em>` },
];

/** Inline Markdown (code, images, links, bold, italics) to escaped HTML. */
export function inline(text: string): string {
  let out = '';
  let plain = '';
  let i = 0;
  while (i < text.length) {
    const rest = text.slice(i);
    const ch = text[i] ?? '';
    // Rules start only at these characters; a backslash escapes the next one.
    if (ch === '\\' && i + 1 < text.length && /[\\`*_[\]()!#>-]/.test(text[i + 1] ?? '')) {
      plain += text[i + 1];
      i += 2;
      continue;
    }
    let matched = false;
    if ('`![*_'.includes(ch)) {
      for (const rule of INLINE_RULES) {
        const m = rule.re.exec(rest);
        if (m) {
          out += escapeHtml(plain) + rule.render(m);
          plain = '';
          i += m[0].length;
          matched = true;
          break;
        }
      }
    }
    if (!matched) {
      plain += ch;
      i++;
    }
  }
  return out + escapeHtml(plain);
}

const FENCE = /^\s*```/;
const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const BULLET = /^\s*[-*+]\s+(.*)$/;
const NUMBERED = /^\s*(\d{1,6})[.)]\s+(.*)$/;
const QUOTE = /^\s*>\s?(.*)$/;
const TABLE_DIVIDER = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());

/** True for a line that starts a block other than a paragraph. */
function startsBlock(line: string, next: string | undefined): boolean {
  return (
    FENCE.test(line) ||
    HEADING.test(line) ||
    RULE.test(line) ||
    BULLET.test(line) ||
    NUMBERED.test(line) ||
    QUOTE.test(line) ||
    (line.includes('|') && next !== undefined && TABLE_DIVIDER.test(next))
  );
}

/**
 * A post's Markdown body to safe HTML. `#` and `##` become h2 (the page's h1
 * is the title), `###` h3, deeper headings h4.
 */
export function renderBlogMarkdown(source: string): string {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    if (line.trim() === '') {
      i++;
      continue;
    }
    if (FENCE.test(line)) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !FENCE.test(lines[i] ?? '')) body.push(lines[i++] ?? '');
      i++;
      out.push(`<pre><code>${escapeHtml(body.join('\n'))}</code></pre>`);
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      const depth = heading[1]?.length ?? 2;
      const tag = depth <= 2 ? 'h2' : depth === 3 ? 'h3' : 'h4';
      out.push(`<${tag}>${inline(heading[2] ?? '')}</${tag}>`);
      i++;
      continue;
    }
    if (RULE.test(line)) {
      out.push('<hr>');
      i++;
      continue;
    }
    if (QUOTE.test(line)) {
      const body: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i] ?? '')) {
        body.push(QUOTE.exec(lines[i] ?? '')?.[1] ?? '');
        i++;
      }
      out.push(`<blockquote>${renderBlogMarkdown(body.join('\n'))}</blockquote>`);
      continue;
    }
    if (BULLET.test(line) || NUMBERED.test(line)) {
      const ordered = !BULLET.test(line);
      const pattern = ordered ? NUMBERED : BULLET;
      const items: string[] = [];
      const start = ordered ? Number(NUMBERED.exec(line)?.[1] ?? 1) : 1;
      while (i < lines.length && pattern.test(lines[i] ?? '')) {
        const m = pattern.exec(lines[i] ?? '');
        items.push(ordered ? (m?.[2] ?? '') : (m?.[1] ?? ''));
        i++;
        // Indented continuation lines belong to the item.
        while (
          i < lines.length &&
          /^\s{2,}\S/.test(lines[i] ?? '') &&
          !pattern.test(lines[i] ?? '')
        ) {
          items[items.length - 1] += ` ${(lines[i] ?? '').trim()}`;
          i++;
        }
      }
      const tag = ordered ? 'ol' : 'ul';
      const startAttr = ordered && start !== 1 ? ` start="${start}"` : '';
      out.push(
        `<${tag}${startAttr}>${items.map((it) => `<li>${inline(it)}</li>`).join('')}</${tag}>`,
      );
      continue;
    }
    if (line.includes('|') && TABLE_DIVIDER.test(lines[i + 1] ?? '')) {
      const header = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? '').includes('|') && (lines[i] ?? '').trim()) {
        rows.push(cells(lines[i] ?? ''));
        i++;
      }
      const head = header.map((c) => `<th>${inline(c)}</th>`).join('');
      const body = rows
        .map((r) => `<tr>${header.map((_, j) => `<td>${inline(r[j] ?? '')}</td>`).join('')}</tr>`)
        .join('');
      out.push(`<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`);
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && (lines[i] ?? '').trim() !== '') {
      const current = lines[i] ?? '';
      if (para.length > 0 && startsBlock(current, lines[i + 1])) break;
      para.push(current.trim());
      i++;
    }
    out.push(`<p>${inline(para.join(' '))}</p>`);
  }
  return out.join('\n');
}

/** The text of a post's Markdown, for descriptions and word counts. */
export function markdownToText(source: string): string {
  return renderBlogMarkdown(source)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}
