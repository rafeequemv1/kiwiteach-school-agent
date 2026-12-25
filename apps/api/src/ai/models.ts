import type { ModelApi } from './tool-calls';

/**
 * The models the app may run, with their prices. Prices reserve and book spend
 * against each school's budget: list prices, rounded up. Check them when
 * adding a model (decisions 0025, 0034).
 */

export type ModelId = string;

export interface Usage {
  /** Every token read, cached ones included. */
  inputTokens: number;
  outputTokens: number;
  /** Of inputTokens: read from, and written to, Claude's prompt cache. */
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
}

interface ModelInfo {
  /** What teachers and operators see. */
  name: string;
  /** Price per million tokens in micro-dollars. */
  input: number;
  output: number;
  /** Price per million tokens read from the prompt cache, when it has one. */
  cached?: number;
  /** Calls tools reliably enough for the agent loop. */
  tools: boolean;
  /** Request shape; 'responses' models do not stream plain answers here. */
  api: ModelApi;
}

/**
 * The Workers AI model behind every job, unless AI_CHAT_MODEL or an operator
 * names another: the best of seven compared on KiwiTeach's own tasks (decision 0034).
 */
export const DEFAULT_MODEL = '@cf/deepseek-ai/deepseek-v4.1-flash-1214';
/** Takes over when Cloudflare no longer serves the chosen model (dated ones are retired). */
export const BACKUP_MODEL = '@cf/zai-org/glm-4.7-flash';

export const MODELS: Readonly<Record<ModelId, ModelInfo>> = {
  'claude-haiku-5-5': {
    name: 'Claude Haiku 5.5',
    input: 100_000,
    output: 500_000,
    cached: 10_000,
    tools: true,
    api: 'claude',
  },
  'claude-sonnet-5-6': {
    name: 'Claude Sonnet 5.6',
    input: 2_000_000,
    output: 10_000_000,
    cached: 100_000,
    tools: true,
    api: 'claude',
  },
  'claude-opus-5-6': {
    name: 'Claude Opus 5.6',
    input: 4_000_000,
    output: 20_000_000,
    cached: 200_000,
    tools: true,
    api: 'claude',
  },
  [DEFAULT_MODEL]: {
    name: 'DeepSeek V4.1 Flash',
    input: 300_000,
    output: 1_200_000,
    tools: true,
    api: 'chat',
  },
  '@cf/meta/llama-4-scout-17b-16e-instruct': {
    name: 'Llama 4 Scout',
    input: 300_000,
    output: 900_000,
    tools: true,
    api: 'chat',
  },
  '@cf/openai/gpt-oss-120b': {
    name: 'GPT-OSS 120B',
    input: 350_000,
    output: 750_000,
    tools: true,
    api: 'responses',
  },
  '@cf/openai/gpt-oss-20b': {
    name: 'GPT-OSS 20B',
    input: 200_000,
    output: 300_000,
    tools: true,
    api: 'responses',
  },
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast': {
    name: 'Llama 3.3 70B',
    input: 300_000,
    output: 2_300_000,
    tools: true,
    api: 'chat',
  },
  '@cf/zai-org/glm-4.7-flash': {
    name: 'GLM 4.7 Flash',
    input: 70_000,
    output: 400_000,
    tools: true,
    api: 'chat',
  },
  '@cf/qwen/qwen3.8-27b': {
    name: 'Qwen3.8 27B',
    input: 450_000,
    output: 3_200_000,
    tools: true,
    api: 'chat',
  },
  '@cf/mistralai/mistral-small-3.1-24b-instruct': {
    name: 'Mistral Small 3.1',
    input: 360_000,
    output: 560_000,
    tools: true,
    api: 'chat',
  },
  // Demo accounts get canned answers (demo/model.ts): nothing is spent.
  demo: { name: 'Demo', input: 0, output: 0, tools: false, api: 'chat' },
};

const FALLBACK_PRICE = { input: 1_000_000, output: 3_000_000 };

export const apiOf = (model: ModelId): ModelApi => MODELS[model]?.api ?? 'chat';
export const isClaude = (model: ModelId) => apiOf(model) === 'claude';

/** Claude thinks before it writes, and that counts as output: room for both. */
const THINKING_TOKENS = 4000;
export const outputCap = (model: ModelId, maxTokens: number) =>
  isClaude(model) ? maxTokens + THINKING_TOKENS : maxTokens;

/** Cost in whole micro-dollars (at least 1). Writing to the cache costs a quarter more than plain input. */
export function costMicros(model: ModelId, usage: Usage): number {
  const p: Pick<ModelInfo, 'input' | 'output' | 'cached'> = MODELS[model] ?? FALLBACK_PRICE;
  const read = usage.cacheReadTokens ?? 0;
  const written = usage.cacheWriteTokens ?? 0;
  const plain = usage.inputTokens - read - written;
  const micros =
    plain * p.input +
    read * (p.cached ?? p.input) +
    written * p.input * 1.25 +
    usage.outputTokens * p.output;
  return Math.max(1, Math.ceil(micros / 1_000_000));
}

/** A rough token count: about four characters a token. */
export const estimateTokens = (text: string) => Math.ceil(text.length / 4);
