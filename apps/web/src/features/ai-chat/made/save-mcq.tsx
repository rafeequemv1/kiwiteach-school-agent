import type { CreateAiMcqTestBody } from '@kiwiteach/shared';
import { BookmarkPlus, ExternalLink, Printer } from 'lucide-react';
import { useState } from 'react';
import type * as z from 'zod';
import { t } from '../../../i18n';
import { TESTS_PATH } from '../../class-tests/paths';
import { useCreateAiMcqTest } from '../../class-tests/use-class-tests';
import { failureText } from '../../review/errors';
import { usePath } from '../../shell/route';
import { TOOL_BUTTON } from './print';

type Body = z.input<typeof CreateAiMcqTestBody>;

export interface Unanswered {
  id: string;
  /** Its number on the paper. */
  number: number;
  options: number;
}

/**
 * "Save as class test" for an MCQ paper the assistant wrote. The questions
 * become the school's own questions. When the paper gave no answer for some
 * of them, the teacher may pick those answers first in a small table, or save
 * them unanswered (set later in the test; the answer key then shows a dash).
 */
export function SaveMcqTest({
  schoolId,
  body,
  unanswered,
  onAnswer,
}: {
  schoolId: string | undefined;
  body: () => Body;
  unanswered: Unanswered[];
  onAnswer: (id: string, answer: number) => void;
}) {
  const save = useCreateAiMcqTest(schoolId ?? '');
  const [, navigate] = usePath();
  const [asking, setAsking] = useState(false);
  if (!schoolId) return null;
  const made = save.data?.test;
  if (made) {
    return (
      <span className="flex w-full flex-wrap items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[12px] text-emerald-900">
        <span role="status" className="min-w-0 flex-1">
          {t('written.saved', { name: made.name, count: made.questionCount })}
        </span>
        <button
          type="button"
          className={TOOL_BUTTON}
          onClick={() => navigate(`${TESTS_PATH}/${schoolId}/${made.id}`)}
        >
          <ExternalLink aria-hidden="true" className="size-4" />
          {t('written.open')}
        </button>
        <button
          type="button"
          className={TOOL_BUTTON}
          onClick={() => navigate(`${TESTS_PATH}/${schoolId}/${made.id}/print`)}
        >
          <Printer aria-hidden="true" className="size-4" />
          {t('written.print')}
        </button>
      </span>
    );
  }
  const go = () => {
    setAsking(false);
    save.mutate(body());
  };
  return (
    <>
      <button
        type="button"
        className={TOOL_BUTTON}
        disabled={save.isPending}
        aria-expanded={asking}
        onClick={() => (unanswered.length > 0 && !asking ? setAsking(true) : go())}
      >
        <BookmarkPlus aria-hidden="true" className="size-4" />
        {save.isPending ? t('written.saving') : t('written.save')}
      </button>
      {asking && (
        <div className="grid w-full gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-[12px] text-amber-950">
          <p>
            {unanswered.length > 0
              ? t('mcq.pickAnswers', { count: unanswered.length })
              : t('mcq.allAnswered')}
          </p>
          <table className="w-auto">
            <tbody>
              {unanswered.map((q) => (
                <tr key={q.id}>
                  <th scope="row" className="pr-2 text-left font-semibold tabular-nums">
                    {t('mcq.questionNo', { n: q.number })}
                  </th>
                  <td className="flex gap-1 py-0.5">
                    {Array.from({ length: q.options }, (_, i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label={t('mcq.answerIs', {
                          n: q.number,
                          letter: String.fromCharCode(65 + i),
                        })}
                        onClick={() => onAnswer(q.id, i)}
                        className="size-7 rounded-md border border-amber-300 bg-white font-semibold hover:bg-amber-100"
                      >
                        {String.fromCharCode(65 + i)}
                      </button>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={TOOL_BUTTON} onClick={go}>
              <BookmarkPlus aria-hidden="true" className="size-4" />
              {unanswered.length > 0 ? t('mcq.saveWithout') : t('written.save')}
            </button>
            <button type="button" className={TOOL_BUTTON} onClick={() => setAsking(false)}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
      {save.error && (
        <p role="alert" className="w-full text-kiwi-danger text-xs">
          {failureText(save.error)}
        </p>
      )}
    </>
  );
}
