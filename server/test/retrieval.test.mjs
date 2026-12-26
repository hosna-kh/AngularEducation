import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { parseTemplate } from '@angular/compiler';
import { retrieve } from '../dist/server/src/ai/retrieval.js';
import { prepare } from '../dist/server/src/ai/chat.js';
import { validate } from '../dist/server/src/http/validation.js';
import { readConfig } from '../dist/server/src/config.js';
import { instructions } from '../dist/server/src/ai/prompt.js';

test('rank matched sections and cap results in English and Persian',()=>{
  assert.deepEqual(retrieve('What is 2+2?'),[]);
  assert.match(retrieve('لغو درخواست')[0],/^## switchMap/);
  const hits=retrieve('computed signal switchMap finalize catchError');
  assert.equal(hits.length,3);
  assert.match(hits[0],/^## Angular Signals/);
});

test('budget references with validated files, complete history and reserved output',()=>{
  const config=readConfig({});
  const files=[{name:'a.ts',content:'signal(1)'},{name:'a.html',content:'<p>{{ count() }}</p>'}];
  const messages=validate({messages:[{role:'user',content:'old'},{role:'assistant',content:'answer'},
    {role:'user',content:'Review',attachments:files}]},config);
  const cost=(system,context)=>Buffer.byteLength(system)+context.reduce((n,m)=>n+Buffer.byteLength(m.content)+8,0);
  const run=(input,ragEnabled=true)=>prepare(messages,{...config,inputTokens:input,ragEnabled},
    {inputCost:cost},new AbortController().signal);
  const base=cost(instructions,messages);
  const full=run(4096);
  assert.match(full.request.instructions,/Local reference data/);
  assert.match(full.request.instructions,/## Angular Signals/);
  assert.deepEqual(full.request.messages,messages);
  assert.ok(full.reservation-base-config.outputTokens<=768);
  assert.equal(full.reservation,cost(full.request.instructions,messages)+config.outputTokens);
  assert.equal(run(4096,false).request.instructions,instructions);
  assert.equal(run(base).request.instructions,instructions);
  const tight=run(cost(instructions,messages.slice(-1)));
  assert.equal(tight.omittedPairs,1);
  assert.deepEqual(tight.request.messages,messages.slice(-1));
  assert.throws(()=>run(cost(instructions,messages.slice(-1))-1),{code:'context_limit'});
});

test('reference TypeScript examples compile against installed Angular and RxJS and template parses',()=>{
  const md=readFileSync(new URL('../src/ai/angular-reference.md',import.meta.url),'utf8');
  const blocks=[...md.matchAll(/~~~ts\r?\n([\s\S]*?)~~~/g)].map(m=>m[1]);
  assert.equal(blocks.length,8);
  const path=fileURLToPath(new URL('./reference-examples.mts',import.meta.url));
  const source=[
    "import {Component,computed,signal,input,DestroyRef,WritableSignal} from '@angular/core';",
    "import {HttpClient} from '@angular/common/http';",
    "import {takeUntilDestroyed} from '@angular/core/rxjs-interop';",
    "import {Observable,of,catchError,EMPTY,defer,switchMap,concatMap,finalize} from 'rxjs';",
    ...blocks].join('\n');
  const options={noEmit:true,strict:true,skipLibCheck:true,experimentalDecorators:true,
    module:ts.ModuleKind.NodeNext,target:ts.ScriptTarget.ES2022};
  const host=ts.createCompilerHost(options);
  const read=host.readFile;
  host.readFile=file=>file.replaceAll('\\','/')===path.replaceAll('\\','/')?source:read(file);
  const diagnostics=ts.getPreEmitDiagnostics(ts.createProgram([path],options,host));
  assert.deepEqual(diagnostics.map(d=>ts.flattenDiagnosticMessageText(d.messageText,'\n')),[]);
  const templates=[...md.matchAll(/~~~html\r?\n([\s\S]*?)~~~/g)];
  assert.equal(templates.length,2);
  for (const [,html] of templates) assert.equal(parseTemplate(html,'example.html').errors,null);
});
