import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApi } from '../dist/server/src/http.js';
import { readConfig } from '../dist/server/src/config.js';
import { MockProvider } from '../dist/server/src/ai/mock.js';

export const user = content => ({role:'user',content});
export const question = { messages:[user('counter?')] };
export const headers = { 'Content-Type':'application/json', Accept:'text/event-stream' };

export async function local(t, settings = {}, provider = new MockProvider(1)) {
  const api = createApi(readConfig({REQUESTS_PER_MINUTE:'100', ...settings}), provider);
  api.listen(0,'127.0.0.1');
  await once(api,'listening');
  t.after(() => {
    api.shutdown();
    api.closeAllConnections();
  });
  const base = 'http://127.0.0.1:' + api.address().port;
  const url = base + '/api/ai/chat';
  const post = (body = question, init = {}) => fetch(url,{
    method:'POST', headers, body:typeof body === 'string' ? body : JSON.stringify(body), ...init,
  });
  return {api,url,base,post};
}

export async function events(response, terminal = 'done') {
  assert.equal(response.status,200);
  assert.equal(response.headers.get('content-type'),'text/event-stream; charset=utf-8');
  assert.equal(response.headers.get('cache-control'),'no-cache');
  assert.equal(response.headers.get('x-accel-buffering'),'no');
  const chunks = (await response.text()).split('\n\n');
  assert.equal(chunks.pop(),'');
  const frames = chunks.map((chunk,index)=>{
    const match = /^event: (delta|done|error)\ndata: (.+)$/.exec(chunk);
    assert.ok(match);
    assert.ok(Buffer.byteLength(chunk)+2 <= 65536);
    const data = JSON.parse(match[2]);
    assert.equal(data.seq,index+1);
    assert.equal(match[1], index === chunks.length-1 ? terminal : 'delta');
    return data;
  });
  assert.ok(frames.length>1);
  return frames;
}
