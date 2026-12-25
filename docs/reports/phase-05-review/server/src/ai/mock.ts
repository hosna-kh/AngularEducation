import { setTimeout as sleep } from 'node:timers/promises';
import type { ChatMessage } from '../../../contracts/chat.js';
import type { Generation, Provider, ProviderEvent } from './provider.js';

type Scenario = 'success' | 'slow' | 'fragmented' | 'empty' | 'error' | 'partialError' |
  'timeout' | 'incomplete' | 'refused' | 'length';

function example(persian: boolean) {
  return [
    persian ? 'پاسخ شبیه‌سازی‌شده (Mock) 🧪' : 'Simulated response (mock) 🧪',
    persian ? '## شمارنده' : '## A small counter',
    persian ? '- مقدار `count` را بخوانید.\n- یک واحد اضافه کنید.' :
      '- Read `count`.\n- Add one to the current value.',
    '```typescript\nconst next = (count: number) => count + 1;\n```',
    '```javascript\nconst next = count => count + 1;\n```',
    '```html\n<output>1</output>\n```',
    '```css\noutput { font-weight: bold; }\n```',
    '```csharp\nint Next(int count) => count + 1;\n```',
    '```python\ndef next_count(count):\n    return count + 1\n```',
  ].join('\n\n');
}

// Synthetic accounting for local fixtures only. No tokenizer or model is involved.
const cost = (text: string) => Math.ceil(Buffer.byteLength(text) / 4);

export class MockProvider implements Provider {
  constructor(private readonly delayMs: number, private readonly scenario: Scenario = 'success') {}

  inputCost(prompt: string, messages: readonly ChatMessage[]) {
    return cost(prompt) + messages.reduce((total, message) => total + 4 + cost(message.content), 0);
  }

  outputCost = cost;

  async *generate({ messages, signal }: Generation): AsyncGenerator<ProviderEvent> {
    signal.throwIfAborted();
    if (this.scenario === 'error') throw new Error('Mock failure');
    if (this.scenario === 'timeout') await sleep(2 ** 31 - 1, undefined, { signal });
    if (this.scenario === 'refused') {
      yield { type: 'finish', reason: 'refused' };
      return;
    }
    const source = example(/\p{Script=Arabic}/u.test(messages.at(-1)!.content));
    const chunks = this.scenario === 'fragmented' ? [...source] : source.match(/.{1,24}/gsu)!;
    if (this.scenario !== 'empty') {
      for (const text of chunks) {
        const delay = this.scenario === 'slow' ? Math.max(this.delayMs, 500) : this.delayMs;
        await sleep(delay, undefined, { signal });
        signal.throwIfAborted();
        yield { type: 'text', text };
        if (this.scenario === 'partialError') throw new Error('Mock interruption');
        if (this.scenario === 'incomplete') return;
      }
    }
    yield { type: 'finish', reason: this.scenario === 'length' ? 'length' : 'stop' };
  }
}
