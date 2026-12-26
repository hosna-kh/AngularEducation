import type { ChatEvent, RequestErrorCode, StreamErrorCode } from '../../../../contracts/chat-types';

export class ChatFailure extends Error {}

const streamErrors: Record<StreamErrorCode,string> = {
  timeout:'The response timed out. Try a shorter question.',
  cancelled:'The backend cancelled this response.',
  incomplete:'The response ended early. Please send again.',
  output_limit:'The response reached its output limit. Ask for a smaller example.',
  refused:'The provider declined this question. Try rephrasing it.',
  provider_error:'The provider failed. Please try again later.',
};
export const errors = {
  ...streamErrors,
  invalid_request:'Check your question and try again.',
  forbidden:'The backend denied this request.',
  method:'The chat endpoint does not accept this request.',
  unsupported_media:'The backend rejected the request format.',
  too_large:'The message is too large. Shorten it and try again.',
  context_limit:'The context limit was reached. Shorten your question.',
  rate_limit:'Too many requests. Wait a minute before sending again.',
  busy:'All assistant slots are busy. Try again shortly.',
  quota:'The daily quota is exhausted. Try again tomorrow.',
} satisfies Record<RequestErrorCode,string>;
const malformed = 'Invalid response stream. Please send again.';
function invalid(): never { throw new ChatFailure(malformed); }

function parse(frame: string): ChatEvent {
  const match = /^event: (delta|error|done)\r?\ndata: ([^\r\n]+)\r?\n\r?\n$/.exec(frame);
  if (!match) invalid();
  const data = JSON.parse(match[2]!);
  if (!Number.isSafeInteger(data?.seq) || data.seq < 1) invalid();
  const count = Object.keys(data).length;
  const event = match[1];
  if (event === 'done' && count === 1 ||
      event === 'delta' && count === 2 && typeof data.text === 'string' && data.text &&
        !/[\uD800-\uDFFF]/u.test(data.text) ||
      event === 'error' && count === 3 && typeof data.code === 'string' &&
        Object.hasOwn(streamErrors, data.code) && typeof data.message === 'string' && data.message.trim()) {
    return {event,data} as ChatEvent;
  }
  return invalid();
}

export class EventParser {
  private readonly decoder = new TextDecoder('utf-8', {fatal:true});
  private pending = '';
  private size = 0;
  private seq = 0;
  private terminal = false;

  // Decode through each LF so one read can carry many individually bounded frames.
  *push(chunk: Uint8Array): Generator<ChatEvent> {
    for (let start = 0; start < chunk.length;) {
      const lf = chunk.indexOf(10, start);
      const end = lf < 0 ? chunk.length : lf + 1;
      this.size += end - start;
      if (this.size > 65536 || this.terminal) invalid();
      let event: ChatEvent;
      try {
        this.pending += this.decoder.decode(chunk.subarray(start,end), {stream:true});
        start = end;
        if (lf < 0 || !/\n\r?\n$/.test(this.pending)) continue;
        event = parse(this.pending);
      } catch { return invalid(); }
      this.size = 0;
      this.pending = '';
      if (event.data.seq <= this.seq) continue;
      if (event.data.seq !== ++this.seq || this.seq === 1 && event.event !== 'delta') invalid();
      this.terminal = event.event !== 'delta';
      if (this.terminal && start < chunk.length) invalid();
      yield event;
    }
  }

  finish() {
    try { this.decoder.decode(); } catch { invalid(); }
    if (!this.terminal) throw new ChatFailure(errors.incomplete);
  }
}
