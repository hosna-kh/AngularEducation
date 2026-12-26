import { afterEach, expect, test, vi } from 'vitest';
import type { ChatConfig } from '../../contracts/chat-types';
import { admit, bytes, prepare, validConfig, type Turn } from '../src/app/chat/context';
import { EventParser, errors } from '../src/app/chat/protocol';
import { Conversation } from '../src/app/chat/store';

const config: ChatConfig = {mode:'mock',maxInputUnits:100,maxMessageBytes:100,maxBodyBytes:2000,
  maxContextBytes:1000,outputBytes:100,visibleTurns:30,visibleBytes:500,maxPairs:5,clientTimeoutMs:5000};
const encode = (s:string) => new TextEncoder().encode(s);
const frame = (event:string,data:unknown) => 'event: '+event+'\ndata: '+JSON.stringify(data)+'\n\n';
const delta = (seq:number,text='سلام 🧪') => frame('delta',{seq,text});
const done = (seq:number) => frame('done',{seq});
const parse = (s:string) => {
  const p = new EventParser();
  const events = [...p.push(encode(s))];
  p.finish();
  return events;
};
const response = (body:string) => new Response(body,{headers:{'Content-Type':'text/event-stream'}});
afterEach(() => {vi.unstubAllGlobals(); vi.useRealTimers();});

test('public projection rejects missing, extra, inconsistent and unsafe values',()=>{
  expect(validConfig(config)).toBe(true);
  for (const patch of [{mode:'live'},{extra:1},{maxPairs:6},{outputBytes:undefined},{maxInputUnits:0},
    {visibleTurns:1.5},{visibleBytes:199},{maxContextBytes:99},{maxMessageBytes:1001},
    {outputBytes:1001},{maxBodyBytes:1042},{maxBodyBytes:262145},{clientTimeoutMs:2**31}]) {
    expect(validConfig({...config,...patch})).toBe(false);
  }
});

const pair = (id:number, outcome:Turn['outcome']='completed'):Turn =>
  ({id,question:'q'+id,answer:'a',outcome,size:bytes('q'+id+'a')});
test('recent whole pairs only, UTF-8 text and encoded JSON each bind independently',()=>{
  const history = Array.from({length:8},(_,i)=>pair(i));
  history.push(pair(8,'failed'),pair(9,'interrupted'));
  const question = '   سلام\n🧪  ';
  const body = prepare(history,question,config).body!;
  const messages = JSON.parse(body).messages;
  expect(messages).toHaveLength(11);
  expect(messages[0].content).toBe('q3');
  expect(messages.at(-1)).toEqual({role:'user',content:question});
  expect(bytes(question)).toBe(18);
  expect(prepare(history,question,{...config,maxMessageBytes:17}).error).toBeTruthy();
  expect(prepare(history,question,{...config,maxInputUnits:5}).error).toBeTruthy();
  const smaller = prepare(history,question,{...config,maxBodyBytes:bytes(body)-1}).body!;
  expect(JSON.parse(smaller).messages[0].content).toBe('q4');
  const short = prepare(history,question,{...config,maxContextBytes:21}).body!;
  expect(JSON.parse(short).messages).toHaveLength(3);
  expect(prepare([], '\u0001'.repeat(90),{...config,maxBodyBytes:150}).error).toBeTruthy();
  expect(history).toHaveLength(10);
});
test('whole visible turns and reserved active answer bound retention',()=>{
  let turns:Turn[] = [];
  for(let i=0;i<1000;i++) turns = admit(turns,pair(i),config);
  expect(turns).toHaveLength(30);
  expect(admit(turns,pair(1000),{...config,visibleTurns:1})).toEqual([pair(1000)]);
  expect(admit(turns,pair(1000),{...config,visibleBytes:200}).reduce((n,t)=>n+t.size,0)).toBeLessThanOrEqual(100);
});
test('bytewise Persian, emoji, Markdown, CRLF and coalesced repeated deltas',()=>{
  const raw = delta(1)+delta(1)+delta(2)+delta(3,'~~')+delta(4,'~ts\n')+done(5);
  const parser = new EventParser();
  const events = [...encode(raw.replaceAll('\n','\r\n'))].flatMap(b=>[...parser.push(Uint8Array.of(b))]);
  parser.finish();
  expect(events).toEqual(parse(raw));
  expect(events.map(e=>e.data.seq)).toEqual([1,2,3,4,5]);
  expect(events[0]!.data).toEqual({seq:1,text:'سلام 🧪'});
});
test('rejects malformed, gapped, truncated or oversized streams',()=>{
  for(const s of [delta(1),delta(2),done(1),delta(1)+done(3),delta(1)+done(2)+'x',
    delta(1,''),delta(1,'\ud800'),delta(1)+frame('done',{seq:2,x:1}),frame('delta',{seq:1,text:3}),
    delta(1)+frame('error',{seq:2,code:'unknown',message:'x'}),'event: delta\ndata: {\n\n']) {
    expect(()=>parse(s)).toThrow();
  }
  expect(()=>[...new EventParser().push(Uint8Array.of(255))]).toThrow();
  const n = 65536 - bytes(delta(1,''));
  expect(parse(delta(1,'x'.repeat(n))+done(2))).toHaveLength(2);
  expect(()=>parse(delta(1,'x'.repeat(n+1))+done(2))).toThrow();
  expect(()=>[...new EventParser().push(new Uint8Array(65537))]).toThrow();
});

