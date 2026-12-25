import { answerText } from '@kiwiteach/questions/scoring';
import type { BankQuestion, MatchTable, QuestionTableRow } from '@kiwiteach/shared';
import { useState } from 'react';
import { Dialog } from '../../../dialog';
import { t } from '../../../i18n';
import { Button, QuietButton } from '../../../ui';
import { rightOptions } from '../../question-bank/answer-value';
import { renderMath } from '../../question-bank/math';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

interface PrintOptions {
  answers: boolean;
  explanations: boolean;
  details: boolean;
  figures: boolean;
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A table printed in the question, and the words under it. */
function tableHtml(table: MatchTable): string {
  const row = (cells: readonly string[], tag: 'th' | 'td') =>
    `<tr>${cells.map((c) => `<${tag}>${renderMath(c)}</${tag}>`).join('')}</tr>`;
  const after = table.after ? `<p>${renderMath(table.after)}</p>` : '';
  return `<table class="match"><thead>${row(table.head, 'th')}</thead><tbody>${table.rows
    .map((r) => row(r, 'td'))
    .join('')}</tbody></table>${after}`;
}

/** The explanation, then its diagram with the diagram's note. */
function explanationHtml(q: BankQuestion): string {
  const text = q.explanation ? `<p class="exp">${renderMath(q.explanation)}</p>` : '';
  const f = q.explanationFigure;
  if (!f) return text;
  const note = f.note ? `<p class="exp">${renderMath(f.note)}</p>` : '';
  return `${text}<img src="${escapeHtml(f.url)}" alt="" class="fig" />${note}`;
}

/** The printable page: questions as numbered blocks, with what the operator asked for. */
export function printHtml(rows: readonly QuestionTableRow[], o: PrintOptions, title: string) {
  const items = rows.map((r, i) => {
    const q = r.question;
    const details = o.details
      ? `<p class="meta">${escapeHtml(
          [
            r.orphan ? t('qtable.orphan') : r.chapterName,
            q.difficulty,
            q.topicTag,
            r.timeToSolve === null ? null : `${r.timeToSolve}s`,
            r.qualityRating === null ? null : `${r.qualityRating}/5`,
            q.id,
          ]
            .filter(Boolean)
            .join(' · '),
        )}</p>`
      : '';
    const figure =
      o.figures && q.figureUrl ? `<img src="${escapeHtml(q.figureUrl)}" alt="" class="fig" />` : '';
    const right = rightOptions(q, null);
    const known = answerText(q);
    const options = q.options
      .map(
        (opt, j) =>
          `<li class="${o.answers && right.includes(j) ? 'right' : ''}">(${LETTERS[j]}) ${renderMath(opt)}</li>`,
      )
      .join('');
    const answer =
      o.answers && known !== null && (q.options.length > 0 || q.kind === 'numeric')
        ? `<p class="ans">${escapeHtml(
            q.kind === 'numeric'
              ? t('bank.answerIs', { value: known })
              : t('qtable.answerIs', { letter: known }),
          )}</p>`
        : '';
    const explanation = o.explanations ? explanationHtml(q) : '';
    return `<section class="q"><p><b>${i + 1}.</b> ${renderMath(q.questionText)}</p>${q.matchTable ? tableHtml(q.matchTable) : ''}${figure}<ol>${options}</ol>${answer}${explanation}${details}</section>`;
  });
  const styles = [...document.querySelectorAll('link[rel="stylesheet"], style')]
    .map((el) => el.outerHTML)
    .join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>${styles}
<style>
body{background:#fff;color:#000;font:11pt/1.45 Georgia,serif;margin:12mm}
h1{font-size:14pt;margin:0 0 8mm}
.q{break-inside:avoid;margin:0 0 6mm}
.q ol{list-style:none;padding-left:4mm;margin:2mm 0}
.right{font-weight:bold}
.ans,.exp,.meta{margin:1mm 0;font-size:9.5pt}
.meta{color:#555}
.match{border-collapse:collapse;margin:2mm 0}
.match th,.match td{text-align:left;vertical-align:top;padding:0.5mm 4mm 0.5mm 0}
.fig{max-width:60%;max-height:60mm;display:block;margin:2mm 0}
@page{size:A4;margin:12mm}
</style></head><body><h1>${escapeHtml(title)}</h1>${items.join('\n')}</body></html>`;
}

/** Print or save as PDF the table's current page (the old QdbTablePdfModal). */
export function TablePrintDialog({
  rows,
  onClose,
}: {
  rows: QuestionTableRow[];
  onClose: () => void;
}) {
  const [o, setO] = useState<PrintOptions>({
    answers: true,
    explanations: false,
    details: true,
    figures: true,
  });
  const [blocked, setBlocked] = useState(false);
  const toggles = ['answers', 'explanations', 'details', 'figures'] as const;

  function print() {
    const win = window.open('', '_blank');
    if (!win) {
      setBlocked(true);
      return;
    }
    win.document.open();
    win.document.write(printHtml(rows, o, t('qtable.printTitle', { count: rows.length })));
    win.document.close();
    // Give the copied stylesheets and figures a moment to load before the print dialog.
    setTimeout(() => {
      win.focus();
      win.print();
    }, 800);
    onClose();
  }

  return (
    <Dialog label={t('qtable.print')} onClose={onClose}>
      <div className="grid w-full max-w-sm gap-4 rounded-2xl border border-kiwi-border bg-kiwi-surface p-5 text-kiwi-text shadow-raised">
        <h2 className="font-semibold">{t('qtable.printTitle', { count: rows.length })}</h2>
        <p className="text-kiwi-muted text-sm">{t('qtable.printHint')}</p>
        <div className="grid gap-2">
          {toggles.map((k) => (
            <label key={k} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={o[k]}
                onChange={(e) => setO((prev) => ({ ...prev, [k]: e.target.checked }))}
              />
              {t(`qtable.printOpt.${k}`)}
            </label>
          ))}
        </div>
        {blocked && (
          <p role="alert" className="text-rose-600 text-sm">
            {t('qtable.popupBlocked')}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <QuietButton onClick={onClose}>{t('review.cancel')}</QuietButton>
          <Button onClick={print}>{t('qtable.printNow')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
