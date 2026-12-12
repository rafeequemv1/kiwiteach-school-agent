import { type CSSProperties, useState } from 'react';
import { t } from '../../../i18n';
import { cleanBlock } from './clean-text';
import { RichText } from './rich-text';
import '../../class-tests/print/paper.css';
import { parseDescriptive, type WrittenPaper, type WrittenQuestion } from './parse-skills';
import { DownloadButton, fileName, PrintButton, saveFile, usePrint } from './print';

/**
 * A descriptive (short and long answer) paper the assistant wrote, in the
 * printed paper's style (class-tests/print): header with class, time and
 * marks, sections, marks against each question, ruled answer space when
 * printed, and the marking scheme on its own page if asked for.
 */
export function DescriptivePaper({ source }: { source: string }) {
  const paper = parseDescriptive(source);
  const [scheme, setScheme] = useState(false);
  const { print, portal } = usePrint();
  if (paper.sections.length === 0) {
    return <p className="text-kiwi-muted text-sm">{t('made.unreadable')}</p>;
  }
  const title = paper.title || t('skills.descriptive');
  return (
    <figure className="grid min-w-0 gap-3">
      <figcaption className="sr-only">{t('skills.descriptive')}</figcaption>
      <div className="paper rounded-xl border border-kiwi-border bg-white p-4 font-serif text-[13px] sm:p-5">
        <PaperBody paper={paper} title={title} scheme={scheme} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={scheme}
          onClick={() => setScheme((s) => !s)}
          className="inline-flex items-center rounded-lg border border-kiwi-border bg-kiwi-surface px-2.5 py-1.5 font-medium text-[12px] text-kiwi-text-2 hover:bg-kiwi-hover"
        >
          {scheme ? t('skills.hideScheme') : t('skills.showScheme')}
        </button>
        <PrintButton
          label={t('skills.printPaper')}
          onClick={() => print(<PaperBody paper={paper} title={title} lines />)}
        />
        <PrintButton
          label={t('skills.printWithScheme')}
          onClick={() =>
            print(
              <>
                <PaperBody paper={paper} title={title} lines />
                <div className="made-page-break" />
                <SchemeBody paper={paper} title={title} />
              </>,
            )
          }
        />
        <DownloadButton
          label={t('skills.markdown')}
          onClick={() =>
            saveFile(
              `${fileName(title, 'paper')}.md`,
              'text/markdown;charset=utf-8',
              cleanBlock(source),
            )
          }
        />
      </div>
      {portal}
    </figure>
  );
}

function Header({ paper, title }: { paper: WrittenPaper; title: string }) {
  const details = [
    paper.className && t('paper.class', { value: paper.className }),
    paper.subject && t('skills.subject', { value: paper.subject }),
    paper.time && t('paper.duration', { value: paper.time }),
    paper.totalMarks > 0 && t('paper.maxMarks', { value: paper.totalMarks }),
  ].filter(Boolean) as string[];
  return (
    <header className="paper-keep mb-[1em] border-black border-b-[1.5pt] pb-[0.5em] text-center">
      <h2 className="font-bold text-[1.15em]">
        <RichText text={title} />
      </h2>
      {details.length > 0 && (
        <p className="mt-[0.4em] flex flex-wrap justify-between gap-x-4 border-black border-t-[0.5pt] pt-[0.3em] font-semibold text-[0.9em]">
          {details.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </p>
      )}
    </header>
  );
}

/** Ruled answer lines on the printed paper: about two per mark. */
const lineStyle = (q: WrittenQuestion) =>
  ({ '--lines': Math.min(14, Math.max(3, Math.round((q.marks ?? 2) * 2))) }) as CSSProperties;

function PaperBody({
  paper,
  title,
  scheme = false,
  lines = false,
}: {
  paper: WrittenPaper;
  title: string;
  scheme?: boolean;
  lines?: boolean;
}) {
  let n = 0;
  return (
    <article aria-label={title} className="paper text-black">
      <Header paper={paper} title={title} />
      {paper.sections.map((s, i) => (
        <section key={i} className="mb-[0.8em]">
          {s.title && (
            <h3 className="paper-section-title mb-[0.5em] text-center font-bold uppercase tracking-wide">
              <RichText text={s.title} />
            </h3>
          )}
          <ol className="grid gap-[0.7em]">
            {s.questions.map((q) => {
              n += 1;
              return (
                <li key={q.n} className="paper-question">
                  <div className="flex gap-2">
                    <span className="shrink-0 font-semibold">{n}.</span>
                    <span className="min-w-0 flex-1 whitespace-pre-line">
                      <RichText text={q.text} />
                    </span>
                    {q.marks !== null && (
                      <span className="shrink-0 font-semibold">[{q.marks}]</span>
                    )}
                  </div>
                  {scheme && q.answer && (
                    <p className="mt-1 ml-5 whitespace-pre-line rounded-md bg-emerald-50 px-2 py-1 font-sans text-[12px] text-emerald-900">
                      <strong>{t('skills.scheme')}:</strong> <RichText text={q.answer} />
                    </p>
                  )}
                  {lines && <div className="made-lines mt-1 ml-5" style={lineStyle(q)} />}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </article>
  );
}

function SchemeBody({ paper, title }: { paper: WrittenPaper; title: string }) {
  const all = paper.sections.flatMap((s) => s.questions);
  return (
    <article className="paper text-black">
      <h2 className="paper-keep mb-[0.8em] border-black border-b-[1.5pt] pb-[0.4em] text-center font-bold text-[1.1em]">
        {t('skills.schemeFor', { name: title })}
      </h2>
      <ol className="grid gap-[0.6em]">
        {all.map((q, i) => (
          <li key={q.n} className="paper-question flex gap-2">
            <span className="shrink-0 font-semibold">{i + 1}.</span>
            <span className="min-w-0 flex-1 whitespace-pre-line">
              <RichText text={q.answer || '—'} />
            </span>
            {q.marks !== null && <span className="shrink-0 font-semibold">[{q.marks}]</span>}
          </li>
        ))}
      </ol>
    </article>
  );
}
