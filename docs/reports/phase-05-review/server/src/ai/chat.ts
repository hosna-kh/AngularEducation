import type { ChatMessage } from '../../../contracts/chat.js';
import type { Config } from '../config.js';
import { Failure } from '../errors.js';
import { instructions } from './prompt.js';
import type { Generation, Provider } from './provider.js';

export function prepare(messages: ChatMessage[], config: Config, provider: Provider, signal: AbortSignal) {
  const limits = provider.limits;
  const output = Math.min(config.outputTokens, limits?.output ?? Infinity);
  const input = Math.min(config.inputTokens, limits?.input ?? Infinity, (limits?.combined ?? Infinity) - output);
  let context = messages;
  let tokens = provider.inputCost(instructions, context);
  while (tokens > input && context.length > 1) {
    context = context.slice(2);
    tokens = provider.inputCost(instructions, context);
  }
  if (tokens > input) throw new Failure('context_limit');
  return {
    request: { messages: context, instructions, maxOutputTokens: output, signal },
    reservation: tokens + output,
  };
}

export async function* generate(provider: Provider, request: Generation, maxBytes: number,
                                controller: AbortController) {
  let output = '';
  for await (const event of provider.generate(request)) {
    request.signal.throwIfAborted();
    if (event.type === 'finish') {
      if (event.reason === 'length') throw new Failure('output_limit');
      if (event.reason === 'refused') throw new Failure('refused');
      if (event.reason !== 'stop' || !output.trim()) throw new Failure('incomplete');
      return;
    }
    if (!event.text) continue;
    if (/[\uD800-\uDFFF]/u.test(event.text)) throw new Failure('provider_error');
    const next = output + event.text;
    if (Buffer.byteLength(next) > maxBytes || provider.outputCost(next) > request.maxOutputTokens) {
      // Signal upstream before iterator.return() runs its cleanup.
      const error = new Failure('output_limit');
      controller.abort(error);
      throw error;
    }
    output = next;
    yield event.text;
  }
  throw new Failure('incomplete');
}
