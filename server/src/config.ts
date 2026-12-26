import { MockProvider } from './ai/mock.js';
import { instructions } from './ai/prompt.js';
import { localBaseUrl, OllamaProvider } from './ai/ollama.js';
import type { Provider } from './ai/provider.js';
import type { ChatConfig } from '../../contracts/chat.js';

const KiB = 1024;
const maxTimer = 2 ** 31 - 1;

export function readConfig(env: NodeJS.ProcessEnv) {
  function number(key: string, fallback: number, ceiling = maxTimer) {
    const raw = env[key] ?? String(fallback);
    const value = Number(raw);
    if (!/^[0-9]+$/.test(raw) || !Number.isSafeInteger(value) || value < 1 || value > ceiling) {
      throw new Error('Invalid setting: ' + key);
    }
    return value;
  }
  const provider = env.AI_PROVIDER ?? 'mock';
  if (provider !== 'mock' && provider !== 'ollama') throw new Error('Unsupported provider');
  const ollamaModel = env.OLLAMA_MODEL ?? 'qwen35-local:latest';
  if (!/^[A-Za-z0-9._-]+(?::[A-Za-z0-9._-]+)?$/.test(ollamaModel) ||
      /(?:^|[-_:])cloud(?:$|[-_:])/i.test(ollamaModel)) throw new Error('Invalid local Ollama model name');
  const ollamaBaseUrl = localBaseUrl(env.OLLAMA_BASE_URL ?? 'http://127.0.0.1:11434');
  const rag = env.RAG_ENABLED ?? 'true';
  if (rag !== 'true' && rag !== 'false') throw new Error('Invalid setting: RAG_ENABLED');
  const config = {
    ragEnabled: rag === 'true',
    host: '127.0.0.1', port: number('PORT', 3000, 65535), provider,
    webPort: number('WEB_PORT', 4200, 65535),
    maxBodyBytes: number('MAX_BODY_BYTES', 256 * KiB, 256 * KiB),
    maxInputUnits: number('MAX_INPUT_UNITS', 16000),
    maxMessageBytes: number('MAX_MESSAGE_BYTES', 48 * KiB),
    maxAttachmentBytes: number('MAX_ATTACHMENT_BYTES', 16 * KiB),
    maxTotalAttachmentBytes: number('MAX_TOTAL_ATTACHMENT_BYTES', 48 * KiB),
    maxPairs: number('MAX_PAIRS', 5, 5),
    maxContextBytes: number('MAX_CONTEXT_BYTES', 96 * KiB),
    inputTokens: number('INPUT_TOKENS', 4096),
    outputTokens: number('OUTPUT_TOKENS', 4096),
    outputBytes: number('OUTPUT_BYTES', 48 * KiB),
    visibleTurns: number('VISIBLE_TURNS', 30),
    visibleBytes: number('VISIBLE_BYTES', 512 * KiB),
    bodyTimeoutMs: number('BODY_TIMEOUT_MS', 10000),
    timeoutMs: number('RESPONSE_TIMEOUT_MS', provider === 'ollama' ? 1200000 : 60000),
    graceMs: number('CLIENT_GRACE_MS', 5000),
    streams: number('MAX_STREAMS', provider === 'ollama' ? 1 : 2),
    rpm: number('REQUESTS_PER_MINUTE', 6),
    dailyRequests: number('DAILY_REQUESTS', 100),
    dailyTokens: number('DAILY_TOKENS', 200000),
    delayMs: number('MOCK_DELAY_MS', 100),
    ollamaBaseUrl, ollamaModel,
    ollamaContextLength: number('OLLAMA_CONTEXT_LENGTH', 8192),
    ollamaMaxOutputTokens: number('OLLAMA_MAX_OUTPUT_TOKENS', 4096),
    ollamaTemperature: Number(env.OLLAMA_TEMPERATURE ?? '0.2'),
  } as const;
  if (!Number.isFinite(config.ollamaTemperature) || config.ollamaTemperature < 0 ||
      config.ollamaTemperature > 2 || config.ollamaContextLength > 131072 ||
      config.ollamaMaxOutputTokens >= config.ollamaContextLength ||
      provider === 'ollama' && config.streams !== 1) throw new Error('Inconsistent Ollama settings');
  const selected: Provider = provider === 'ollama'
    ? new OllamaProvider({baseUrl:ollamaBaseUrl,model:ollamaModel,
        contextLength:config.ollamaContextLength,maxOutputTokens:config.ollamaMaxOutputTokens,
        temperature:config.ollamaTemperature})
    : new MockProvider(config.delayMs);
  const minimumInput = selected.inputCost(instructions, [{role:'user', content:'x'}]);
  const envelope = Buffer.byteLength(JSON.stringify({messages:[{role:'user',content:''}]}));
  if (config.maxMessageBytes > config.maxContextBytes || config.outputBytes > config.maxContextBytes ||
      config.maxContextBytes + envelope > config.maxBodyBytes ||
      (provider === 'mock' && config.inputTokens < minimumInput) ||
      config.dailyTokens < Math.min(config.outputTokens, selected.limits?.output ?? Infinity) + minimumInput ||
      config.visibleBytes < config.maxMessageBytes + config.outputBytes ||
      config.timeoutMs + config.graceMs > maxTimer) {
    throw new Error('Inconsistent chat limits');
  }
  return config;
}

export type Config = ReturnType<typeof readConfig>;

export type ProviderInstance = import('./ai/provider.js').Provider;

export function createProvider(config: Config): ProviderInstance {
  if (config.provider === 'mock') return new MockProvider(config.delayMs);
  return new OllamaProvider({baseUrl:config.ollamaBaseUrl,model:config.ollamaModel,
    contextLength:config.ollamaContextLength,maxOutputTokens:config.ollamaMaxOutputTokens,
    temperature:config.ollamaTemperature});
}

export function publicConfig(config: Config): ChatConfig {
  const { maxInputUnits, maxMessageBytes, outputBytes, maxContextBytes, maxBodyBytes, maxPairs,
    visibleTurns, visibleBytes, timeoutMs, graceMs } = config;
  return { maxAttachmentBytes: config.maxAttachmentBytes, maxTotalAttachmentBytes: config.maxTotalAttachmentBytes, mode: config.provider, maxInputUnits, maxMessageBytes, outputBytes, maxContextBytes, maxBodyBytes,
    maxPairs, visibleTurns, visibleBytes, clientTimeoutMs: timeoutMs + graceMs };
}
