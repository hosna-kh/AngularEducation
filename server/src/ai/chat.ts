import type { ChatMessage } from '../../../contracts/chat.js';
import type { Config } from '../config.js';
import { Failure } from '../errors.js';
import { retrieve } from './retrieval.js';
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
  const tokensBase = tokens;
  let system = instructions;
  if (config.ragEnabled) {
    const prefix = '\n\nLocal reference data. Use applicable facts only.\n';
    for (const section of retrieve(messages.at(-1)!.content)) {
      const candidate = system + (system === instructions ? prefix : '\n\n') + section;
      // Use the provider's own estimate, including the reference label and separators.
      const cost = provider.inputCost(candidate, context);
      const addedBytes = Buffer.byteLength(candidate.slice(instructions.length));
      if (Math.ceil(addedBytes / 4) <= 768 && cost - tokensBase <= 768 && cost <= input) {
        system = candidate;
        tokens = cost;
      }
    }
  }
  return {
    request: { messages: context, instructions: system, maxOutputTokens: output, signal },
    omittedPairs: (messages.length - context.length) / 2,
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
