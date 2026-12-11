import { AI_CHAT_ASK_PATH, ApiCallError, type AskBody, ChatEvent, routes } from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

export function useChats(schoolId: string | null) {
  return useQuery({
    queryKey: ['chats', schoolId],
    queryFn: ({ signal }) => api(routes.chats, { params: { schoolId: schoolId ?? '' }, signal }),
    enabled: schoolId !== null,
  });
}

export function useChat(schoolId: string, chatId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['chat', schoolId, chatId],
    queryFn: ({ signal }) => api(routes.chat, { params: { schoolId, chatId }, signal }),
    enabled,
    retry: false,
  });
}

export function useUpdateChat(schoolId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (v: { chatId: string; title?: string; pinned?: boolean }) =>
      api(routes.updateChat, {
        params: { schoolId, chatId: v.chatId },
        body: { title: v.title, pinned: v.pinned },
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['chats', schoolId] }),
  });
}

export function useDeleteChat(schoolId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (chatId: string) => api(routes.deleteChat, { params: { schoolId, chatId } }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['chats', schoolId] }),
  });
}

/**
 * Asks a question and calls `onEvent` for each line of the streamed answer.
 * Refusals before the stream starts (limits, budget) throw ApiCallError like
 * any other call. Aborting the signal stops the answer; what arrived is kept.
 */
export async function askChat(
  schoolId: string,
  chatId: string,
  body: AskBody,
  onEvent: (e: ChatEvent) => void,
  signal: AbortSignal,
): Promise<void> {
  const path = AI_CHAT_ASK_PATH.replace(':schoolId', schoolId).replace(':chatId', chatId);
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    credentials: 'same-origin',
    signal,
  });
  if (!res.ok || !res.body) {
    const json = (await res.json().catch(() => null)) as {
      error?: { code?: string; message?: string };
    } | null;
    throw new ApiCallError(
      res.status,
      json?.error?.code ?? 'request_failed',
      json?.error?.message ?? 'Request failed',
    );
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let end = buffer.indexOf('\n');
    while (end !== -1) {
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      if (line) {
        const parsed = ChatEvent.safeParse(JSON.parse(line));
        if (parsed.success) onEvent(parsed.data);
      }
      end = buffer.indexOf('\n');
    }
  }
}
