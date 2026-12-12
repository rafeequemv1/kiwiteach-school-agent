import {
  ApiCallError,
  BLOG_IMAGE_PATH,
  type BlogPostBody,
  type BlogStatus,
  routes,
} from '@kiwiteach/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';

/** The Blog tab's data (decision 0022): posts, the slug check, saving, publishing, images. */

export function useBlogPosts(status: BlogStatus | 'all', q: string) {
  return useQuery({
    queryKey: ['admin-blog', status, q],
    queryFn: ({ signal }) =>
      api(routes.adminBlogList, {
        query: { status: status === 'all' ? undefined : status, q: q || undefined },
        signal,
      }),
    placeholderData: (previous) => previous,
  });
}

export function useBlogPost(postId: string | null) {
  return useQuery({
    queryKey: ['admin-blog-post', postId],
    queryFn: ({ signal }) =>
      api(routes.adminBlogPost, { params: { postId: postId ?? '' }, signal }),
    enabled: postId !== null,
  });
}

export function useSlugCheck(slug: string, postId: string | null) {
  return useQuery({
    queryKey: ['admin-blog-slug', slug, postId],
    queryFn: ({ signal }) =>
      api(routes.adminBlogSlug, { query: { slug, postId: postId ?? undefined }, signal }),
    enabled: slug.length > 0,
    staleTime: 10_000,
  });
}

function useBlogChange<V, R>(call: (v: V) => Promise<R>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: call,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['admin-blog'] });
      void client.invalidateQueries({ queryKey: ['admin-blog-post'] });
    },
  });
}

/** Creates the post the first time, then saves over it. */
export const useSaveBlogPost = () =>
  useBlogChange(({ postId, body }: { postId: string | null; body: BlogPostBody }) =>
    postId
      ? api(routes.editBlogPost, { params: { postId }, body })
      : api(routes.createBlogPost, { body }),
  );

export const usePublishBlogPost = () =>
  useBlogChange(({ postId, publishAt }: { postId: string; publishAt: number | null }) =>
    api(routes.publishBlogPost, { params: { postId }, body: { publishAt } }),
  );

export const useUnpublishBlogPost = () =>
  useBlogChange((postId: string) => api(routes.unpublishBlogPost, { params: { postId } }));

export const useDeleteBlogPost = () =>
  useBlogChange((postId: string) => api(routes.deleteBlogPost, { params: { postId } }));

/** Uploads a cover or body image; answers its address on this site. */
export const useUploadBlogImage = () =>
  useMutation({
    mutationFn: async (file: File) => {
      const res = await fetch(BLOG_IMAGE_PATH, {
        method: 'PUT',
        headers: { 'content-type': file.type },
        body: file,
        credentials: 'same-origin',
      });
      const body = (await res.json().catch(() => null)) as {
        url?: string;
        error?: { code: string; message: string };
      } | null;
      if (!res.ok || !body?.url) {
        throw new ApiCallError(
          res.status,
          body?.error?.code ?? 'error',
          body?.error?.message ?? 'Upload failed',
        );
      }
      return body.url;
    },
  });
