import { MockProvider } from './ai/mock.js';
import { instructions } from './ai/prompt.js';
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
  if ((env.AI_PROVIDER ?? 'mock') !== 'mock') throw new Error('Only mock mode is available');
  const config = {
    host: '127.0.0.1', port: number('PORT', 3000, 65535), provider: 'mock',
    webPort: number('WEB_PORT', 4200, 65535),
    maxBodyBytes: number('MAX_BODY_BYTES', 256 * KiB, 256 * KiB),
    maxInputUnits: number('MAX_INPUT_UNITS', 16000),
    maxMessageBytes: number('MAX_MESSAGE_BYTES', 48 * KiB),
    maxPairs: number('MAX_PAIRS', 5, 5),
    maxContextBytes: number('MAX_CONTEXT_BYTES', 96 * KiB),
    inputTokens: number('INPUT_TOKENS', 8000),
    outputTokens: number('OUTPUT_TOKENS', 2048),
    outputBytes: number('OUTPUT_BYTES', 48 * KiB),
    visibleTurns: number('VISIBLE_TURNS', 30),
    visibleBytes: number('VISIBLE_BYTES', 512 * KiB),
    bodyTimeoutMs: number('BODY_TIMEOUT_MS', 10000),
    timeoutMs: number('RESPONSE_TIMEOUT_MS', 60000),
    graceMs: number('CLIENT_GRACE_MS', 5000),
    streams: number('MAX_STREAMS', 2),
    rpm: number('REQUESTS_PER_MINUTE', 6),
    dailyRequests: number('DAILY_REQUESTS', 100),
    dailyTokens: number('DAILY_TOKENS', 200000),
    delayMs: number('MOCK_DELAY_MS', 100),
  } as const;
  const minimumInput = new MockProvider(config.delayMs).inputCost(instructions, [{role:'user', content:'x'}]);
  const envelope = Buffer.byteLength(JSON.stringify({messages:[{role:'user',content:''}]}));
  if (config.maxMessageBytes > config.maxContextBytes || config.outputBytes > config.maxContextBytes ||
      config.maxContextBytes + envelope > config.maxBodyBytes ||
      config.inputTokens < minimumInput || config.dailyTokens < config.outputTokens + minimumInput ||
      config.visibleBytes < config.maxMessageBytes + config.outputBytes ||
      config.timeoutMs + config.graceMs > maxTimer) {
    throw new Error('Inconsistent chat limits');
  }
  return config;
}

export type Config = ReturnType<typeof readConfig>;

export function publicConfig(config: Config): ChatConfig {
  const { maxInputUnits, maxMessageBytes, outputBytes, maxContextBytes, maxBodyBytes, maxPairs,
    visibleTurns, visibleBytes, timeoutMs, graceMs } = config;
  return { mode: 'mock', maxInputUnits, maxMessageBytes, outputBytes, maxContextBytes, maxBodyBytes,
    maxPairs, visibleTurns, visibleBytes, clientTimeoutMs: timeoutMs + graceMs };
}
