import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { MockProvider } from '../dist/server/src/ai/mock.js';
import { local, question } from './helpers.mjs';

test('abort before headers ends the slow mock and retains daily reservation', async t => {
  const mock = new MockProvider(1, 'slow');
  const start = Promise.withResolvers();
  const end = Promise.withResolvers();
  const original = mock.generate.bind(mock);
  let emitted = 0;
  mock.generate = async function*(input) {
    start.resolve(input.signal);
    try {
      for await (const event of original(input)) {
        emitted++;
        yield event;
      }
    } finally { end.resolve(); }
  };
  const {post, api} = await local(t,{DAILY_REQUESTS:'1'}, mock);
  const controller = new AbortController();
  const pending = post(question,{signal:controller.signal});
  const signal = await start.promise;
  controller.abort();
  await assert.rejects(pending,{name:'AbortError'});
  await end.promise;
  await sleep(0);
  assert.equal(signal.aborted,true);
  assert.equal(emitted,0);
  assert.equal(api.activeStreams(),0);
  assert.equal((await (await post()).json()).code,'quota');
});

test('shutdown cancels pending first delta with a safe JSON response', async t => {
  const {api,post} = await local(t,{},new MockProvider(1,'timeout'));
  const started = once(api,'request');
  const pending = post();
  await started;
  while (!api.activeStreams()) await sleep(1);
  api.shutdown();
  const response = await pending;
  assert.equal(response.status,503);
  assert.equal((await response.json()).code,'cancelled');
  assert.equal(api.activeStreams(),0);
});

test('overflow signals the provider before closing its iterator',async t=>{
  const mock = new MockProvider(1);
  let cancelledOnReturn = false;
  mock.generate = async function*(input) {
    try {
      yield {type:'text',text:'too long'};
    } finally {cancelledOnReturn=input.signal.aborted;}
  };
  const {post} = await local(t,{OUTPUT_BYTES:'3'},mock);
  assert.equal((await (await post()).json()).code,'output_limit');
  assert.ok(cancelledOnReturn);
});

test('accepted five-pair history reaches only the provider with original whitespace', async t=>{
  const provider = new MockProvider(1);
  const messages = Array.from({length:11},(_,i)=>({
    role:i%2 ? 'assistant' : 'user', content:'  message '+i+'\n',
  }));
  let seen;
  provider.generate = async function*(input) {
    seen=input.messages;
    yield {type:'text',text:'mock'};
    yield {type:'finish',reason:'stop'};
  };
  const {post}=await local(t,{},provider);
  await (await post({messages})).text();
  assert.deepEqual(seen,messages);
});

test('message and context overflow fail over HTTP before provider work',async t=>{
  let calls=0;
  const provider = new MockProvider(1);
  provider.generate=async function*(){calls++;};
  const {post}=await local(t,{MAX_INPUT_UNITS:'8',MAX_CONTEXT_BYTES:'10',MAX_MESSAGE_BYTES:'8',OUTPUT_BYTES:'5'},provider);
  const user = {role:'user', content:'12345678'};
  assert.equal((await post({messages:[{...user,content:'123456789'}]})).status,413);
  assert.equal((await post({messages:[user,{role:'assistant',content:'123'},user]})).status,422);
  assert.equal(calls,0);
});

test('synchronous transport failure aborts before provider iterator cleanup', async t => {
  const mock = new MockProvider(1);
  let aborted;
  mock.generate = async function*({signal}) {
    try { yield {type:'text', text:'one'}; }
    finally { aborted = signal.aborted; }
  };
  const {api,post} = await local(t,{},mock);
  api.once('request', (_,res) => { res.write = () => { throw new Error('transport'); }; });
  const result = await (await post()).text();
  assert.match(result, /"code":"cancelled"/);
  assert.equal(aborted,true);
  assert.equal(api.activeStreams(),0);
});
