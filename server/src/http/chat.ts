import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Config } from '../config.js';
import { generate, prepare } from '../ai/chat.js';
import type { Provider } from '../ai/provider.js';
import type { Limits } from './limits.js';
import { Failure } from '../errors.js';
import { EventStream } from './stream.js';
import { readBody, validate } from './validation.js';

export function rejectRequest(res: ServerResponse, error: Failure) {
  if (res.destroyed || res.writableEnded) return;
  if (error.retryAfter) res.setHeader('Retry-After', error.retryAfter);
  if (!res.req.complete) res.setHeader('Connection', 'close');
  res.writeHead(error.status, {'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify({code:error.code, message:error.message}));
}

export async function chat(req: IncomingMessage, res: ServerResponse, config: Config,
                           provider: Provider, limits: Limits, controller: AbortController) {
  const { signal } = controller;
  const stream = new EventStream(res);
  const cancel = () => controller.abort(new Failure('cancelled'));
  const timeout = () => controller.abort(new Failure('timeout'));
  let timer = setTimeout(timeout, config.bodyTimeoutMs);
  let release: (() => void) | undefined;
  req.once('aborted', cancel);
  req.once('error', cancel);
  res.once('close', cancel);
  res.once('error', cancel);
  try {
    limits.checkRate(req.socket.remoteAddress!);
    if (!/^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?$/i.test(req.headers['content-type'] ?? '') ||
        req.headers['content-encoding'] !== undefined) throw new Failure('unsupported_media');
    const body = await readBody(req, config.maxBodyBytes, signal);
    clearTimeout(timer);
    signal.throwIfAborted();
    const messages = validate(body, config);
    const { request, reservation, omittedPairs } = prepare(messages, config, provider, signal);
    if (omittedPairs) res.setHeader('X-Omitted-Pairs', String(omittedPairs));
    release = limits.reserve(reservation);
    timer = setTimeout(timeout, config.timeoutMs);
    for await (const text of generate(provider, request, config.outputBytes, controller)) {
      try {
        await stream.write(text, signal);
      } catch (error) {
        // for-await closes the provider before the outer catch runs.
        cancel();
        throw error;
      }
    }
    signal.throwIfAborted();
    stream.end();
  } catch (reason) {
    const cause = signal.aborted ? signal.reason : reason;
    const failure = cause instanceof Failure ? cause : new Failure('provider_error');
    controller.abort(failure);
    if (res.headersSent) stream.end(failure);
    else rejectRequest(res, failure);
  } finally {
    clearTimeout(timer);
    release?.();
    req.off('aborted', cancel).off('error', cancel);
    res.off('close', cancel).off('error', cancel);
  }
}
