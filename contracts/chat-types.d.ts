export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  messages: (ChatMessage & { attachments?: ChatAttachment[] })[];
  attachments?: ChatAttachment[];
}

export interface ChatAttachment {
  name: string;
  content: string;
}

export type StreamErrorCode = 'provider_error' | 'refused' | 'output_limit' | 'incomplete' | 'timeout' | 'cancelled';
export type RequestErrorCode = StreamErrorCode | 'invalid_request' | 'forbidden' | 'method' |
  'unsupported_media' | 'too_large' | 'context_limit' | 'rate_limit' | 'busy' | 'quota';

export interface ChatError {
  code: RequestErrorCode;
  message: string;
}

export interface ChatConfig {
  mode: 'mock' | 'ollama';
  maxAttachmentBytes?: number;
  maxTotalAttachmentBytes?: number;
  maxInputUnits: number;
  maxMessageBytes: number;
  outputBytes: number;
  maxContextBytes: number;
  maxBodyBytes: number;
  maxPairs: number;
  visibleTurns: number;
  visibleBytes: number;
  clientTimeoutMs: number;
}

export type ChatEvent =
  | { event: 'delta'; data: { seq: number; text: string } }
  | { event: 'done'; data: { seq: number } }
  | { event: 'error'; data: { seq: number; code: StreamErrorCode; message: string } };

export interface Health {
  status: 'ok';
  provider: 'mock' | 'ollama';
}
