export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  messages: ChatMessage[];
}

export type ChatEvent =
  | { event: 'delta'; data: { seq: number; text: string } }
  | { event: 'done'; data: { seq: number } }
  | { event: 'error'; data: { seq: number; code: string; message: string } };

export interface Health {
  status: 'ok';
  provider: 'mock';
}
