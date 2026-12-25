import type { IncomingMessage } from 'node:http';
import type { ChatMessage } from '../../../contracts/chat.js';
import type { Config } from '../config.js';
import { Failure } from '../errors.js';

function record(value: unknown, keys: string[]): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

export function validate(value: unknown, config: Config): ChatMessage[] {
  if (!record(value, ['messages']) || !Array.isArray(value.messages)) throw new Failure('invalid_request');
  const messages: unknown[] = value.messages;
  if (messages.length % 2 !== 1) throw new Failure('invalid_request');
  if (messages.length > config.maxPairs * 2 + 1) throw new Failure('context_limit');
  let total = 0;
  return messages.map((message, index) => {
    const role = index % 2 === 0 ? 'user' : 'assistant';
    if (!record(message, ['role', 'content']) || message.role !== role ||
        typeof message.content !== 'string' || !message.content.trim() ||
        /[\uD800-\uDFFF]/u.test(message.content)) throw new Failure('invalid_request');
    const content = message.content;
    const size = Buffer.byteLength(content);
    if (role === 'user' ? content.length > config.maxInputUnits || size > config.maxMessageBytes
                        : size > config.outputBytes) throw new Failure('too_large');
    total += size;
    if (total > config.maxContextBytes) throw new Failure('context_limit');
    return { role, content };
  });
}

export function readBody(req: IncomingMessage, maxBytes: number, signal: AbortSignal): Promise<unknown> {
  if (Number(req.headers['content-length']) > maxBytes) throw new Failure('too_large');
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let bytes = 0;
    function cleanup() {
      req.off('data', data).off('end', end);
      signal.removeEventListener('abort', abort);
    }
    function abort() {
      cleanup();
      req.pause();
      reject(signal.reason);
    }
    function data(chunk: Buffer) {
      bytes += chunk.length;
      if (bytes > maxBytes) {
        cleanup();
        req.pause();
        reject(new Failure('too_large'));
      } else chunks.push(chunk);
    }
    function end() {
      cleanup();
      try {
        resolve(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))));
      } catch {
        reject(new Failure('invalid_request'));
      }
    }
    signal.addEventListener('abort', abort, { once: true });
    req.on('data', data).once('end', end);
    if (signal.aborted) abort();
  });
}
