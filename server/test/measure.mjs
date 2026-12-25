// Standalone local probe. Run after building the server with node --expose-gc.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { createApi } from '../dist/server/src/http.js';
import { readConfig } from '../dist/server/src/config.js';
import { MockProvider } from '../dist/server/src/ai/mock.js';
import { headers, question } from './helpers.mjs';

const config = readConfig({REQUESTS_PER_MINUTE:'250', DAILY_REQUESTS:'250',DAILY_TOKENS:'1000000'});
const provider = new MockProvider(config.delayMs);
const speed = new MockProvider(1);
const api = createApi(config,provider);
api.listen(0,config.host);
await once(api,'listening');
const url = 'http://127.0.0.1:'+api.address().port+'/api/ai/chat';
const post = signal=>fetch(url,{method:'POST',headers,body:JSON.stringify(question),signal});
const sample = () => {
  global.gc();
  const {heapUsed,rss}=process.memoryUsage();
  return {heapUsed,rss,streams:api.activeStreams(),listeners:api.listenerCount('connection')};
};
try {
  for (let i=0;i<5;i++) {
    const controller=new AbortController();
    const start=performance.now();
    const response=await post(controller.signal);
    const reader=response.body.getReader();
    const first=await reader.read();
    const time=performance.now();
    assert.match(new TextDecoder().decode(first.value),/event: delta/);
    const second=await reader.read();
    const secondAt=performance.now();
    assert.match(new TextDecoder().decode(second.value),/event: delta/);
    controller.abort();
    while(api.activeStreams() && performance.now()-secondAt<2000) await sleep(1);
    assert.equal(api.activeStreams(),0);
    console.log('ms', {first:time-start,gap:secondAt-time,cleanup:performance.now()-secondAt});
  }
  provider.generate = speed.generate.bind(speed);
  for(let i=1;i<=110;i++) {
    const response=await post();
    assert.match(await response.text(),/event: done/);
    assert.equal(api.activeStreams(),0);
    if([10,60,110].includes(i)) console.log(i,sample());
  }
} finally {
  api.shutdown();
  api.closeAllConnections();
}
