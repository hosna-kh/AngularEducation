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
  function fail(code: 'output_limit' | 'provider_error' | 'refused' | 'incomplete'): never {
    const error = new Failure(code);
    controller.abort(error);
    throw error;
  }
  let output = '';
  for await (const event of provider.generate(request)) {
    request.signal.throwIfAborted();
    if (event.type === 'finish') {
      if (event.outputTokens !== undefined && event.outputTokens > request.maxOutputTokens) fail('output_limit');
      if (event.reason === 'length') fail('output_limit');
      if (event.reason === 'refused') fail('refused');
      if (event.reason !== 'stop' || !output.trim()) fail('incomplete');
      return;
    }
    if (!event.text) continue;
    if (/[\uD800-\uDFFF]/u.test(event.text)) fail('provider_error');
    const next = output + event.text;
    if (Buffer.byteLength(next) > maxBytes || provider.outputCost(next) > request.maxOutputTokens) {
      fail('output_limit');
    }
    output = next;
    yield event.text;
  }
  fail('incomplete');
}
