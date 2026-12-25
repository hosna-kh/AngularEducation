import { test, expect } from '@playwright/test';

test('development proxy forwards incremental data and disconnects to the local API', async ()=>{
  const origin = 'http://127.0.0.1:4200';
  const send = (signal?: AbortSignal) => fetch(origin + '/api/ai/chat', {
    method:'POST', signal,
    headers: { Origin:origin, 'Content-Type':'application/json', Accept:'text/event-stream' },
    body: JSON.stringify({messages:[{role:'user', content:'Sample'}]}),
  });
  const first = new AbortController();
  const response = await send(first.signal);
  expect(response.status).toBe(200);
  const chunk = await response.body!.getReader().read();
  expect(new TextDecoder().decode(chunk.value)).toContain('event: delta');
  const busy = await send();
  expect(busy.status).toBe(429);
  expect((await busy.json()).code).toBe('busy');
  const start = performance.now();
  first.abort();
  // Allow the proxy to notify the backend before making one independent probe.
  await new Promise(resolve=>setTimeout(resolve,100));
  const next = await send();
  expect(next.status).toBe(200);
  console.log('Abort to next proxied response headers including 100ms wait',performance.now()-start);
  expect(await next.text()).toMatch(/event: done\ndata: {"seq":\d+}\n\n$/);
});
