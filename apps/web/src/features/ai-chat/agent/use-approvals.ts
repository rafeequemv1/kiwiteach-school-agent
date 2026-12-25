import {
  ApiCallError,
  type ApprovalCard,
  type ApprovedCard,
  type MadeResult,
  routes,
} from '@kiwiteach/shared';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useMemo, useState } from 'react';
import type * as z from 'zod';
import { errorMessage, t } from '../../../i18n';
import { api } from '../../../lib/api';
import { failureText } from '../../review/errors';

/** Where an approval card stands. Cancelling is kept on this screen only: the card just expires. */
export type CardState =
  | { status: 'working' }
  | { status: 'approved'; result: MadeResult | null }
  | { status: 'cancelled' }
  | { status: 'failed'; message: string };

export interface AgentActions {
  cards: Record<string, CardState>;
  approve(card: ApprovalCard): void;
  cancel(card: ApprovalCard): void;
  /** Show a made test in the Paper pane (wide screens) or open its page. */
  openTest(testId: string): void;
  /** Show questions drafted from a file in the Paper pane (wide screens). */
  openDraft(draftId: string): void;
  /** Show the school's calendar in the panel (wide screens) or open Class Tests. */
  openCalendar(): void;
  /** The chat's school, for links to its pages. */
  schoolId: string;
  /** Send a suggestion chip as the next question. */
  ask(text: string): void;
  busy: boolean;
  /** The Paper pane is available (wide screens). */
  wide: boolean;
}

export const AgentContext = createContext<AgentActions | null>(null);
export const useAgent = () => useContext(AgentContext);

/** Approving and cancelling the chat's cards, merged with those approved before. */
export function useApprovals(
  schoolId: string,
  chatId: string,
  saved: z.infer<typeof ApprovedCard>[] | undefined,
  /** Called once a card is approved and made something, e.g. to show it in the panel. */
  onMade?: (result: MadeResult) => void,
) {
  const client = useQueryClient();
  const [local, setLocal] = useState<Record<string, CardState>>({});
  const cards = useMemo(() => {
    const out: Record<string, CardState> = {};
    for (const a of saved ?? []) out[a.key] = { status: 'approved', result: a.result };
    // What the server recorded wins: it has the result even after a reload.
    return { ...local, ...out };
  }, [saved, local]);
  const set = (key: string, state: CardState) => setLocal((l) => ({ ...l, [key]: state }));

  async function madeBefore(key: string): Promise<MadeResult | null> {
    try {
      const chat = await api(routes.chat, { params: { schoolId, chatId } });
      return chat.approved.find((a) => a.key === key)?.result ?? null;
    } catch {
      return null;
    }
  }

  async function approve(card: ApprovalCard) {
    set(card.key, { status: 'working' });
    try {
      const { result } = await api(routes.approveTool, {
        params: { schoolId, chatId },
        body: { token: card.token },
      });
      set(card.key, { status: 'approved', result });
      onMade?.(result);
      void client.invalidateQueries({ queryKey: ['class-tests', schoolId] });
      // A paper on screen redraws when the chat changed it.
      void client.invalidateQueries({ queryKey: ['test-paper', schoolId] });
      void client.invalidateQueries({ queryKey: ['class-test', schoolId] });
      void client.invalidateQueries({ queryKey: ['online-exams', schoolId] });
      void client.invalidateQueries({ queryKey: ['classes', schoolId] });
      void client.invalidateQueries({ queryKey: ['roster', schoolId] });
    } catch (err) {
      if (err instanceof ApiCallError && err.code === 'approval_used') {
        // Made before, but its reply was lost (a dropped connection): find what it made.
        const result = await madeBefore(card.key);
        set(card.key, { status: 'approved', result });
        if (result) onMade?.(result);
      } else {
        const message =
          err instanceof ApiCallError
            ? (errorMessage(err.code) ?? err.message)
            : (failureText(err) ?? t('error.generic'));
        set(card.key, { status: 'failed', message });
      }
    }
    void client.invalidateQueries({ queryKey: ['chat', schoolId, chatId] });
  }

  return {
    cards,
    approve: (card: ApprovalCard) => void approve(card),
    cancel: (card: ApprovalCard) => set(card.key, { status: 'cancelled' }),
  };
}
