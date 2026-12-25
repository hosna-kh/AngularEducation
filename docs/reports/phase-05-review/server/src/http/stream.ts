import { once } from 'node:events';
import type { ServerResponse } from 'node:http';
import type { ChatEvent, StreamErrorCode } from '../../../contracts/chat.js';
import { Failure } from '../errors.js';

// At most six JSON bytes per UTF-16 unit, plus framing, under 64 KiB.
const chunkUnits = 10_000;

export function frame(event: ChatEvent) {
  return `event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`;
}

export class EventStream {
  private sequence = 0;
  private finished = false;

  constructor(private readonly response: ServerResponse) {}

  async write(text: string, signal: AbortSignal) {
    for (let start = 0; start < text.length;) {
      signal.throwIfAborted();
      if (this.finished || this.response.destroyed || this.response.writableEnded) throw new Failure('cancelled');
      if (!this.response.headersSent) {
        this.response.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache',
          'X-Accel-Buffering': 'no',
        });
        this.response.flushHeaders();
      }
      let end = Math.min(start + chunkUnits, text.length);
      if (end < text.length && /[\uD800-\uDBFF]/.test(text[end - 1]!)) end--;
      const data = { seq: ++this.sequence, text: text.slice(start, end) };
      if (!this.response.write(frame({event: 'delta', data}))) {
        await once(this.response, 'drain', { signal });
      }
      start = end;
    }
  }

  end(error?: Failure) {
    if (this.finished || this.response.destroyed || this.response.writableEnded) return;
    this.finished = true;
    const seq = ++this.sequence;
    const code = error?.code;
    const streamCode: StreamErrorCode = code === 'timeout' || code === 'cancelled' || code === 'output_limit' ||
      code === 'refused' || code === 'incomplete' ? code : 'provider_error';
    this.response.end(frame(error
      ? {event:'error', data:{seq, code:streamCode, message:error.message}}
      : {event:'done', data:{seq}}));
  }
}
