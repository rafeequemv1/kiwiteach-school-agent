import { type AnswerFormat, ApiCallError, type ApprovalCard } from '@kiwiteach/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { errorMessage, t } from '../../i18n';
import { failureText } from '../review/errors';
import { usePath } from '../shell/route';
import { useSkills } from '../skills/use-skills';
import type { AgentSkill } from './agent/composer-menu';
import { type ShownStep, toolLabel } from './agent/tool-trace';
import type { PickedChapter } from './composer';
import { type LocalMsg, type Msg, nextPlace, visibleMessages } from './messages';
import { chatPath } from './paths';
import { askChat, useChat } from './use-chats';

export type { Msg };

/** "@slides Atoms" or "@mindmap Atoms" typed in full: the format, and the question without it. */
export function leadingFormat(question: string): { format: AnswerFormat | null; rest: string } {
  const m = /^@(slides|mindmap)\b\s*/i.exec(question);
  if (!m) return { format: null, rest: question };
  return {
    format: m[1]?.toLowerCase() as AnswerFormat,
    rest: question.slice(m[0].length) || question,
  };
}

/**
 * In Auto, what the teacher asked to be made: "make a PPT on cells" wants a
 * deck and "mind map of the cell" a map, without picking a skill first.
 */
export function askedFormat(question: string): AnswerFormat | null {
  const q = question.toLowerCase();
  if (/\b(mind[\s-]?maps?|concept[\s-]?maps?)\b/.test(q)) return 'mindmap';
  if (/\b(pptx?|power\s?points?|slides?|slide[\s-]?decks?|decks?|presentations?)\b/.test(q)) {
    return 'slides';
  }
  return null;
}

