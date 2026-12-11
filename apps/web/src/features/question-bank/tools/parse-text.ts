import { type Draft, emptyDraft } from './draft';

/**
 * Questions from exam-paper text: Word documents, Mathpix exports and pasted
 * text. Ported from the old app's local MCQ extractor (no AI): numbered
 * questions ("12." "Q12." "Q.12)"), options as (A)–(D), (1)–(4) or "A." on
 * their own lines, then an optional "Ans: B" line and "Solution:" text.
 * Unlike the old extractor, a question without an answer line is kept with no
 * answer, so the preview flags it instead of guessing (A).
 */

const QUESTION_START = /(?:^|\n)[ \t]*(?:Q(?:uestion)?\.?\s*)?(\d{1,4})[ \t]*([.)])[ \t]*(?=\S)/gi;
const ANSWER =
  /(?:^|\n)[ \t]*(?:Ans(?:wer)?|Correct(?:\s+answer)?|Key)\s*[.:\-–]\s*\(?([A-Fa-f1-6])\)?[^\n]*/i;
const SOLUTION = /(?:^|\n)[ \t]*(?:Sol(?:ution)?|Explanation|Hint)\s*[.:\-–]\s*/i;
const OPTION_LINE =
  /^[ \t]*\(?([A-Fa-f1-6])\)?[ \t]*[.)][ \t]*(\S.*)$|^[ \t]*\(([A-Fa-f1-6])\)[ \t]*(\S.*)$/;

/**
 * Question starts: numbers that count up by one, written like the first one
 * ("1." or "1)"), so options numbered "1)" inside a question are not taken
 * for questions.
 */
function starts(text: string): RegExpExecArray[] {
  const hits: RegExpExecArray[] = [];
  for (const hit of text.matchAll(QUESTION_START)) {
    const prev = hits.at(-1);
    if (prev && (Number(hit[1]) !== Number(prev[1]) + 1 || hit[2] !== prev[2])) continue;
    hits.push(hit as RegExpExecArray);
  }
  return hits;
}

function blocks(text: string): { num: string; body: string }[] {
  const hits = starts(text);
  return hits.map((hit, i) => {
    const start = (hit.index ?? 0) + hit[0].length;
    const end = hits[i + 1]?.index ?? text.length;
    return { num: hit[1] ?? '', body: text.slice(start, end).trim() };
  });
}

/** (A) one (B) two … on one line or several. */
function inlineOptions(work: string): { stem: string; options: string[] } | null {
  for (const keys of [
    ['A', 'B', 'C', 'D'],
    ['a', 'b', 'c', 'd'],
    ['1', '2', '3', '4'],
  ]) {
    const marks = keys.map((k) => new RegExp(`\\(\\s*${k}\\s*\\)`));
    const at: number[] = [];
    let from = 0;
    for (const mark of marks) {
      const found = mark.exec(work.slice(from));
      if (!found) break;
      at.push(from + found.index);
      from += found.index + found[0].length;
    }
    if (at.length < 4) continue;
    const stem = work.slice(0, at[0]).trim();
    const options = at.map((start, i) =>
      work
        .slice(start, at[i + 1] ?? work.length)
        .replace(/^\(\s*\w\s*\)/, '')
        .trim(),
    );
    if (stem && options.every(Boolean)) return { stem, options };
  }
  return null;
}

function lineOptions(work: string): { stem: string; options: string[] } | null {
  const lines = work.split('\n');
  const first = lines.findIndex((l) => OPTION_LINE.test(l));
  if (first < 1) return null;
  const options: string[] = [];
  for (const l of lines.slice(first)) {
    const m = OPTION_LINE.exec(l);
    if (m) options.push((m[2] ?? m[4] ?? '').trim());
    else if (options.length > 0 && l.trim()) options[options.length - 1] += ` ${l.trim()}`;
  }
  if (options.length < 2) return null;
  return { stem: lines.slice(0, first).join('\n').trim(), options };
}

export function parseQuestionText(text: string): Draft[] {
  const clean = text.replace(/\r\n?/g, '\n').replace(/ /g, ' ');
  const out: Draft[] = [];
  for (const { num, body } of blocks(clean)) {
    let work = body;
    let answer = '';
    let explanation = '';
    const ans = ANSWER.exec(work);
    if (ans) {
      answer = ans[1] ?? '';
      explanation = work
        .slice((ans.index ?? 0) + ans[0].length)
        .replace(SOLUTION, '')
        .trim();
      work = work.slice(0, ans.index).trim();
    } else {
      const sol = SOLUTION.exec(work);
      if (sol) {
        explanation = work.slice((sol.index ?? 0) + sol[0].length).trim();
        work = work.slice(0, sol.index).trim();
      }
    }
    const parsed = lineOptions(work) ?? inlineOptions(work);
    const draft = emptyDraft(`Q${num}`);
    draft.questionText = (parsed?.stem ?? work).trim();
    draft.options = parsed?.options ?? [];
    draft.answer = answer;
    draft.explanation = explanation;
    out.push(draft);
  }
  return out;
}
