import test from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { readConfig } from '../dist/server/src/config.js';
import { Limits } from '../dist/server/src/http/limits.js';
import { MockProvider } from '../dist/server/src/ai/mock.js';
import { validate } from '../dist/server/src/http/validation.js';
import { headers, local, question, user } from './helpers.mjs';

test('startup rejects invalid numeric settings, unsupported modes and inconsistent limits',()=>{
  for (const env of [{MAX_BODY_BYTES:'262145'},{MAX_PAIRS:'6'},{INPUT_TOKENS:'0'},
    {AI_PROVIDER:'live'},{OUTPUT_BYTES:'-1'},{MAX_STREAMS:'Infinity'},{RESPONSE_TIMEOUT_MS:'2147483648'},
    {MAX_BODY_BYTES:'43'}, {MAX_CONTEXT_BYTES:'49151'}, {OUTPUT_BYTES:'98305'},
    {MAX_MESSAGE_BYTES:'98305'}, {INPUT_TOKENS:'1'}, {DAILY_TOKENS:'2049'}, {VISIBLE_BYTES:'1'},{DAILY_TOKENS:'100'},{MOCK_DELAY_MS:'1.2'},{PORT:''}]) {
    assert.throws(()=>readConfig(env));
  }
});

test('bad schema, roles, message order, extra fields and JSON never enter provider',async t=>{
  let calls = 0;
  const provider = new MockProvider(1);
  provider.generate = async function*(){calls++;};
  const {post} = await local(t,{},provider);
  const a = {role:'assistant',content:'a'};
  for (const bad of ['{','null','[]',{}, { ...question,scenario:'error' }, { ...question,route:'/articles' },
    ...[[],[user('')],[user('  ')],[user(3)],[user('\ud800')],[a],[user('x'),a],[null],
      [{role:'system',content:'prompt'}],[{...user('x'),title:'article'}],
      [user('a'),user('b'),user('c')],[user('a'),a,a]].map(messages=>({messages}))]) {
    const response = await post(bad);
    assert.equal(response.status,400);
    assert.equal((await response.json()).code,'invalid_request');
  }
  assert.equal(calls,0);
});

test('optional attachments accept supported text files and reject malformed or unsupported files',()=>{
  const config=readConfig({MAX_CONTEXT_BYTES:'500',MAX_MESSAGE_BYTES:'500',OUTPUT_BYTES:'200'});
  const messages=[user('Fix these files')];
  const attachments=[{name:'component.ts',content:'export class Example {}'},
    {name:'view.html',content:'<p>Example</p>'},{name:'theme.scss',content:'.x { color: red }'},
    {name:'data.json',content:'{}'},{name:'notes.log',content:'ok'}];
  assert.deepEqual(JSON.parse(validate({messages,attachments},config)[0].content.split('Attachments (JSON):\n')[1]),attachments);
  assert.deepEqual(validate({messages},config),messages);
  for(const bad of [
    [{name:'x.exe',content:'x'}],[{name:'x.ts',content:'a\0b'}],[{name:'../x.ts',content:'x'}],
    [{name:'x.ts',content:'x',extra:true}],[{name:'x.ts',content:3}],
    Array.from({length:6},(_,i)=>({name:`${i}.txt`,content:'x'})),
    [{name:'big.txt',content:'x'.repeat(501)}],
  ]) assert.throws(()=>validate({messages,attachments:bad},config));
});

test('unit, UTF-8 byte, total and five-pair boundaries preserve code',()=>{
  const config = readConfig({MAX_INPUT_UNITS:'8',MAX_MESSAGE_BYTES:'8',MAX_CONTEXT_BYTES:'12',OUTPUT_BYTES:'4'});
  const valid = {messages:[user('  code  ')]};
  assert.deepEqual(validate(valid,config),valid.messages);
  for (const text of ['123456789','سلامی']) {
    assert.throws(()=>validate({messages:[user(text)]},config),{code:'too_large'});
  }
  const pairs = Array.from({length:5},()=>[user('u'),{role:'assistant',content:'a'}]).flat();
  assert.equal(validate({messages:[...pairs,user('ab')]},config).length,11);
  assert.throws(()=>validate({messages:[...pairs,user('abc')]},config),{code:'context_limit'});
  assert.throws(()=>validate({messages:[...pairs,...pairs,user('q')]},readConfig({})),{code:'context_limit'});
});

