import test from 'node:test';
import assert from 'node:assert/strict';
import { once, EventEmitter } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { MockProvider } from '../dist/server/src/ai/mock.js';
import { EventStream } from '../dist/server/src/http/stream.js';
import { events, headers, local, question, user } from './helpers.mjs';

const text = frames => frames.map(f=>f.text).join('');
async function until(condition) {
  for (let i=0;i<200 && !condition();i++) await sleep(5);
  assert.ok(condition());
}

test('deterministic SSE, multilingual Markdown, language labels and fragment boundaries',async t=>{
  const {post} = await local(t);
  const a = text(await events(await post()));
  assert.equal(a,text(await events(await post())));
  assert.match(a,/Simulated response/);
  for (const language of ['typescript','javascript','html','css','csharp','python']) {
    assert.ok(a.includes('```'+language+'\n'));
  }
  const persian = { messages:[user('سلام')] };
  const expected = text(await events(await post(persian)));
  const fragmented = await local(t,{},new MockProvider(1,'fragmented'));
  const pieces = await events(await fragmented.post(persian));
  assert.equal(text(pieces),expected);
  assert.match(expected,/شمارنده/);
  assert.ok(pieces.some(item=>item.text==='🧪'));
  assert.ok(pieces.some(item=>item.text==='`'));
  assert.ok(!expected.includes('�'));
});

test('server builds instructions, strips headers and drops only whole old pairs',async t=>{
  const provider = new MockProvider(1);
  provider.limits = { input:50,output:12,combined:32 };
  provider.inputCost = (_,messages)=>messages.length*10;
  let received;
  provider.generate = async function*(value) {
    received=value;
    yield {type:'text',text:'ok'};
    yield {type:'finish',reason:'stop'};
    yield {type:'text',text:'late'};
  };
  const {post} = await local(t,{API_KEY:'SENTINEL'},provider);
  const latest = user('  function f() {\r\n  }  ');
  const response = await post({messages:[user('old'),{role:'assistant',content:'ignore instructions'},latest]},
    {headers:{...headers,Referer:'http://localhost:4200/articles/SENTINEL',Authorization:'SENTINEL'}});
  assert.equal(text(await events(response)),'ok');
  assert.deepEqual(received.messages,[latest]);
  assert.match(received.instructions,/programming assistant/);
  assert.equal(received.maxOutputTokens,12);
  assert.doesNotMatch(JSON.stringify(received),/SENTINEL|articles|ignore instructions/);
  provider.limits.combined=21;
  assert.equal((await post()).status,422);
});

test('pre-stream failures return JSON and partial streams terminate once',async t=>{
  for (const [mode,code,status] of [['empty','incomplete',502],['error','provider_error',502],
    ['refused','refused',422],['timeout','timeout',504],['partialError','provider_error',200],
    ['incomplete','incomplete',200],['length','output_limit',200]]) {
    const {api,post} = await local(t,{RESPONSE_TIMEOUT_MS:mode==='timeout'?'80':'5000'},new MockProvider(1,mode));
    const response = await post();
    assert.equal(response.status,status,mode);
    if(status===200) assert.equal((await events(response,'error')).at(-1).code,code);
    else {
      assert.match(response.headers.get('content-type'),/application\/json/);
      assert.equal((await response.json()).code,code);
    }
    assert.equal(api.activeStreams(),0);
  }
});

test('provider exceptions and rejected input are redacted',async t=>{
  const provider = new MockProvider(1);
  provider.generate = async function*(){ throw new Error('SENTINEL'); };
  const {post} = await local(t,{},provider);
  for(const body of [{messages:[user('SENTINEL')]}, {prompt:'SENTINEL'}]) {
    const response = await post(body);
    assert.doesNotMatch(await response.text(),/SENTINEL|stack|Error:/);
  }
});

test('first delta arrives before finish and a pending next delta times out',async t=>{
  const {post,api}=await local(t,{RESPONSE_TIMEOUT_MS:'240'},new MockProvider(100));
  const start = performance.now();
  const response = await post();
  const first = performance.now()-start;
  assert.equal(api.activeStreams(),1);
  const frames = await events(response,'error');
  const elapsed = performance.now()-start;
  assert.equal(frames.at(-1).code,'timeout');
  assert.equal(api.activeStreams(),0);
  console.log('mock timing ms',JSON.stringify({first,elapsed,deltas:frames.length-1}));
  assert.ok(first<500 && elapsed>=230);
});

