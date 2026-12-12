import type { MessageMeta } from '@kiwiteach/shared';

export interface Msg {
  key: string;
  role: 'user' | 'assistant';
  content: string;
  stopped: boolean;
  /** An agent answer's tool steps and approval cards. */
  meta?: MessageMeta | null;
}

/** A message shown before the server has it, with the place it will take in the saved chat. */
export interface LocalMsg extends Msg {
  at: number;
}

/**
 * The chat on screen: what the server has, then what was sent here that it
 * does not have yet. The server saves each question and answer in order, so a
 * local message is saved once the fetched history reaches its place; from then
 * on the server's copy is shown and the local one dropped, never both.
 */
export function visibleMessages(history: Msg[], local: LocalMsg[]): Msg[] {
  const pending = local.filter((m) => m.at >= history.length);
  return pending.length === 0 ? history : [...history, ...pending];
}

/** The place the next local message takes: after the history and anything still pending. */
export function nextPlace(history: Msg[], local: LocalMsg[]): number {
  return local.reduce((at, m) => Math.max(at, m.at + 1), history.length);
}
