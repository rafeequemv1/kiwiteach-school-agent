import {
  type AI_MODEL_SLOTS,
  ApiCallError,
  type PlatformBrandingBody,
  type PromptKey,
  type PromptPreviewQuery,
  routes,
} from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../lib/api';
import { PLATFORM_BRANDING_KEY } from '../shell/use-platform-branding';

/** Admin: platform branding, AI models and prompt overrides (decision 0021). */

function useChange<V, R>(call: (v: V) => Promise<R>, keys: unknown[][]) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: call,
    onSuccess: () => {
      for (const queryKey of keys) void client.invalidateQueries({ queryKey });
    },
  });
}

const AUDIT = ['platform-audit'];

export const useSavePlatformBranding = () =>
  useChange(
    (body: z.input<typeof PlatformBrandingBody>) => api(routes.setPlatformBranding, { body }),
    [PLATFORM_BRANDING_KEY, AUDIT],
  );

export const useUploadPlatformLogo = () =>
  useChange(
    async (file: File) => {
      const res = await fetch('/api/admin/platform/branding/logo', {
        method: 'PUT',
        headers: { 'content-type': file.type },
        body: file,
        credentials: 'same-origin',
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: { code: string; message: string };
        } | null;
        throw new ApiCallError(
          res.status,
          body?.error?.code ?? 'error',
          body?.error?.message ?? 'Upload failed',
        );
      }
    },
    [PLATFORM_BRANDING_KEY, AUDIT],
  );

export const useRemovePlatformLogo = () =>
  useChange(() => api(routes.removePlatformLogo), [PLATFORM_BRANDING_KEY, AUDIT]);

export function useAiModels() {
  return useQuery({
    queryKey: ['admin-ai-models'],
    queryFn: ({ signal }) => api(routes.adminAiModels, { signal }),
  });
}

export const useSetAiModel = () =>
  useChange(
    (body: { slot: (typeof AI_MODEL_SLOTS)[number]; model: string | null }) =>
      api(routes.setAiModel, { body }),
    [['admin-ai-models'], AUDIT],
  );

const PROMPTS = ['admin-prompts'];

export function usePrompts() {
  return useQuery({
    queryKey: PROMPTS,
    queryFn: ({ signal }) => api(routes.adminPrompts, { signal }),
  });
}

export function usePromptHistory(key: PromptKey, enabled: boolean) {
  return useQuery({
    queryKey: [...PROMPTS, key, 'history'],
    queryFn: ({ signal }) => api(routes.promptHistory, { params: { key }, signal }),
    enabled,
  });
}

export function usePromptPreview(query: z.input<typeof PromptPreviewQuery>, enabled: boolean) {
  return useQuery({
    queryKey: [...PROMPTS, 'preview', query],
    queryFn: ({ signal }) => api(routes.promptPreview, { query, signal }),
    enabled,
  });
}

export const useSavePromptDraft = (key: PromptKey) =>
  useChange(
    (body: string) => api(routes.savePromptDraft, { params: { key }, body: { body } }),
    [PROMPTS],
  );

export const useDiscardPromptDraft = (key: PromptKey) =>
  useChange(() => api(routes.discardPromptDraft, { params: { key } }), [PROMPTS]);

export const usePublishPrompt = (key: PromptKey) =>
  useChange(() => api(routes.publishPrompt, { params: { key } }), [PROMPTS, AUDIT]);

export const useRevertPrompt = (key: PromptKey) =>
  useChange(
    (version: number | null) => api(routes.revertPrompt, { params: { key }, body: { version } }),
    [PROMPTS, AUDIT],
  );

export function usePlatformAudit() {
  return useQuery({
    queryKey: AUDIT,
    queryFn: ({ signal }) => api(routes.platformAudit, { signal }),
  });
}
