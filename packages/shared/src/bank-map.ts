import * as z from 'zod';
import type { RouteSpec } from './contract';

/**
 * The question-bank mind map (the old app's QuestionBankMindMap): one
 * collection as a tree of subjects, classes, chapters and topics, each with
 * its question count and difficulty mix. Teachers see the collections their
 * school may use; operators see every collection. Retired questions are not
 * counted.
 */

export const BANK_MAP_KINDS = ['collection', 'subject', 'class', 'chapter', 'topic'] as const;
export type BankMapKind = (typeof BANK_MAP_KINDS)[number];

export const BankMapMix = z.object({
  easy: z.number(),
  medium: z.number(),
  hard: z.number(),
  /** No difficulty, or one the bank does not use. */
  other: z.number(),
});
export type BankMapMix = z.infer<typeof BankMapMix>;

export interface BankMapNode {
  id: string;
  kind: BankMapKind;
  label: string;
  count: number;
  mix: BankMapMix;
  /** Set on chapters and topics: the chapter to open. */
  chapterId?: string | undefined;
  children: BankMapNode[];
}

export const BankMapNode: z.ZodType<BankMapNode> = z.lazy(() =>
  z.object({
    id: z.string(),
    kind: z.enum(BANK_MAP_KINDS),
    label: z.string(),
    count: z.number(),
    mix: BankMapMix,
    chapterId: z.string().optional(),
    children: z.array(BankMapNode),
  }),
);

export const BankMapQuery = z.object({
  /** Defaults to the first collection (by name). */
  collectionId: z.string().min(1).max(64).optional(),
});

export const BankMapResponse = z.object({
  collections: z.array(z.object({ id: z.string(), name: z.string() })),
  /** null when there is no collection to show. */
  tree: BankMapNode.nullable(),
});
export type BankMapResponse = z.infer<typeof BankMapResponse>;

export const bankMapRoutes = {
  bankMap: {
    method: 'GET',
    path: '/api/schools/:schoolId/question-bank/map',
    query: BankMapQuery,
    response: BankMapResponse,
  },
  adminBankMap: {
    method: 'GET',
    path: '/api/admin/question-map',
    query: BankMapQuery,
    response: BankMapResponse,
  },
} as const satisfies Record<string, RouteSpec>;
