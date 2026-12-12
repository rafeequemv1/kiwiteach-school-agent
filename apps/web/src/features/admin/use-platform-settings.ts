import {
  type AI_MODEL_SLOTS,
  ApiCallError,
  type PlatformBrandingBody,
  routes,
} from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type * as z from 'zod';
import { api } from '../../lib/api';
import { PLATFORM_BRANDING_KEY } from '../shell/use-platform-branding';

/** Admin: platform branding, and AI models (decision 0021). */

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

export function usePlatformAudit() {
  return useQuery({
    queryKey: AUDIT,
    queryFn: ({ signal }) => api(routes.platformAudit, { signal }),
  });
}
