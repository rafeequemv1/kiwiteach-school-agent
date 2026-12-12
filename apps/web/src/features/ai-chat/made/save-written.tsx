import type { CreateWrittenTestBody, PaperLayout } from '@kiwiteach/shared';
import { BookmarkPlus, ExternalLink, Printer } from 'lucide-react';
import type * as z from 'zod';
import { t } from '../../../i18n';
import { TESTS_PATH } from '../../class-tests/paths';
import { useCreateWrittenTest } from '../../class-tests/use-class-tests';
import { failureText } from '../../review/errors';
import { usePath } from '../../shell/route';
import type { WrittenPaper } from './parse-skills';
import { TOOL_BUTTON } from './print';

type Body = z.input<typeof CreateWrittenTestBody>;

/** Marks the API keeps: halves from 0.5 to 100. */
const marksOf = (n: number | null) =>
  n !== null && n > 0 && n <= 100 && Number.isInteger(n * 2) ? n : null;

/**
 * A written paper as a new class test: the title, class, subject, time and
 * total marks from the paper's header (as the layout panel last set them),
 * its sections, and each question with its marks and marking scheme.
 */
export function writtenTestBody(
  paper: WrittenPaper,
  layout: PaperLayout,
  name: string,
  subject: string,
): Body {
  const total = Number(layout.maxMarks);
  return {
    name: name.trim().slice(0, 200) || t('skills.descriptive'),
    subject: subject.trim().slice(0, 200),
    className: layout.className.slice(0, 100),
    duration: layout.duration.slice(0, 60),
    ...(total > 0 && total <= 1000 ? { totalMarks: total } : {}),
    questions: paper.sections
      .flatMap((s) =>
        s.questions.map((q) => ({
          section: s.title.slice(0, 200),
          text: q.text.slice(0, 20000),
          marks: marksOf(q.marks),
          answer: q.answer.slice(0, 20000),
        })),
      )
      .filter((q) => q.text.trim())
      .slice(0, 60),
  };
}

/** "Save as class test" in the Written tab, then where the saved test is. */
export function SaveWrittenTest({
  schoolId,
  body,
}: {
  schoolId: string | undefined;
  body: () => Body;
}) {
  const save = useCreateWrittenTest(schoolId ?? '');
  const [, navigate] = usePath();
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
  return (
    <>
      <button
        type="button"
        className={TOOL_BUTTON}
        disabled={save.isPending}
        onClick={() => save.mutate(body())}
      >
        <BookmarkPlus aria-hidden="true" className="size-4" />
        {save.isPending ? t('written.saving') : t('written.save')}
      </button>
      {save.error && (
        <p role="alert" className="w-full text-kiwi-danger text-xs">
          {failureText(save.error)}
        </p>
      )}
    </>
  );
}