test('methods, origin and body guards, config projection, no CORS',async t=>{
  const {post,url,base} = await local(t,{MAX_BODY_BYTES:'120',MAX_CONTEXT_BYTES:'70',MAX_MESSAGE_BYTES:'50',OUTPUT_BYTES:'20',API_KEY:'sensitive'});
  const config = await (await fetch(base+'/api/ai/config')).json();
  assert.deepEqual(config,{ maxAttachmentBytes:16384,maxTotalAttachmentBytes:49152,mode:'mock', maxInputUnits:16000,maxMessageBytes:50,outputBytes:20,
    maxContextBytes:70,maxBodyBytes:120,maxPairs:5,visibleTurns:30,visibleBytes:524288,clientTimeoutMs:65000 });
  assert.equal((await fetch(url)).status,405);
  for (const [extra,status] of [[{Origin:'https://invalid.test'},403],[{Origin:'null'},403],
      [{'Content-Type':'text/plain'},415],[{'Content-Encoding':'gzip'},415]]) {
    const response = await post(question,{headers:{...headers,...extra}});
    assert.equal(response.status,status);
    assert.equal(response.headers.get('access-control-allow-origin'),null);
  }
  assert.equal((await post('x'.repeat(121))).status,413);
  assert.equal((await post('x'.repeat(120))).status,400);
  assert.equal((await post(question,{body:Buffer.from([255])})).status,400);
});

test('socket rejects foreign host, chunked overflow and idle upload',async t=>{
  const {url} = await local(t,{MAX_BODY_BYTES:'64',MAX_CONTEXT_BYTES:'20',MAX_MESSAGE_BYTES:'10',OUTPUT_BYTES:'10',BODY_TIMEOUT_MS:'100'});
  function upload(host, chunks) {
    return new Promise((resolve,reject)=>{
      const req = request(url,{method:'POST',headers:{...headers,...host}},res=>{
        res.resume();
        resolve(res.statusCode);
        res.on('end',()=>req.destroy());
      });
      req.on('error',reject);
      for (const chunk of chunks) req.write(chunk);
      req.flushHeaders();
    });
  }
  assert.equal(await upload({Host:'invalid.test'},['a']),403);
  assert.equal(await upload({},['a'.repeat(32),'b'.repeat(33)]),413);
  assert.equal(await upload({},['{']),504);
});

test('rolling minute and UTC reservations use a deterministic clock',()=>{
  let now = Date.UTC(2026,1,1);
  const config = readConfig({REQUESTS_PER_MINUTE:'1',DAILY_REQUESTS:'2',DAILY_TOKENS:'3000',
    OUTPUT_TOKENS:'1000'});
  const limits = new Limits(config,()=>now);
  limits.checkRate('a');
  limits.checkRate('b');
  assert.throws(()=>limits.checkRate('a'),{code:'rate_limit',retryAfter:60});
  now += 60000;
  limits.checkRate('a');
  const release = limits.reserve(3000);
  release(); release();
  assert.equal(limits.activeStreams,0);
  assert.throws(()=>limits.reserve(1),{code:'quota'});
  now += 86400000;
  limits.reserve(1)();
  limits.reserve(1)();
  assert.throws(()=>limits.reserve(1),{code:'quota'});
  new Limits(config,()=>now).reserve(1)();
});

test('file content, names and JSON framing count for retained turns and quota', async()=>{
  const {prepare}=await import('../dist/server/src/ai/chat.js');
  const config=readConfig({});
  const files=[{name:'a.ts',content:'x\n"y"'},{name:'b.ts',content:'z'}];
  const old={...user('review'),attachments:files};
  const latest=user('follow up');
  const history=validate({messages:[old,{role:'assistant',content:'ok'},latest]},config);
  const provider=new MockProvider(1);
  const signal=new AbortController().signal;
  const full=prepare(history,config,provider,signal);
  const cost=provider.inputCost(full.request.instructions,history);
  assert.equal(full.reservation,cost+full.request.maxOutputTokens);
  assert.deepEqual(JSON.parse(full.request.messages[0].content.split('Attachments (JSON):\n')[1]),files);
  assert.deepEqual(prepare(history,{...config,inputTokens:cost-1},provider,signal).request.messages,[latest]);
  const current=validate({messages:[user('review')],attachments:files},config);
  const exact=provider.inputCost(full.request.instructions,current);
  assert.deepEqual(prepare(current,{...config,inputTokens:exact},provider,signal).request.messages,current);
  assert.throws(()=>prepare(current,{...config,inputTokens:exact-1},provider,signal),{code:'context_limit'});
});

test('attachment size limits count UTF-8 bytes per file and across turns',()=>{
  const config=readConfig({MAX_ATTACHMENT_BYTES:'4',MAX_TOTAL_ATTACHMENT_BYTES:'6'});
  const turn=content=>({...user('q'),attachments:[{name:'x.txt',content}]});
  assert.equal(validate({messages:[turn('🙂')]},config).length,1);
  assert.throws(()=>validate({messages:[turn('🙂a')]},config),{code:'too_large'});
  assert.throws(()=>validate({messages:[turn('🙂'),{role:'assistant',content:'ok'},turn('abc')]},config),{code:'too_large'});
});
