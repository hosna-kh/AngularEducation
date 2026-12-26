import type { ChatConfig, ChatRequest, ChatAttachment } from '../../../../contracts/chat-types';

const encoder = new TextEncoder();
export const bytes = (text: string) => encoder.encode(text).length;

export function validConfig(value: unknown): value is ChatConfig {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const c = value as ChatConfig;
  const {mode, maxInputUnits, maxMessageBytes, outputBytes, maxContextBytes, maxBodyBytes,
    maxPairs, visibleTurns, visibleBytes, clientTimeoutMs} = c;
  const limits = [maxInputUnits, maxMessageBytes, outputBytes, maxContextBytes, maxBodyBytes,
    maxPairs, visibleTurns, visibleBytes, clientTimeoutMs];
  for (const key of ['maxAttachmentBytes','maxTotalAttachmentBytes'] as const) {
    if (Object.hasOwn(c,key)) limits.push(c[key]!);
  }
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
  attachments?: ChatAttachment[];
  answer: string;
  size: number;
  omittedPairs?: number;
  outcome: Outcome;
  error?: string;
}

function serialize(messages: ChatRequest["messages"]) {
  return JSON.stringify({messages} satisfies ChatRequest);
}

export function prepare(history: readonly Turn[], question: string, c: ChatConfig, attachments: ChatAttachment[] = []) {
  if (!question.trim()) return {error:'Enter a programming question.'};
  if (/[\uD800-\uDFFF]/u.test(question)) return {error:'Remove invalid Unicode characters.'};
  const framed = attachments.length ? question + '\n\nAttachments (JSON):\n' + JSON.stringify(attachments) : question;
  if (framed.length > c.maxInputUnits || bytes(framed) > c.maxMessageBytes) {
    return {error:'Shorten the question or remove files to fit ' + c.maxInputUnits + ' UTF-16 units and ' +
      c.maxMessageBytes + ' UTF-8 bytes.'};
  }
  let messages: ChatRequest['messages'] = [{role:'user', content:question, ...(attachments.length ? {attachments} : {})}];
  const fileBytes = (files: ChatAttachment[]) => files.reduce((n,f)=>n+bytes(f.content),0);
  let totalFiles = fileBytes(attachments);
  let total = bytes(framed);
  let retained = 0;
  let body = serialize(messages);
  if (total > c.maxContextBytes || bytes(body) > c.maxBodyBytes) {
    return {error:'The encoded question exceeds the request budget. Please shorten it.'};
  }
  for (let i = history.length - 1; i >= 0 && messages.length <= 2 * c.maxPairs; i--) {
    const turn = history[i]!;
    if (turn.outcome !== 'completed') continue;
    if (total + turn.size > c.maxContextBytes) break;
    totalFiles += fileBytes(turn.attachments ?? []);
    if (totalFiles > (c.maxTotalAttachmentBytes ?? 49152)) break;
    messages = [{role:'user',content:turn.question,...(turn.attachments?.length ? {attachments:turn.attachments} : {})}, {role:'assistant',content:turn.answer}, ...messages];
    const candidate = serialize(messages);
    if (bytes(candidate) > c.maxBodyBytes) break;
    retained++;
    body = candidate;
    total += turn.size;
  }

  return {body, omittedPairs:history.filter(turn => turn.outcome === 'completed').length - retained};
}

// Reserve the remaining response capacity only while a generation is active.
export function admit(history: readonly Turn[], turn: Turn, c: ChatConfig) {
  const turns = history.slice(Math.max(0, history.length + 1 - c.visibleTurns));
  let size = turns.reduce((n,t) => n + t.size, turn.size + c.outputBytes);
  while (turns.length && size > c.visibleBytes) size -= turns.shift()!.size;
  return [...turns, turn];
}
