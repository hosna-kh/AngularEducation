import type { RequestErrorCode } from '../../contracts/chat.js';

const errors = {
  invalid_request: [400, 'Invalid chat request.'],
  forbidden: [403, 'Local requests only.'],
  method: [405, 'Method not allowed.'],
  too_large: [413, 'Request exceeds a size limit.'],
  unsupported_media: [415, 'Use uncompressed UTF-8 JSON.'],
  context_limit: [422, 'The question exceeds the available context.'],
  rate_limit: [429, 'Request rate exceeded.'],
  busy: [429, 'All generation slots are busy.'],
  quota: [429, 'Daily usage limit reached.'],
  provider_error: [502, 'The provider could not complete the request.'],
  incomplete: [502, 'The response ended unexpectedly.'],
  refused: [422, 'The request was declined.'],
  output_limit: [502, 'Response limit reached.'],
  timeout: [504, 'Request timed out.'],
  cancelled: [503, 'Request cancelled.'],
} as const satisfies Record<RequestErrorCode, readonly [number, string]>;

export class Failure extends Error {
  readonly status: number;
  constructor(readonly code: RequestErrorCode, readonly retryAfter?: number) {
    super(errors[code][1]);
    this.status = errors[code][0];
  }
}
