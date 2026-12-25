import {
  type AnswerFormat,
  ApiCallError,
  type ApprovalCard,
  askedFormat,
  type ChartSpec,
  leadingFormat,
  type MessageMeta,
  matchSkill,
  routeFormat,
} from '@kiwiteach/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { errorMessage, t } from '../../i18n';
import { failureText } from '../review/errors';
import { usePath } from '../shell/route';
import { useSkills } from '../skills/use-skills';
import { useAttachments } from './agent/attach-files';
import type { AgentSkill } from './agent/composer-menu';
import { useFreshOnly } from './agent/fresh-switch';
import { type ShownStep, stepStatus, withStep } from './agent/tool-trace';
import type { PickedChapter } from './composer';
import { type LocalMsg, type Msg, nextPlace, visibleMessages } from './messages';
import { chatPath } from './paths';
import { askChat, useChat } from './use-chats';

export type { Msg };

// Intent detection lives in @kiwiteach/shared (ai-formats.ts).
export { askedFormat, leadingFormat };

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
  const [charts, setCharts] = useState<ChartSpec[]>([]);
  const [cards, setCards] = useState<ApprovalCard[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [chapter, setChapter] = useState<PickedChapter | null>(null);
  const [chapterName, setChapterName] = useState<string | null>(null);
  // undefined: keep the skill the chat already has.
  const [picked, setPicked] = useState<AgentSkill | undefined>(undefined);
  const attachments = useAttachments(schoolId);
  const fresh = useFreshOnly();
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

  async function send(
    onAnswer?: (answer: string, meta: MessageMeta | null) => void,
    chip?: string,
    /** Called with each approval card as it arrives, before the answer is finished. */
    onCard?: (card: ApprovalCard) => void,
  ) {
    const typed = (chip ?? text).trim();
    if (!typed || busy || attachments.uploading) return;
    const files = attachments.names;
    const lead = leadingFormat(typed);
    const question = lead.rest;
    // Words in the question win over the switched-on format; in Auto an
    // installed skill the question names is used for this answer.
    const format: AnswerFormat =
      lead.format ?? routeFormat(question, skill.kind === 'format' ? skill.format : null);
    const once =
      skill.kind === 'auto' && !lead.format
        ? matchSkill(question, skills.data?.skills ?? [])
        : null;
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
      meta: files.length > 0 ? { steps: [], approvals: [], charts: [], files } : null,
    };
    setLocal((l) => [...l, asked]);
    setStreaming('');
    setSteps([]);
    setCards([]);
    setCharts([]);
    setStatus(t('agent.status.thinking'));
    let shown: ShownStep[] = [];
    let approvals: ApprovalCard[] = [];
    let drawn: ChartSpec[] = [];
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
          ...(once && { skillOnce: once.id }),
          format,
          freshOnly: fresh.on,
          ...(files.length > 0 && { attachmentIds: files.map((f) => f.id) }),
        },
        (e) => {
          if (e.type === 'chat') {
            accepted = true;
            attachments.clear();
            setChapterName(e.chapterName);
            if (!saved) navigate(chatPath(schoolId, chatId), { replace: true });
          } else if (e.type === 'delta') {
            answer += e.text;
            setStreaming(answer);
          } else if (e.type === 'status') {
            setStatus(stepStatus(e, shown));
          } else if (e.type === 'step' || e.type === 'step_done') {
            shown = withStep(shown, e);
            setSteps(shown);
          } else if (e.type === 'reset') {
            // The text so far was a tool call the model wrote out, not the answer.
            answer = '';
            setStreaming(answer);
          } else if (e.type === 'approval') {
            approvals = [...approvals, e.approval];
            setCards(approvals);
            onCard?.(e.approval);
          } else if (e.type === 'chart') {
            drawn = [...drawn, e.chart];
            setCharts(drawn);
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
      shown.length > 0 || approvals.length > 0 || drawn.length > 0
        ? {
            steps: shown.map((s) => ({ ...s.step, ok: s.running ? false : s.step.ok })),
            approvals,
            charts: drawn,
            files: [],
          }
        : null;
    if (answer || meta) {
      setLocal((l) => [
        ...l,
        { key: `a${Date.now()}`, role: 'assistant', content: answer, stopped, at: at + 1, meta },
      ]);
      onAnswer?.(answer, meta);
    }
    setStreaming(null);
    setStatus(null);
    setSteps([]);
    setCards([]);
    setCharts([]);
    abort.current = null;
    // What the answer made (slides, a mind map, charts) is now in the Saved panel.
    void client.invalidateQueries({ queryKey: ['ai-outputs', schoolId] });
    void client.invalidateQueries({ queryKey: ['chats', schoolId] });
    void client.invalidateQueries({ queryKey: ['chat', schoolId, chatId] });
  }

  return {
    loaded,
    loading: saved && !startedHere && loaded.isPending,
    failed: saved && !startedHere && loaded.isError,
    messages,
    streaming,
    live: { steps, cards, status, charts },
    approved: loaded.data?.approved,
    busy,
    error,
    text,
    setText,
    attachments,
    fresh,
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
