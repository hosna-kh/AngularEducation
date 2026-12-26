import type { ChatMessage } from '../../../contracts/chat.js';

export interface Generation {
  instructions: string;
  messages: readonly ChatMessage[];
  maxOutputTokens: number;
  signal: AbortSignal;
}

export type ProviderEvent =
  | { type: 'text'; text: string }
  | { type: 'finish'; reason: 'stop' | 'length' | 'refused'; outputTokens?: number };

export interface Provider {
  readonly limits?: { input?: number; output?: number; combined?: number };
  inputCost(instructions: string, messages: readonly ChatMessage[]): number;
  outputCost(text: string): number;
  generate(request: Generation): AsyncIterable<ProviderEvent>;
}
