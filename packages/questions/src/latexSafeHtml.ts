/** Find byte index just after the matching `</table>` for a fragment that starts with `<table`. Handles nested tables. */
export function findClosingTableTagEnd(html: string): number {
  const lower = html.toLowerCase();
  if (!lower.startsWith('<table')) return -1;
  let depth = 1;
  let pos = lower.indexOf('>', 0) + 1;
  while (pos < html.length && depth > 0) {
    const openAt = lower.indexOf('<table', pos);
    const closeAt = lower.indexOf('</table>', pos);
    if (closeAt === -1) return -1;
    if (openAt !== -1 && openAt < closeAt) {
      depth++;
      pos = openAt + 6;
    } else {
      depth--;
      pos = closeAt + '</table>'.length;
      if (depth === 0) return pos;
    }
  }
  return -1;
}

export function sanitizeInlineTableHtml(html: string): string {
  try {
    const doc = new DOMParser().parseFromString(html.trim(), 'text/html');
    const table = doc.querySelector('table');
    if (!table) return '';
    table.querySelectorAll('*').forEach((el) => {
      const tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE') {
        el.remove();
        return;
      }
      [...el.attributes].forEach((attr) => {
        const n = attr.name.toLowerCase();
        if (tag === 'TD' || tag === 'TH') {
          if (n !== 'colspan' && n !== 'rowspan') el.removeAttribute(attr.name);
        } else if (tag === 'IMG') {
          if (n !== 'src' && n !== 'alt') el.removeAttribute(attr.name);
        } else {
          el.removeAttribute(attr.name);
        }
      });
      if (tag === 'IMG') {
        const src = el.getAttribute('src') || '';
        if (!/^https?:\/\//i.test(src) && !src.startsWith('data:image/')) {
          el.removeAttribute('src');
        }
        (el as HTMLImageElement).className = 'max-h-44 max-w-full object-contain mx-auto';
      }
    });
    table.className =
      'pyq-inline-table desc-exam-table w-full my-1 bg-transparent text-[1em] text-black';
    return table.outerHTML;
  } catch {
    return '';
  }
}

const SAFE_HTML_TAGS = new Set([
  'P',
  'DIV',
  'SPAN',
  'BR',
  'B',
  'I',
  'STRONG',
  'EM',
  'U',
  'SUB',
  'SUP',
  'UL',
  'OL',
  'LI',
  'TABLE',
  'THEAD',
  'TBODY',
  'TFOOT',
  'TR',
  'TH',
  'TD',
  'CAPTION',
  'HR',
  'PRE',
  'CODE',
]);

export function sanitizeSafeHtmlTree(root: HTMLElement): void {
  const all = Array.from(root.querySelectorAll('*'));
  for (const el of all) {
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT') {
      el.remove();
      continue;
    }
    if (!SAFE_HTML_TAGS.has(tag)) {
      const parent = el.parentNode;
      if (!parent) {
        el.remove();
        continue;
      }
      while (el.firstChild) parent.insertBefore(el.firstChild, el);
      el.remove();
      continue;
    }
    [...el.attributes].forEach((attr) => {
      const n = attr.name.toLowerCase();
      if (n.startsWith('on') || n === 'style' || n === 'srcdoc') {
        el.removeAttribute(attr.name);
        return;
      }
      if (tag === 'TD' || tag === 'TH') {
        if (n !== 'colspan' && n !== 'rowspan' && n !== 'class') el.removeAttribute(attr.name);
        return;
      }
      if (
        tag === 'DIV' ||
        tag === 'SPAN' ||
        tag === 'P' ||
        tag === 'TABLE' ||
        tag === 'PRE' ||
        tag === 'CODE'
      ) {
        if (n === 'class') {
          // Keep only known utility classes (e.g. table-scroll)
          const allowed = (attr.value || '')
            .split(/\s+/)
            .filter(
              (c: string) =>
                c === 'table-scroll' ||
                c === 'math-content' ||
                c === 'desc-flowchart' ||
                c === 'desc-exam-table' ||
                c === 'desc-flow' ||
                c === 'desc-flow-box' ||
                c === 'desc-flow-arrow' ||
                c.startsWith('pyq-'),
            )
            .join(' ');
          if (allowed) el.setAttribute('class', allowed);
          else el.removeAttribute('class');
        } else {
          el.removeAttribute(attr.name);
        }
        return;
      }
      el.removeAttribute(attr.name);
    });
  }

  // Prefer converting leftover ASCII flowchart <pre> into boxes if still present
  // (formatDescriptiveStem usually already did this). Leave plain <pre> unstyled dark.

  root.querySelectorAll('div.desc-flow').forEach((flow) => {
    flow.classList.add(
      'desc-flow',
      'my-2',
      'flex',
      'w-full',
      'max-w-[90mm]',
      'flex-col',
      'items-stretch',
      'bg-white',
      'text-[1em]',
      'leading-[inherit]',
      'text-black',
    );
  });
  root.querySelectorAll('div.desc-flow-box').forEach((box) => {
    box.classList.add(
      'desc-flow-box',
      'border',
      'border-black',
      'bg-white',
      'px-2',
      'py-1.5',
      'text-center',
      'text-[1em]',
      'font-normal',
      'leading-[inherit]',
      'text-black',
    );
  });
  root.querySelectorAll('div.desc-flow-arrow').forEach((arrow) => {
    arrow.classList.add(
      'desc-flow-arrow',
      'flex',
      'h-[1.15em]',
      'items-center',
      'justify-center',
      'bg-transparent',
      'text-[1em]',
      'leading-none',
      'text-black',
    );
    if (!String(arrow.textContent || '').trim()) arrow.textContent = '↓';
  });

  root.querySelectorAll('table').forEach((table) => {
    table.classList.add(
      'desc-exam-table',
      'border-collapse',
      'w-full',
      'my-2',
      'bg-white',
      'text-[1em]',
      'leading-[inherit]',
      'text-black',
      '[&_td]:border',
      '[&_td]:border-black',
      '[&_td]:bg-white',
      '[&_td]:px-1.5',
      '[&_td]:py-1',
      '[&_th]:border',
      '[&_th]:border-black',
      '[&_th]:bg-white',
      '[&_th]:px-1.5',
      '[&_th]:py-1',
      '[&_th]:font-bold',
      '[&_th]:text-left',
      '[&_th]:text-black',
    );
    // Strip leftover tinted fills from model HTML
    table.querySelectorAll('td, th').forEach((cell) => {
      (cell as HTMLElement).style.backgroundColor = '';
      (cell as HTMLElement).style.background = '';
      (cell as HTMLElement).classList.remove('bg-zinc-50', 'bg-muted', 'bg-gray-100');
    });
    const parent = table.parentElement;
    if (
      parent &&
      parent !== root &&
      parent.tagName === 'DIV' &&
      parent.classList.contains('table-scroll')
    ) {
      return;
    }
    if (parent) {
      const wrap = root.ownerDocument.createElement('div');
      wrap.className = 'table-scroll';
      parent.insertBefore(wrap, table);
      wrap.appendChild(table);
    }
  });
}