function ready() {
  const chat = new Conversation();
  chat.config.set(config);
  chat.edit('sample');
  return chat;
}
test('single request, reset during connect, stale completion and stop after done',async()=>{
  let resolve!: (r:Response)=>void;
  const pending = new Promise<Response>(r=>resolve=r);
  const send = vi.fn().mockReturnValueOnce(pending).mockResolvedValue(response(delta(1,'new')+done(2)));
  vi.stubGlobal('fetch',send);
  const chat = ready();
  const old = chat.send();
  expect(chat.status()).toBe('connecting');
  await chat.send();
  expect(send).toHaveBeenCalledTimes(1);
  chat.reset();
  expect(chat.status()).toBe('idle');
  chat.edit('again');
  await chat.send();
  resolve(response(delta(1,'old')+done(2)));
  await old;
  chat.stop();
  expect(chat.status()).toBe('completed');
  expect(chat.turns().map(t=>t.answer)).toEqual(['new']);
});
test('Stop wins during pending read, keeps partial text and releases lock on disconnect',async()=>{
  let controller!:ReadableStreamDefaultController<Uint8Array>;
  const source = new ReadableStream<Uint8Array>({start(c){controller=c;c.enqueue(encode(delta(1)));}});
  vi.stubGlobal('fetch',async()=>new Response(source,{headers:{'Content-Type':'text/event-stream'}}));
  const chat = ready();
  const pending = chat.send();
  await vi.waitFor(()=>expect(chat.status()).toBe('streaming'));
  chat.stop();
  controller.error(new Error('private'));
  await pending;
  expect(chat.status()).toBe('interrupted');
  expect(chat.turns()[0]!.answer).toBe('سلام 🧪');
  expect(source.locked).toBe(false);
});
test('timeout wins over late completion and restores editable question',async()=>{
  vi.useFakeTimers();
  vi.stubGlobal('fetch',()=>new Promise(resolve=>setTimeout(()=>resolve(response(delta(1)+done(2))),5001)));
  const chat = ready();
  const pending = chat.send();
  await vi.advanceTimersByTimeAsync(5002);
  await pending;
  expect(chat.turns()[0]!.error).toBe(errors.timeout);
  expect(chat.draft()).toBe('sample');
  expect(vi.getTimerCount()).toBe(0);
});
test('safe failures preserve partial text and enforce output cap',async()=>{
  for(const raw of [delta(1)+delta(2,'x'.repeat(100)),delta(1),delta(1)+frame('error',
    {seq:2,code:'provider_error',message:'private'})]) {
    const reply = response(raw);
    vi.stubGlobal('fetch',async()=>reply);
    const chat = ready();
    await chat.send();
    expect(chat.status()).toBe('failed');
    expect(chat.turns()[0]!.error).not.toContain('private');
    expect(chat.turns()[0]!.answer).toBe('سلام 🧪');
    expect(reply.body!.locked).toBe(false);
  }
});

test('only approved error descriptions reach the store and wrong MIME fails closed',async()=>{
  for (const [code,message] of Object.entries(errors)) {
    vi.stubGlobal('fetch',async()=>Response.json({code,message:'private stack'},{status:400}));
    const chat = ready();
    await chat.send();
    expect(chat.turns()[0]!.error).toBe(message);
    expect(chat.draft()).toBe('sample');
  }
  vi.stubGlobal('fetch',async()=>new Response(delta(1)+done(2)));
  const chat = ready();
  await chat.send();
  expect(chat.status()).toBe('failed');
  expect(chat.turns()[0]!.answer).toBe('');
});

test('Stop before first byte wins over late rejection, setup gates generation',async()=>{
  const send = vi.fn().mockRejectedValue(new Error('private'));
  vi.stubGlobal('fetch',send);
  const chat = new Conversation();
  chat.edit('sample');
  await chat.send();
  expect(send).not.toHaveBeenCalled();
  chat.config.set(config);
  const pending = chat.send();
  chat.stop();
  expect(send.mock.calls[0]![1].signal.aborted).toBe(true);
  await pending;
  expect(chat.status()).toBe('interrupted');
  expect(chat.turns()[0]!.error).toBeUndefined();
});

test('file selection is atomic and failed requests preserve the draft and files',async()=>{
  const chat=new Conversation();
  chat.config.set({...config,maxAttachmentBytes:4,maxTotalAttachmentBytes:6});
  chat.edit('fix');
  await chat.attach([new File(['ok'],'a.ts'),new File(['abc'],'b.log')]);
  expect(chat.files().map(f=>f.name)).toEqual(['a.ts','b.log']);
  chat.remove(1);
  for (const file of [new File(['x'],'bad.exe'),new File(['abcde'],'big.ts'),new File(['\0'],'binary.txt')]) {
    await chat.attach([file]);
    expect(chat.validation()).toBeTruthy();
    expect(chat.files()).toEqual([{name:'a.ts',content:'ok'}]);
  }
  vi.stubGlobal('fetch',vi.fn(async()=>Response.json({code:'context_limit'},{status:422})));
  await chat.send();
  expect(chat.draft()).toBe('fix');
  expect(chat.files()[0]?.name).toBe('a.ts');
  expect(chat.turns()[0]?.error).toBe(errors.context_limit);
});
