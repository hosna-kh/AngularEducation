import type { ChatConfig, RequestErrorCode } from '../../../../contracts/chat-types';
import { bytes, validConfig } from './context';
import { ChatFailure, errors, EventParser } from './protocol';

const options: RequestInit = {
  credentials:'omit', cache:'no-store', redirect:'error', referrerPolicy:'no-referrer',
};
function mime(response: Response) {
  return response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
}

export async function configuration(signal: AbortSignal): Promise<ChatConfig> {
  const response = await fetch('/api/ai/config', {...options, signal});
  if (response.status === 200 && mime(response) === 'application/json') {
    const value: unknown = await response.json();
    if (validConfig(value)) return value;
  }
  if (!response.bodyUsed) await response.body?.cancel();
  throw new ChatFailure('The local mock configuration is invalid.');
}

export async function stream(body: string, signal: AbortSignal, limit: number,
                             append: (delta: string, size: number) => void, omitted?: (count:number) => void) {
  const response = await fetch('/api/ai/chat', {
    ...options, signal, method:'POST', body,
    headers:{'Content-Type':'application/json', Accept:'text/event-stream'},
  });
  if (!response.ok && mime(response) === 'application/json') {
    const code: RequestErrorCode = (await response.json())?.code;
    if (typeof code === 'string' && Object.hasOwn(errors,code)) throw new ChatFailure(errors[code]);
  }
  if (response.status !== 200 || mime(response) !== 'text/event-stream' || !response.body) {
    if (!response.bodyUsed) await response.body?.cancel();
    throw new ChatFailure('Unexpected chat response. Check the local backend.');
  }
  const count = Number(response.headers.get('X-Omitted-Pairs'));
  if (Number.isSafeInteger(count) && count > 0) omitted?.(count);
  const reader = response.body.getReader();
  const parser = new EventParser();
  let total = 0;
  let nonblank = false;
  try {
    while (true) {
      const {done,value} = await reader.read();
      signal.throwIfAborted();
      if (done) return parser.finish();
      for (const event of parser.push(value)) {
        if (event.event === 'error') throw new ChatFailure(errors[event.data.code]);
        if (event.event === 'done') {
          if (!nonblank) throw new ChatFailure(errors.incomplete);
          return;
        }
        const size = bytes(event.data.text);
        total += size;
        if (total > limit) throw new ChatFailure(errors.output_limit);
        nonblank ||= Boolean(event.data.text.trim());
        append(event.data.text,size);
      }
    }
  } finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
