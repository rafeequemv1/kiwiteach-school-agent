import type { MadeResult, MessageMeta } from '@kiwiteach/shared';
import type { Msg } from '../messages';
import { OPENS_TEST } from './change-more';
import type { CardState } from './use-approvals';

/** The test this chat made last, from its approved cards. */
export function lastMadeTest(messages: Msg[], cards: Record<string, CardState>): string | null {
  for (const m of [...messages].reverse()) {
    for (const a of [...(m.meta?.approvals ?? [])].reverse()) {
      const s = cards[a.key];
      if (s?.status !== 'approved') continue;
      const id = s.result?.kind === 'class_test' ? s.result.testId : changedTest(s.result);
      if (id) return id;
    }
  }
  return null;
}

/** The test an approved change made or edited, if it was one. */
export function changedTest(result: MadeResult | null | undefined): string | null {
  if (result?.kind !== 'change' || !result.id) return null;
  return result.tool === 'edit_class_test' || OPENS_TEST.has(result.tool) ? result.id : null;
}

/** The draft an answer asks the teacher to save (save_questions_as_test), if any. */
export function draftIn(meta: MessageMeta | null): string | null {
  return meta?.approvals.find((a) => a.tool === 'save_questions_as_test')?.draftId ?? null;
}
