import { type RefImportFormat, type RefImportRow, stemHash } from '@kiwiteach/shared';
import type * as z from 'zod';
import { answerIndex } from '../tools/check';
import { htmlText, readDocx } from '../tools/docx';
import { parseQuestionText } from '../tools/parse-text';

/**
 * Reading source papers for the reference bank (decision 0023), in the
 * browser and without AI: Mathpix HTML and Markdown exports, a paper's own
 * HTML, Word and pasted text all go through the content tools' question
 * parser. Maths is kept as $…$; the first https picture in a question becomes
 * its image URL. Unlike a bank import, missing options or answers are only
 * flagged: reference questions may be incomplete until they are promoted.
 */

type Format = z.infer<typeof RefImportFormat>;
const IMAGE = /\[\[img:(https:\/\/[^\]\s]+)\]\]/g;

/** Inline and display maths in the old app's $…$ shorthand. */
function dollars(text: string): string {
  return text
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, tex: string) => `$$${tex.trim()}$$`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, tex: string) => `$${tex.trim()}$`);
}

/**
 * Text from exported HTML: MathML keeps its TeX annotation (MathJax's SVG
 * drawing is dropped), MathJax script tags become $…$, and https pictures
 * become [[img:url]] markers.
 */
export function paperHtmlText(html: string): string {
  const work = html
    .replace(/<math\b[\s\S]*?<\/math>/gi, (m) => {
      const tex =
        /<annotation[^>]*encoding="application\/x-tex"[^>]*>([\s\S]*?)<\/annotation>/i.exec(m)?.[1];
      return tex ? ` $${tex.trim()}$ ` : '';
    })
    .replace(
      /<script[^>]*type="math\/tex(; ?mode=display)?"[^>]*>([\s\S]*?)<\/script>/gi,
      (_, display: string | undefined, tex: string) =>
        display ? ` $$${tex.trim()}$$ ` : ` $${tex.trim()}$ `,
    )
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, '')
    .replace(/<img\b[^>]*?\bsrc="(https:\/\/[^"\s]+)"[^>]*>/gi, '\n[[img:$1]]\n');
  return dollars(htmlText(work))
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim();
}

/** Text from Mathpix Markdown: pictures as markers, \( \) maths as $…$. */
export function markdownText(md: string): string {
  return dollars(md.replace(/!\[[^\]]*\]\((https:\/\/[^)\s]+)[^)]*\)/g, '\n[[img:$1]]\n'));
}

/** Exam and year guessed from a file name such as "NEET-2021-paper.html". */
export function paperFromName(name: string): { exam: string; year: number | null } {
  const year = /(?:^|\D)((?:19|20)\d{2})(?:\D|$)/.exec(name)?.[1];
  const exam = /\b(neet|jee|aiims|kcet|cbse|ncert)\b/i.exec(name.replace(/[_-]/g, ' '))?.[1];
  return { exam: exam ? exam.toUpperCase() : '', year: year ? Number(year) : null };
}

export interface RefPreview {
  line: string;
  row: RefImportRow | null;
  /** Shown in the preview; only `empty` and `duplicate_file` keep a row out. */
  flags: ('empty' | 'few_options' | 'no_answer' | 'duplicate_file' | 'image')[];
}

/** Questions from paper text, checked for the preview. */
export function refRows(text: string): RefPreview[] {
  const seen = new Set<string>();
  return parseQuestionText(text).map((d) => {
    let imageUrl: string | null = null;
    const strip = (s: string) =>
      s
        .replace(IMAGE, (_, url: string) => {
          imageUrl ??= url;
          return '';
        })
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    const questionText = strip(d.questionText);
    const options = d.options.map(strip).filter(Boolean).slice(0, 6);
    const correct = answerIndex(d.answer, options);
    const flags: RefPreview['flags'] = [];
    if (!questionText) flags.push('empty');
    if (options.length < 2) flags.push('few_options');
    if (correct === null || correct >= options.length) flags.push('no_answer');
    if (imageUrl) flags.push('image');
    const hash = stemHash(questionText);
    if (questionText && seen.has(hash)) flags.push('duplicate_file');
    seen.add(hash);
    const keep = !flags.includes('empty') && !flags.includes('duplicate_file');
    const row: RefImportRow = {
      questionText: questionText.slice(0, 20_000),
      options,
      correctIndex: correct !== null && correct < options.length ? correct : null,
      explanation: strip(d.explanation).slice(0, 20_000),
      type: 'mcq',
      sourceNumber: d.line.replace(/^Q/, '').slice(0, 20),
      imageUrl,
    };
    return {
      line: d.line,
      row: keep ? row : null,
      flags,
    };
  });
}

export const REF_ACCEPT = '.html,.htm,.md,.mmd,.txt,.docx';

/** A source file as paper text, with the import format it counts as. */
export async function readRefFile(
  file: File,
  htmlKind: 'mathpix-html' | 'paper-html',
): Promise<{ format: Format; text: string }> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.docx')) {
    return { format: 'text', text: await readDocx(await file.arrayBuffer()) };
  }
  const raw = await file.text();
  if (/\.html?$/.test(name)) return { format: htmlKind, text: paperHtmlText(raw) };
  if (/\.(md|mmd)$/.test(name)) return { format: 'markdown', text: markdownText(raw) };
  return { format: 'text', text: dollars(raw) };
}