/** One chat's messages, the answer streaming in, and what the next question uses. */
export function useConversation(schoolId: string, chatId: string, saved: boolean) {
  const [, navigate] = usePath();
  const client = useQueryClient();
  // A chat started here is not fetched: its messages are already on screen.
  const [startedHere, setStartedHere] = useState(false);
  const loaded = useChat(schoolId, chatId, saved && !startedHere);
  const skills = useSkills();
  // Sent here and not yet in the fetched history (all of a chat started here).
  const [local, setLocal] = useState<LocalMsg[]>([]);
  const [streaming, setStreaming] = useState<string | null>(null);
  // The answer being made: its tool steps, approval cards and what it is doing now.
  const [steps, setSteps] = useState<ShownStep[]>([]);
  const [cards, setCards] = useState<ApprovalCard[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [chapter, setChapter] = useState<PickedChapter | null>(null);
  const [chapterName, setChapterName] = useState<string | null>(null);
  // undefined: keep the skill the chat already has.
  const [picked, setPicked] = useState<AgentSkill | undefined>(undefined);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const fetched = loaded.data?.messages;
  const history = useMemo<Msg[]>(
    () =>
      fetched?.map((m) => ({
        key: `s${m.id}`,
        role: m.role,
        content: m.content,
        stopped: m.stopped,
        meta: m.meta,
      })) ?? [],
    [fetched],
  );
  const messages = useMemo(() => visibleMessages(history, local), [history, local]);
  const busy = streaming !== null;
  const savedSkillId = loaded.data?.chat.skillId ?? null;
  const savedSkill = skills.data?.skills.find((s) => s.id === savedSkillId);
  const skill: AgentSkill =
    picked ??
    (savedSkillId
      ? { kind: 'skill', id: savedSkillId, name: savedSkill?.name ?? t('chat.skill') }
      : { kind: 'auto' });
  const chat = loaded.data?.chat;
  const name = chapterName ?? chat?.chapterName ?? null;
  const shownChapter: PickedChapter | null = name ? { id: chat?.chapterId ?? '', name } : chapter;
  const paperChapter: PickedChapter | null =
    chat?.chapterId && chat.chapterName ? { id: chat.chapterId, name: chat.chapterName } : chapter;

  async function send(onAnswer?: (answer: string) => void, chip?: string) {
    const typed = (chip ?? text).trim();
    if (!typed || busy) return;
    const lead = leadingFormat(typed);
    const question = lead.rest;
    const format: AnswerFormat =
      lead.format ??
      (skill.kind === 'format' ? skill.format : null) ??
      (skill.kind === 'auto' ? askedFormat(question) : null) ??
      'answer';
    if (!saved) setStartedHere(true);
    setText('');
    setError(null);
    const at = nextPlace(history, local);
    const asked: LocalMsg = {
      key: `q${Date.now()}`,
      role: 'user',
      content: typed,
      stopped: false,
      at,
    };
    setLocal((l) => [...l, asked]);
    setStreaming('');
    setSteps([]);
    setCards([]);
    setStatus(t('agent.status.thinking'));
    let shown: ShownStep[] = [];
    let approvals: ApprovalCard[] = [];
    const controller = new AbortController();
    abort.current = controller;
    let answer = '';
    let stopped = false;
    let accepted = false;
    try {
      await askChat(
        schoolId,
        chatId,
        {
          question,
          chapterId: messages.length === 0 ? (chapter?.id ?? null) : undefined,
          skillId: skill.kind === 'skill' ? skill.id : null,
          format,
        },
        (e) => {
          if (e.type === 'chat') {
            accepted = true;
            setChapterName(e.chapterName);
            if (!saved) navigate(chatPath(schoolId, chatId), { replace: true });
          } else if (e.type === 'delta') {
            answer += e.text;
            setStreaming(answer);
          } else if (e.type === 'status') {
            setStatus(
              e.stage === 'tool' && e.tool
                ? t('agent.status.tool', { label: toolLabel(e.tool) })
                : t(e.stage === 'writing' ? 'agent.status.writing' : 'agent.status.thinking'),
            );
          } else if (e.type === 'step') {
            const next = { step: e.step, running: e.running };
            shown = shown.some((s) => s.step.id === e.step.id)
              ? shown.map((s) => (s.step.id === e.step.id ? next : s))
              : [...shown, next];
            setSteps(shown);
          } else if (e.type === 'approval') {
            approvals = [...approvals, e.approval];
            setCards(approvals);
          } else if (e.type === 'done') {
            stopped = e.stopped;
          } else {
            setError(errorMessage(e.code) ?? e.message);
          }
        },
        controller.signal,
      );
    } catch (err) {
      if (controller.signal.aborted) {
        stopped = true;
      } else {
        setError(failureText(err));
        // Refused before it started: nothing was saved, so give the question back.
        if (!accepted && err instanceof ApiCallError) {
          setLocal((l) => l.filter((m) => m !== asked));
          setText(typed);
        }
      }
    }
    const meta =
      shown.length > 0 || approvals.length > 0
        ? { steps: shown.map((s) => ({ ...s.step, ok: s.running ? false : s.step.ok })), approvals }
        : null;
    if (answer || meta) {
      setLocal((l) => [
        ...l,
        { key: `a${Date.now()}`, role: 'assistant', content: answer, stopped, at: at + 1, meta },
      ]);
      if (answer) onAnswer?.(answer);
    }
    setStreaming(null);
    setStatus(null);
    setSteps([]);
    setCards([]);
    abort.current = null;
    void client.invalidateQueries({ queryKey: ['chats', schoolId] });
    void client.invalidateQueries({ queryKey: ['chat', schoolId, chatId] });
  }

  return {
    loaded,
    loading: saved && !startedHere && loaded.isPending,
    failed: saved && !startedHere && loaded.isError,
    messages,
    streaming,
    live: { steps, cards, status },
    approved: loaded.data?.approved,
    busy,
    error,
    text,
    setText,
    chapter: shownChapter,
    setChapter,
    paperChapter,
    skill,
    setSkill: setPicked,
    skillInstructions:
      skill.kind === 'skill'
        ? (skills.data?.skills.find((s) => s.id === skill.id)?.instructions ?? '')
        : '',
    send,
    stop: () => abort.current?.abort(),
  };
}
