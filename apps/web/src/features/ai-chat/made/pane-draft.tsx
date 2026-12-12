import { type BankQuestion, type DraftedQuestion, routes } from '@kiwiteach/shared';
import { useQuery } from '@tanstack/react-query';
import { t } from '../../../i18n';
import { api } from '../../../lib/api';
import { QuietButton } from '../../../ui';
import { QuestionCard } from '../../question-bank/question-card';
import { DraftBadge, ForgeStatus } from './pane-draft-forge';

/** A drafted question in the shape the question card draws. */
function asQuestion(q: DraftedQuestion, i: number): BankQuestion {
  return {
    id: `draft-${i}`,
    chapterId: '',
    kind: 'mcq',
    difficulty: q.difficulty,
    questionText: q.text,
    options: q.options,
    correctIndex: q.correctIndex,
    explanation: q.explanation,
    topicTag: null,
    figureUrl: null,
    stemImageUrls: {},
    optionImageUrls: {},
    figureLayout: 'auto',
    columnA: null,
    columnB: null,
  };
}

/**
 * Questions the assistant drafted from an attached file, in the Paper pane,
 * before they are saved: the teacher reads them here and approves the card
 * in the chat to save them as the school's own questions and a class test.
 */
export function PaneDraft({
  schoolId,
  draftId,
  onClose,
}: {
  schoolId: string;
  draftId: string;
  onClose: () => void;
}) {
  const draft = useQuery({
    queryKey: ['ai-draft', schoolId, draftId],
    queryFn: ({ signal }) => api(routes.aiQuestionDraft, { params: { schoolId, draftId }, signal }),
    // A chapter draft is written in the background: look again until it is done.
    refetchInterval: (q) => (q.state.data?.draft.status === 'generating' ? 2500 : false),
  });
  const data = draft.data?.draft;
  const chapters = data?.kind === 'chapters';
  return (
    <section className="mx-auto grid w-full max-w-xl gap-3">
      <div className="grid gap-0.5">
        <h2 className="truncate font-semibold text-[14px]">{data?.title ?? t('common.loading')}</h2>
        {data && !chapters && (
          <p className="text-[11px] text-kiwi-muted">
            {t('agentFiles.draftInfo', {
              count: data.questions.length,
              file: data.fileName ?? t('agentFiles.aFile'),
            })}
          </p>
        )}
      </div>
      {data && chapters && <ForgeStatus draft={data} />}
      <p className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[12px] text-zinc-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-kiwi-text">
        {t(chapters ? 'forge.paneHint' : 'agentFiles.draftHint')}
      </p>
      {draft.isError && <p className="text-kiwi-muted text-sm">{t('agentFiles.draftGone')}</p>}
      {data && (
        <ol aria-label={t('agentFiles.draftList')} className="grid gap-2">
          {data.questions.map((q, i) => (
            <li key={`${i}-${q.text.slice(0, 20)}`} className="grid gap-1">
              {chapters && <DraftBadge question={q} />}
              <QuestionCard question={asQuestion(q, i)} number={i + 1} />
            </li>
          ))}
        </ol>
      )}
      <QuietButton className="justify-self-start" onClick={onClose}>
        {t('agent.closeTest')}
      </QuietButton>
    </section>
  );
}
