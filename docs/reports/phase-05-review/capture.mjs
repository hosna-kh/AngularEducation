// Run from the project root after compiling the current backend.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const built = pathToFileURL(resolve('server/dist/server/src') + '/');
const { createApi } = await import(new URL('http.js', built));
const { readConfig } = await import(new URL('config.js', built));
const { MockProvider } = await import(new URL('ai/mock.js', built));
const dir = new URL('./captures/', import.meta.url);
await mkdir(dir, {recursive:true});

const scenarios = [
  ['01-success','success','Show a counter example.'],
  ['02-markdown-code','fragmented','Show Markdown with code blocks in six languages.'],
  ['03-mixed','success','یک مثال شمارنده با TypeScript نشان بده.'],
  ['04-partial-error','partialError','Show a counter example.'],
  ['05-cancelled','slow','Show a counter example.'],
];
const records = [];
for (const [file, scenario, content] of scenarios) {
  const config = readConfig({MOCK_DELAY_MS: scenario === 'fragmented' ? '5' : '100'});
  const provider = new MockProvider(config.delayMs, scenario);
  const api = createApi(config, provider);
  const start = performance.now();
  const elapsed = () => Math.round((performance.now()-start)*100)/100;
  const trace = [];
  const observe = (action, data={}) => trace.push({ms:elapsed(),action,active:api.activeStreams(),...data});
  let emitted = 0;
  let providerSignal;
  let closed = false;
  const original = provider.generate.bind(provider);
  provider.generate = async function* (request) {
    providerSignal = request.signal;
    providerSignal.addEventListener('abort',()=>observe('provider signal aborted'),{once:true});
    try {
      for await (const event of original(request)) {
        if (event.type === 'text') emitted++;
        yield event;
      }
    } finally {
      closed = true;
      observe('provider iterator closed',{emitted});
    }
  };
  api.listen(0, config.host);
  await once(api, 'listening');
  try {
    const url = 'http://127.0.0.1:' + api.address().port + '/api/ai/chat';
    const body = JSON.stringify({messages:[{role:'user', content}]});
    const controller = new AbortController();
    const headers = {'Content-Type':'application/json',Accept:'text/event-stream'};
    const time = new Date().toISOString();
    const response = await fetch(url,{method:'POST',headers,body,signal:controller.signal});
    assert.equal(response.status,200);
    assert.equal(response.headers.get('content-type'),'text/event-stream; charset=utf-8');
    const reader = response.body.getReader();
    const chunks = [];
    let firstMs;
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      firstMs ??= elapsed();
      chunks.push(Buffer.from(value));
      if (scenario === 'slow' && Buffer.concat(chunks).includes('\n\n')) {
        observe('received SSE frame',{emitted});
        observe('calling AbortController.abort()');
        controller.abort();
        try { await reader.read(); assert.fail('Read unexpectedly succeeded'); }
        catch (err) {
          observe('client read rejected',{name:err.name});
          assert.equal(err.name,'AbortError');
        }
        for (let i=0;i<200 && api.activeStreams();i++) await sleep(5);
        observe('cleanup check',{closed,aborted:providerSignal.aborted,emitted});
        assert.ok(closed && providerSignal.aborted);
        assert.equal(api.activeStreams(),0);
        await sleep(650);
        observe('after another slow-provider interval',{emitted});
        assert.equal(emitted,1);
        break;
      }
    }
    const raw = Buffer.concat(chunks);
    const frames = new TextDecoder('utf-8',{fatal:true}).decode(raw).split('\n\n');
    assert.equal(frames.pop(),'');
    const terminal = scenario === 'slow' ? 'delta' : scenario === 'partialError' ? 'error' : 'done';
    const data = frames.map((frame,i)=>{
      const [event,line] = frame.split('\n');
      assert.equal(event,'event: ' + (i===frames.length-1 ? terminal : 'delta'));
      const payload = JSON.parse(line.slice(6));
      assert.equal(payload.seq,i+1);
      return payload;
    });
    assert.ok(data[0].text);
    if (scenario === 'partialError') assert.equal(data.at(-1).code,'provider_error');
    const text = data.map(d=>d.text).join('');
    if (scenario === 'fragmented') assert.match(text,/## .*\n[\s\S]*```typescript/);
    if (file === '03-mixed') assert.ok(/\p{Script=Arabic}/u.test(text) && text.includes('typescript'));
    await writeFile(new URL(file+'.txt',dir),raw);
    if (scenario === 'slow') await writeFile(new URL('06-cancellation-trace.txt',dir),JSON.stringify(trace,null,2));
    records.push({file,time,url,method:'POST',headers,body,scenario,delayMs:config.delayMs,
      status:response.status,responseHeaders:Object.fromEntries(response.headers),firstMs,
      reads:chunks.length,bytes:raw.length,frames:frames.length,terminal});
    console.log(file,raw.length,frames.length,terminal);
  } finally {
    api.shutdown();
    api.closeAllConnections();
  }
}
await writeFile(new URL('07-http-metadata.txt',dir),JSON.stringify(records,null,2));
