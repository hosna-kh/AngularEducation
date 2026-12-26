import type { ChatConfig, ChatRequest, ChatMessage } from '../../../../contracts/chat-types';

const encoder = new TextEncoder();
export const bytes = (text: string) => encoder.encode(text).length;

export function validConfig(value: unknown): value is ChatConfig {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const c = value as ChatConfig;
  const {mode, maxInputUnits, maxMessageBytes, outputBytes, maxContextBytes, maxBodyBytes,
    maxPairs, visibleTurns, visibleBytes, clientTimeoutMs} = c;
  const limits = [maxInputUnits, maxMessageBytes, outputBytes, maxContextBytes, maxBodyBytes,
    maxPairs, visibleTurns, visibleBytes, clientTimeoutMs];
  return (mode === 'mock' || mode === 'ollama') && Object.keys(c).length === limits.length + 1 &&
    limits.every(n => Number.isSafeInteger(n) && n > 0 && n <= 2 ** 31 - 1) &&
    maxPairs <= 5 && maxBodyBytes <= 256 * 1024 &&
    maxMessageBytes <= maxContextBytes && outputBytes <= maxContextBytes &&
    maxContextBytes + bytes(serialize([{role:'user', content:''}])) <= maxBodyBytes &&
    visibleBytes >= maxMessageBytes + outputBytes;
}

export type Outcome = 'connecting' | 'streaming' | 'completed' | 'interrupted' | 'failed';
export interface Turn {
  id: number;
  question: string;
  answer: string;
  size: number;
  outcome: Outcome;
  error?: string;
}

function serialize(messages: ChatMessage[]) {
  return JSON.stringify({messages} satisfies ChatRequest);
}

export function prepare(history: readonly Turn[], question: string, c: ChatConfig) {
  if (!question.trim()) return {error:'Enter a programming question.'};
  if (/[\uD800-\uDFFF]/u.test(question)) return {error:'Remove invalid Unicode characters.'};
  if (question.length > c.maxInputUnits || bytes(question) > c.maxMessageBytes) {
    return {error:'Shorten the question to fit ' + c.maxInputUnits + ' UTF-16 units and ' +
      c.maxMessageBytes + ' UTF-8 bytes.'};
  }
  let messages: ChatMessage[] = [{role:'user', content:question}];
  let total = bytes(question);
  let body = serialize(messages);
  if (total > c.maxContextBytes || bytes(body) > c.maxBodyBytes) {
    return {error:'The encoded question exceeds the request budget. Please shorten it.'};
  }
  for (let i = history.length - 1; i >= 0 && messages.length <= 2 * c.maxPairs; i--) {
    const turn = history[i]!;
    if (turn.outcome !== 'completed') continue;
    if (total + turn.size > c.maxContextBytes) break;
    messages = [{role:'user',content:turn.question}, {role:'assistant',content:turn.answer}, ...messages];
    const candidate = serialize(messages);
    if (bytes(candidate) > c.maxBodyBytes) break;
    body = candidate;
    total += turn.size;
  }
  return {body};
}

// Reserve the remaining response capacity only while a generation is active.
export function admit(history: readonly Turn[], turn: Turn, c: ChatConfig) {
  const turns = history.slice(Math.max(0, history.length + 1 - c.visibleTurns));
  let size = turns.reduce((n,t) => n + t.size, turn.size + c.outputBytes);
  while (turns.length && size > c.visibleBytes) size -= turns.shift()!.size;
  return [...turns, turn];
}
