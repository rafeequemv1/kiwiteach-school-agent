import type { BankQuestion } from '@kiwiteach/shared';
import { useRef, useState } from 'react';
import { t } from '../../i18n';
import { Button, QuietButton } from '../../ui';
import { MathText } from '../question-bank/math';
import { failureText } from '../review/errors';
import { QuestionEdit } from '../review/question-edit';
import { useReviewChapters } from '../review/use-review';
import { Panel, problemText, SELECT } from './lab-ui';
import { type LatexProblem, latexProblems } from './latex-check';
import { labQuestions } from './use-labs';

type FieldProblems = { field: string; problems: LatexProblem[] };
type Finding = { question: BankQuestion; fields: FieldProblems[] };

/** Every piece of a question that is rendered as LaTeX, with its label. */
export function questionProblems(q: BankQuestion): FieldProblems[] {
  const parts: [string, string | null][] = [
    [t('latex.field.question'), q.questionText],
    ...q.options.map((o, i): [string, string] => [t('latex.field.option', { n: i + 1 }), o]),
    ...(q.columnA ?? []).map((o, i): [string, string] => [`A${i + 1}`, o]),
    ...(q.columnB ?? []).map((o, i): [string, string] => [`B${i + 1}`, o]),
    [t('latex.field.explanation'), q.explanation],
  ];
  return parts.flatMap(([field, text]) => {
    const problems = text ? latexProblems(text) : [];
    return problems.length > 0 ? [{ field, problems }] : [];
  });
}

/** Admin → LaTeX lab: render a chapter's live questions and list those that fail. */
export function ChapterLatexCheck() {
  const chapters = useReviewChapters();
  const [chapterId, setChapterId] = useState('');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ findings: Finding[]; total: number } | null>(null);
  const findings = result?.findings ?? null;
  const [error, setError] = useState<unknown>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const run = useRef(0);

  async function check() {
    const mine = ++run.current;
    setResult(null);
    setError(null);
    setEditing(null);
    const found: Finding[] = [];
    let done = 0;
    try {
      let cursor: string | undefined;
      do {
        const page = await labQuestions(chapterId, cursor);
        if (run.current !== mine) return;
        for (const question of page.questions) {
          const fields = questionProblems(question);
          if (fields.length > 0) found.push({ question, fields });
        }
        done += page.questions.length;
        setProgress({ done, total: page.total });
        cursor = page.nextCursor ?? undefined;
        // Let the page paint between pages of a long chapter.
        await new Promise((r) => setTimeout(r, 0));
      } while (cursor);
      setResult({ findings: found, total: done });
    } catch (err) {
      setError(err);
    } finally {
      if (run.current === mine) setProgress(null);
    }
  }

  const collections = new Map(chapters.data?.collections.map((c) => [c.id, c.name]));
  return (
    <Panel title={t('latex.check')}>
      <p className="text-kiwi-muted text-sm">{t('latex.checkHint')}</p>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-w-0 items-center gap-2 text-sm">
          {t('latex.chapter')}
          <select
            value={chapterId}
            onChange={(e) => setChapterId(e.target.value)}
            className={`${SELECT} min-w-0 max-w-full`}
          >
            <option value="">{t('latex.pickChapter')}</option>
            {chapters.data?.chapters.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {[collections.get(ch.collectionId), ch.subjectName, ch.name]
                  .filter(Boolean)
                  .join(' · ')}{' '}
                ({ch.questionCount})
              </option>
            ))}
          </select>
        </label>
        <Button disabled={!chapterId || progress !== null} onClick={() => void check()}>
          {t('latex.run')}
        </Button>
      </div>
      {Boolean(chapters.error || error) && (
        <p role="alert" className="text-kiwi-danger text-sm">
          {failureText(chapters.error ?? error)}
        </p>
      )}
      <p aria-live="polite" className="text-sm">
        {progress
          ? t('latex.running', progress)
          : result &&
            (result.findings.length === 0
              ? t('latex.allClean', { total: result.total })
              : t('latex.result', { bad: result.findings.length, total: result.total }))}
      </p>
      {findings && findings.length > 0 && (
        <ul className="grid gap-2">
          {findings.map(({ question, fields }) => (
            <li
              key={question.id}
              className="grid min-w-0 gap-2 rounded-xl border border-kiwi-border p-3"
            >
              <div className="line-clamp-3 min-w-0 overflow-hidden text-sm">
                <MathText text={question.questionText} />
              </div>
              <ul className="grid gap-1 text-kiwi-danger text-xs">
                {fields.map((f) => (
                  <li key={f.field} className="break-words">
                    <span className="font-medium">{f.field}:</span>{' '}
                    {f.problems.map(problemText).join(' · ')}
                  </li>
                ))}
              </ul>
              {editing === question.id ? (
                <QuestionEdit question={question} onClose={() => setEditing(null)} />
              ) : (
                <div>
                  <QuietButton
                    className="border border-kiwi-border"
                    onClick={() => setEditing(question.id)}
                  >
                    {t('latex.edit')}
                  </QuietButton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
