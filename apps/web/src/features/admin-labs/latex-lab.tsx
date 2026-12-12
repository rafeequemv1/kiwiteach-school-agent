import { useDeferredValue, useMemo, useState } from 'react';
import { t } from '../../i18n';
import { QuietButton } from '../../ui';
import { MathText } from '../question-bank/math';
import { Panel, ProblemList, TextArea } from './lab-ui';
import { ChapterLatexCheck } from './latex-chapter-check';
import { latexProblems } from './latex-check';

const SAMPLE = String.raw`A body of mass $m = 2\,\text{kg}$ moves with speed $v$. Its kinetic energy is $\frac{1}{2}mv^2$.
The reaction \ce{2H2 + O2 -> 2H2O} releases heat; $\Delta H < 0$.
Which is correct? $\sqrt{\dfrac{2E}{m}}$ or $x^{2$`;

/**
 * Admin → LaTeX lab: type question text in the bank's LaTeX shorthand and see
 * it drawn by the renderer every question screen uses, with its problems
 * listed; then check a whole chapter for questions that do not render.
 */
export function LatexLab() {
  const [text, setText] = useState('');
  const shown = useDeferredValue(text);
  const problems = useMemo(() => latexProblems(shown), [shown]);
  return (
    <div className="grid min-w-0 gap-5">
      <Panel title={t('latex.preview')}>
        <TextArea
          label={t('latex.input')}
          hint={t('latex.inputHint')}
          rows={6}
          maxLength={20_000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div>
          <QuietButton className="border border-kiwi-border" onClick={() => setText(SAMPLE)}>
            {t('latex.sample')}
          </QuietButton>
        </div>
        {shown.trim() && (
          <>
            <div
              aria-live="polite"
              className="min-w-0 overflow-x-auto whitespace-pre-wrap rounded-xl border border-kiwi-border bg-white p-4 text-black"
            >
              <MathText text={shown} />
            </div>
            <h3 className="font-medium text-sm">{t('latex.problems')}</h3>
            <ProblemList problems={problems} />
          </>
        )}
      </Panel>
      <ChapterLatexCheck />
    </div>
  );
}
