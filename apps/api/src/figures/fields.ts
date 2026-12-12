import type { FigureSource } from '@kiwiteach/shared';

/**
 * Where figure addresses live in the question tables, and how to find and
 * rewrite them: `url` columns hold one address; `json` columns (options,
 * option and stem image maps, a chapter's figure list) hold addresses as
 * string values, possibly inside HTML; `text` columns (question text,
 * explanation) hold pictures as <img src>, Markdown images or bare image
 * links.
 */

export type FieldKind = 'url' | 'json' | 'text';

export interface SourceSpec {
  table: 'question_bank_neet' | 'pyq_questions_neet' | 'reference_questions' | 'chapters';
  fields: Record<string, FieldKind>;
  /** Fields whose table check wants an absolute https address (written as <origin>/files/...). */
  absolute?: readonly string[];
}

export const SOURCES: Record<FigureSource, SourceSpec> = {
  bank: {
    table: 'question_bank_neet',
    fields: {
      figure_url: 'url',
      source_figure_url: 'url',
      stem_image_urls: 'json',
      option_image_urls: 'json',
      options: 'json',
      question_text: 'text',
      explanation: 'text',
    },
  },
  pyq: {
    table: 'pyq_questions_neet',
    fields: {
      image_url: 'url',
      source_figure_url: 'url',
      options: 'json',
      question_text: 'text',
      explanation: 'text',
      choice_a: 'text',
      choice_b: 'text',
      choice_c: 'text',
      choice_d: 'text',
    },
  },
  reference: {
    table: 'reference_questions',
    fields: { image_url: 'url', options: 'json', question_text: 'text', explanation: 'text' },
    absolute: ['image_url'],
  },
  chapter: { table: 'chapters', fields: { figures_metadata: 'json' } },
};

/** Addresses longer than this are not copied (the log keeps at most 2000 characters). */
const MAX_URL = 2000;
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|svg)(\?[^\s"'<>()]*)?$/i;
const IN_TEXT = [
  /<img\b[^>]*?\bsrc\s*=\s*["'](https?:\/\/[^"'\s]+)["']/gi,
  /!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/g,
  /https?:\/\/[^\s"'<>()\]]+\.(?:png|jpe?g|gif|webp|svg)(?:\?[^\s"'<>()\]]*)?/gi,
];

const isUrl = (s: string) => /^https?:\/\/\S+$/i.test(s) && s.length <= MAX_URL;

/** Picture addresses in free text. */
export function urlsInText(text: string): string[] {
  const out = new Set<string>();
  for (const re of IN_TEXT) {
    for (const m of text.matchAll(re)) {
      const url = (m[1] ?? m[0]).replace(/&amp;/g, '&');
      if (isUrl(url)) out.add(url);
    }
  }
  return [...out];
}

function walk(value: unknown, visit: (s: string) => string): unknown {
  if (typeof value === 'string') return visit(value);
  if (Array.isArray(value)) return value.map((v) => walk(v, visit));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, walk(v, visit)]),
    );
  }
  return value;
}

function parse(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}

/** Every http(s) address a value of this kind holds. */
export function findUrls(kind: FieldKind, value: unknown): string[] {
  if (typeof value !== 'string' || !/https?:\/\//i.test(value)) return [];
  if (kind === 'url') {
    const s = value.trim();
    return isUrl(s) ? [s] : [];
  }
  if (kind === 'text') return urlsInText(value);
  const out = new Set<string>();
  walk(parse(value), (s) => {
    const t = s.trim();
    if (isUrl(t)) out.add(t);
    else for (const u of urlsInText(s)) out.add(u);
    return s;
  });
  return [...out];
}

/** The value with each old address replaced; JSON stays valid JSON. Null when nothing changed. */
export function rewrite(kind: FieldKind, value: string, map: Map<string, string>): string | null {
  if (map.size === 0) return null;
  const swap = (s: string) => {
    const t = s.trim();
    const whole = map.get(t);
    if (whole !== undefined) return whole;
    let out = s;
    for (const [from, to] of map) {
      out = out.split(from).join(to);
      // In HTML the address may be written with &amp; for each &.
      if (from.includes('&')) out = out.split(from.replace(/&/g, '&amp;')).join(to);
    }
    return out;
  };
  let next: string;
  if (kind === 'json') {
    const data = parse(value);
    if (data === undefined) return null;
    next = JSON.stringify(walk(data, swap));
  } else {
    next = swap(value);
  }
  return next === value ? null : next;
}

/** True when the address is served by us (a same-origin path, or our own host). */
export function isOurs(url: string, ownHosts: readonly string[]): boolean {
  if (!/^https?:\/\//i.test(url)) return true;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return ownHosts.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().slice(0, 255);
  } catch {
    return '';
  }
}

export const looksLikeImage = (url: string) => IMAGE_EXT.test(url.split('#')[0] ?? '');
