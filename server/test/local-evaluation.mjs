import { writeFile } from 'node:fs/promises';
import { createApi } from '../dist/server/src/http.js';
import { readConfig } from '../dist/server/src/config.js';
import { OllamaProvider } from '../dist/server/src/ai/ollama.js';

const config = readConfig({ ...process.env, AI_PROVIDER: 'ollama', PORT: '3108', MAX_STREAMS: '1',
  RESPONSE_TIMEOUT_MS: '600000', OLLAMA_CONTEXT_LENGTH: '4096',
  OLLAMA_MAX_OUTPUT_TOKENS: '1024', OLLAMA_TEMPERATURE: '0.2' });
const provider = new OllamaProvider({ baseUrl: config.ollamaBaseUrl, model: config.ollamaModel,
  contextLength: config.ollamaContextLength, maxOutputTokens: config.ollamaMaxOutputTokens,
  temperature: config.ollamaTemperature });
const api = createApi(config, provider);
api.listen(3108, '127.0.0.1');
await new Promise(resolve => api.once('listening', resolve));

const cases = [
  { label: 'English programming', language: 'English', kind: 'programming',
    question: 'In Angular 21, explain when to use computed() and show a small TypeScript example.' },
  { label: 'English bug correction', language: 'English', kind: 'correction',
    question: 'Fix this Angular 21 bug and explain it: const quantity = signal(1); const total = computed(() => quantity * 4);' },
  { label: 'English dependent follow-up', language: 'English', kind: 'follow-up',
    question: 'Based on your correction, why does quantity() matter and how can I test updates?' },
  { label: 'Persian programming', language: 'Persian', kind: 'programming',
    question: 'در Angular 21 توضیح بده computed() چه زمانی کاربرد دارد و یک نمونه کوتاه TypeScript نشان بده.' },
  { label: 'Persian bug correction', language: 'Persian', kind: 'correction',
    question: 'این خطا را در Angular 21 اصلاح و توضیح بده: const quantity = signal(1); const total = computed(() => quantity * 4);' },
  { label: 'Persian dependent follow-up', language: 'Persian', kind: 'follow-up',
    question: 'بر اساس اصلاح شما، چرا quantity() لازم است و چطور می‌توانم تغییر مقدار را آزمایش کنم؟' },
];

const results = [];
try {
  for (const item of cases) {
    const messages = item.kind === 'follow-up'
      ? [{ role: 'user', content: cases[cases.indexOf(item) - 1].question },
        { role: 'assistant', content: results.at(-1).response }, { role: 'user', content: item.question }]
      : [{ role: 'user', content: item.question }];
    const start = performance.now();
    const response = await fetch('http://127.0.0.1:3108/api/ai/chat', { method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({ messages }) });
    if (!response.ok) throw new Error(item.label + ' HTTP ' + response.status);
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let pending = '', text = '', firstMs, terminal = false;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      pending += decoder.decode(value, { stream: true });
      const frames = pending.split('\n\n');
      pending = frames.pop();
      for (const frame of frames) {
        const event = /^event: (\w+)\ndata: (.+)$/s.exec(frame);
        if (!event) continue;
        const payload = JSON.parse(event[2]);
        if (event[1] === 'delta') { firstMs ??= performance.now() - start; text += payload.text; }
        if (event[1] === 'error') throw new Error(item.label + ' ' + payload.code);
        if (event[1] === 'done') terminal = true;
      }
    }
    if (!terminal || !text.trim()) throw new Error(item.label + ' missing terminal event or output');
    const stats = provider.lastStats;
    results.push({ case: item.label, language: item.language, status: 'passed',
      httpMs: Math.round(performance.now() - start), firstDeltaMs: Math.round(firstMs ?? 0),
      promptTokens: stats?.promptTokens, outputTokens: stats?.outputTokens,
      outputTokensPerSecond: stats?.outputTokens && stats.outputNanos
        ? Number((stats.outputTokens / (stats.outputNanos / 1e9)).toFixed(2)) : null,
      response: text });
    await writeFile('.runtime/phase08/local-evaluation.json', JSON.stringify(results, null, 2));
    console.log(JSON.stringify({ case: item.label, httpMs: results.at(-1).httpMs,
      firstDeltaMs: results.at(-1).firstDeltaMs, outputTokens: stats?.outputTokens,
      outputTokensPerSecond: results.at(-1).outputTokensPerSecond }));
  }
} finally {
  api.shutdown();
  api.closeAllConnections();
}
