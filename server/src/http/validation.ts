import type { IncomingMessage } from 'node:http';
import type { ChatMessage } from '../../../contracts/chat.js';
import type { Config } from '../config.js';
import { Failure } from '../errors.js';

function record(value: unknown, keys: string[]): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

export function validate(value: unknown, config: Config): ChatMessage[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Failure('invalid_request');
  const body = value as Record<string, unknown>;
  if (!Array.isArray(body.messages) || Object.keys(body).some(key => key !== 'messages' && key !== 'attachments')) throw new Failure('invalid_request');
  const messages: unknown[] = body.messages;
  if (messages.length % 2 !== 1) throw new Failure('invalid_request');
  if (messages.length > config.maxPairs * 2 + 1) throw new Failure('context_limit');
  let total = 0;
  let fileBytes = 0;
  return messages.map((message, index) => {
    const role = index % 2 === 0 ? 'user' : 'assistant';
    const withFiles = role === 'user' && record(message, ['role','content','attachments']);
    if ((!withFiles && !record(message, ['role', 'content'])) || message.role !== role ||
        typeof message.content !== 'string' || !message.content.trim() ||
        /[\uD800-\uDFFF]/u.test(message.content)) throw new Failure('invalid_request');
    const latest = index === messages.length - 1;
    if (withFiles && latest && body.attachments !== undefined) throw new Failure('invalid_request');
    const attachments = withFiles ? message.attachments : latest ? body.attachments : undefined;
    let content = message.content;
    if (attachments !== undefined) {
      if (!Array.isArray(attachments) || attachments.length > 5) throw new Failure('invalid_request');
      const extensions = new Set(['ts','html','css','scss','json','txt','log']);
      for (const attachment of attachments) {
        if (!record(attachment, ['name','content']) || typeof attachment.name !== 'string' || typeof attachment.content !== 'string' ||
            !attachment.name.trim() || /[\\/\0]/.test(attachment.name) || /[\uD800-\uDFFF]/u.test(attachment.name + attachment.content) ||
            !extensions.has(attachment.name.split('.').at(-1)!.toLowerCase()) || /\0/.test(attachment.content)) throw new Failure('invalid_request');
        const bytes = Buffer.byteLength(attachment.content);
        fileBytes += bytes;
        if (bytes > config.maxAttachmentBytes || fileBytes > config.maxTotalAttachmentBytes) throw new Failure('too_large');
      }
      if (attachments.length) content += '\n\nAttachments (JSON):\n' + JSON.stringify(attachments);
    }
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