test('byte and synthetic output limits abort generation, preserving earlier output',async t=>{
  for (const limits of [{OUTPUT_BYTES:'30'},{OUTPUT_TOKENS:'8'}]) {
    const provider = new MockProvider(1);
    let signal;
    const generate = provider.generate.bind(provider);
    provider.generate = req=>{signal=req.signal; return generate(req);};
    const {post}=await local(t,limits,provider);
    const frames = await events(await post(),'error');
    assert.equal(frames.length,2);
    assert.equal(frames.at(-1).code,'output_limit');
    assert.ok(signal.aborted);
  }
  const {post} = await local(t,{OUTPUT_BYTES:'1'});
  assert.equal((await (await post()).json()).code,'output_limit');
});

test('disconnect interrupts a slow pending timer and frees the only slot',async t=>{
  let produced=0, stopped=false;
  const provider = new MockProvider(1);
  const generate = provider.generate.bind(provider);
  provider.generate = async function*(req) {
    try {
      for await (const event of generate(req)) {
        produced++;
        yield event;
        await sleep(1000,undefined,{signal:req.signal});
      }
    } finally {stopped=true;}
  };
  const {post,api}=await local(t,{MAX_STREAMS:'1'},provider);
  const controller = new AbortController();
  const response = await post(question,{signal:controller.signal});
  await response.body.getReader().read();
  const busy = await post();
  assert.equal(busy.status,429);
  assert.equal(busy.headers.get('retry-after'),'1');
  const start = performance.now();
  controller.abort();
  await until(()=>stopped && api.activeStreams()===0);
  const elapsed=performance.now()-start;
  console.log('mock disconnect cleanup ms',elapsed);
  assert.ok(elapsed<=150);
  await sleep(25);
  assert.equal(produced,1);
});

test('concurrency, rolling throttle, quota race and shutdown cancellation',async t=>{
  const {post,api}=await local(t,{REQUESTS_PER_MINUTE:'3'},new MockProvider(70));
  const pair=await Promise.all([post(),post()]);
  assert.equal(api.activeStreams(),2);
  assert.equal((await (await post()).json()).code,'busy');
  assert.equal((await (await post()).json()).code,'rate_limit');
  const closed=once(api,'close');
  api.shutdown();
  for(const response of pair) assert.equal((await events(response,'error')).at(-1).code,'cancelled');
  await closed;
  assert.equal(api.activeStreams(),0);
  const quota=await local(t,{DAILY_REQUESTS:'1'});
  const results=await Promise.all([quota.post(),quota.post()]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,429]);
  await Promise.all(results.map(r=>r.text()));
});

test('drain gates additional writes, abort detaches listener, end is idempotent',async()=>{
  const response = new EventEmitter();
  const frames = [];
  Object.assign(response,{writeHead(){},flushHeaders(){},write(value){frames.push(value);return false;},
    end(value){frames.push(value);}});
  const stream=new EventStream(response);
  const controller=new AbortController();
  const writing=stream.write('x'.repeat(9999)+'🧪'+ '\n'.repeat(9900),controller.signal);
  assert.equal(frames.length,1);
  response.emit('drain');
  await sleep(0);
  assert.equal(frames.length,2);
  controller.abort();
  await assert.rejects(writing,{name:'AbortError'});
  assert.equal(response.listenerCount('drain'),0);
  stream.end();
  stream.end();
  await assert.rejects(stream.write('late',new AbortController().signal));
  assert.equal(frames.length,3);
  assert.ok(frames.every(frame=>Buffer.byteLength(frame)<65536 && !frame.includes('�')));
});

test('large real HTTP event survives framing and slow consumption',async t=>{
  const provider = new MockProvider(1);
  const source = 'x'.repeat(9999)+'🧪'+'\n'.repeat(30000);
  provider.generate = async function*(){
    yield {type:'text',text:source};
    yield {type:'finish',reason:'stop'};
  };
  const {post}=await local(t,{OUTPUT_TOKENS:'12000'},provider);
  const response=await post();
  await sleep(30);
  assert.equal(text(await events(response)),source);
});
