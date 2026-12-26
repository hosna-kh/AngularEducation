import { test, expect, type Page, type Request } from '@playwright/test';

const input = (p:Page) => p.locator('#panel textarea');
const action = (p:Page) => p.locator('#panel .action');
const progress = (p:Page) => p.locator('#panel .progress');
const answers = (p:Page) => p.locator('#panel markdown-view');
async function open(p:Page) {
  await p.goto('/');
  if (p.viewportSize()!.width < 960) await p.getByLabel('Open AI panel').click();
  await expect(action(p)).toBeEnabled();
}
async function ask(p:Page, text:string) {
  await input(p).fill(text);
  await input(p).press('Enter');
}
async function shot(page:Page,name:string) {
  if(process.env['CAPTURE_CHAT']) await page.screenshot({path:'docs/reports/screenshots/chat-'+name+'.png'});
}
function requests(p:Page) {
  const calls:Request[] = [];
  p.on('request',req=>{ if(req.url().endsWith('/api/ai/chat')) calls.push(req); });
  return calls;
}

test('live proxy conversation, routing, themes, Markdown, copy, context and privacy',async({page,context})=>{
  await context.grantPermissions(['clipboard-read','clipboard-write']);
  await page.setViewportSize({width:1440,height:960});
  const calls = requests(page);
  await open(page);
  await expect(page.locator('#panel .badge')).toHaveText('Mock mode');
  await shot(page,'empty');
  await input(page).press('Enter');
  await expect(page.locator('#panel [role=alert]')).toBeVisible();
  await input(page).fill('const x = 1;');
  await input(page).dispatchEvent('keydown',{key:'Enter',isComposing:true});
  await input(page).press('Shift+Enter');
  await page.keyboard.insertText('Error: example');
  const question = await input(page).inputValue();
  expect(question).toContain('\n');
  expect(calls).toHaveLength(0);
  const first = await page.evaluate(async()=>{
    const start = performance.now();
    document.querySelector<HTMLButtonElement>('#panel .action')!.click();
    while(!document.querySelector('#panel markdown-view p')?.textContent) await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    return performance.now()-start;
  });
  console.log('Proxy send to visible paragraph ms',first);
  expect(first).toBeLessThanOrEqual(500);
  await expect(action(page)).toHaveText('Stop');
  await page.getByLabel('Dismiss AI panel').click();
  await page.locator('#articles a[href="/articles/signals"]').first().click();
  await page.getByLabel('dark theme').click();
  await page.getByLabel('Open AI panel').click();
  await expect(action(page)).toHaveText('Stop');
  await expect(progress(page)).toHaveText('Response complete');
  await shot(page,'dark');
  await page.getByLabel('light theme').click();
  await shot(page,'completed');
  const firstCode = answers(page).locator('content-code').first();
  await expect(firstCode.locator('.hljs-keyword').first()).toBeVisible();
  await firstCode.scrollIntoViewIfNeeded();
  await shot(page,'code');
  await firstCode.getByText('Copy code').click();
  expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe('const next = (count: number) => count + 1;');
  const follow = 'چطور count را تغییر دهم؟';
  await ask(page,follow);
  await expect(answers(page)).toHaveCount(2);
  await expect(progress(page)).toHaveText('Response complete');
  await answers(page).last().evaluate(el=>el.scrollIntoView({block:'start'}));
  await expect(answers(page).last().locator('p').first()).toHaveCSS('direction','rtl');
  await expect(answers(page).last().locator('pre').first()).toHaveCSS('direction','ltr');
  await expect(answers(page).last().locator('li').first()).toHaveCSS('direction','rtl');
  await page.evaluate(()=>window.scrollTo(0,0));
  await shot(page,'persian');
  await page.locator('.question').last().evaluate(el=>el.scrollIntoView({block:'center'}));
  await page.evaluate(()=>window.scrollTo(0,0));
  await shot(page,'follow-up');
  expect(calls).toHaveLength(2);
  const user = {role:'user',content:question};
  expect(calls[0]!.postDataJSON()).toEqual({messages:[user]});
  expect(calls[1]!.postDataJSON()).toEqual({messages:[user,{role:'assistant',content:expect.stringContaining('Simulated')},
    {role:'user',content:follow}]});
  for(const call of calls) {
    expect(await call.headerValue('referer')).toBeNull();
    expect(call.headers()['accept']).toBe('text/event-stream');
    expect(call.headers()['content-type']).toBe('application/json');
  }
  expect(await page.evaluate(async()=>[Object.keys(localStorage),sessionStorage.length,document.cookie,
    (await indexedDB.databases()).length])).toEqual([['theme'],0,'',0]);
  await page.reload();
  await expect(page.locator('.intro')).toBeVisible();
  await expect(input(page)).toHaveValue('');
});

test('Stop releases the single proxy slot, excludes interrupted pair and reset clears pending work',async({page})=>{
  const calls = requests(page);
  await open(page);
  await page.getByText('Show me a TypeScript counter').click();
  await expect(input(page)).toHaveValue('Show me a TypeScript counter');
  await ask(page,'first');
  await expect(answers(page).locator('p').first()).toBeVisible();
  const latency = await page.evaluate(async()=>{
    const button = document.querySelector<HTMLButtonElement>('#panel .action')!;
    const start = performance.now();
    button.click();
    while(!button.textContent?.includes('Send') || button.disabled) await new Promise(requestAnimationFrame);
    return performance.now()-start;
  });
  console.log('Stop to enabled Send ms',latency);
  expect(latency).toBeLessThanOrEqual(150);
  await expect(page.locator('#panel')).toContainText('Stopped');
  await expect(answers(page)).toContainText('Simulated');
  await shot(page,'interrupted');
  const probe = performance.now();
  await ask(page,'second');
  await expect(answers(page)).toHaveCount(2);
  console.log('After Stop, new send through single slot to rendered answer ms',performance.now()-probe);
  expect(calls[1]!.postDataJSON()).toEqual({messages:[{role:'user',content:'second'}]});
  await page.getByText('New chat').click();
  await expect(page.locator('.intro')).toBeVisible();
  await page.waitForTimeout(300);
  await expect(answers(page)).toHaveCount(0);
  await expect(input(page)).toBeFocused();
});

test('proxy A4a progressive formatting and hostile fragments stay inert through Stop',async({page})=>{
  let unsafe = false;
  page.on('request',r=>{if(r.url().includes('invalid.test') || r.url().endsWith('/x')) unsafe = true;});
  page.on('dialog',async dialog=>{unsafe=true;await dialog.dismiss();});
  await page.route('https://invalid.test/**',r=>r.abort());
  await open(page);
  await ask(page,'fixture:format');
  const view = answers(page);
  await expect(view.locator('h2')).toHaveText('Sample');
  await expect(view.locator('p').first()).toContainText('Growing paragraph');
  await expect(view.locator('li')).toHaveCount(2);
  await expect(view.locator('td')).toHaveCount(2);
  await expect(view.locator('.hljs-keyword')).toHaveText('const');
  const stable = await view.locator('.hljs-keyword').elementHandle();
  await expect(view.locator('pre').last()).toContainText('unfinished');
  await expect(view.locator('img,script,a')).toHaveCount(0);
  await expect(action(page)).toHaveText('Stop');
  await action(page).click();
  await expect(progress(page)).toHaveText('Response stopped');
  await expect(view.locator('pre').last()).toContainText('unfinished');
  expect(await stable!.evaluate(el=>el.isConnected)).toBe(true);
  await expect(view.locator('img,script,a')).toHaveCount(0);
  expect(unsafe).toBe(false);
});

test('offline setup, invalid config, retry, editable limits and safe HTTP errors',async({page})=>{
  await page.route('**/api/ai/config',route=>route.abort(),{times:1});
  await page.goto('/');
  const retry = page.getByText('Retry setup');
  await expect(retry).toBeVisible();
  await expect(action(page)).toBeDisabled();
  await page.route('**/api/ai/config',route=>route.fulfill({json:{mode:'mock'}}),{times:1});
  await retry.click();
  await expect(page.locator('#panel')).toContainText('invalid');
  await retry.click();
  await expect(action(page)).toBeEnabled();
  const source = 'x'.repeat(16001);
  await ask(page,source);
  await expect(input(page)).toHaveValue(source);
  await expect(page.locator('#panel')).toContainText('Shorten');
  await page.route('**/api/ai/chat',r=>r.fulfill({status:429,json:{code:'rate_limit',message:'private stack'}}));
  await ask(page,'example');
  await expect(page.locator('#panel')).toContainText('Too many requests');
  await expect(page.locator('#panel')).not.toContainText('private stack');
  await expect(input(page)).toHaveValue('example');
  await shot(page,'error');
});

test('real partial provider failure keeps content and stays out of follow-ups',async({page})=>{
  const calls = requests(page);
  await open(page);
  await ask(page,'fixture:partial');
  await expect(progress(page)).toHaveText('Response failed');
  await expect(answers(page)).toContainText('Simulated');
  await ask(page,'fresh');
  await expect(progress(page)).toHaveText('Response complete');
  expect(calls[1]!.postDataJSON().messages).toHaveLength(1);
});

test('responsive conversation, reading position and focus at all approved widths',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await open(page);
  await ask(page,'sample');
  await expect(progress(page)).toHaveText('Response complete');
  for(const width of [1440,1024,959,768,390,320]) {
    await page.setViewportSize({width,height:800});
    if(width<960) await page.getByLabel('Open AI panel').click();
    await expect(input(page)).toBeInViewport();
    await expect(answers(page)).toHaveCount(1);
    expect(await page.evaluate(()=>[document.documentElement,document.querySelector('#panel')!,
      document.querySelector('#panel .viewport')!].every(e=>e.scrollWidth<=e.clientWidth+1))).toBe(true);
    if(width===390) await shot(page,'mobile');
    if(width<960) {
      await page.keyboard.press('Escape');
      await expect(page.getByLabel('Open AI panel')).toBeFocused();
    }
  }
  await page.getByLabel('Open AI panel').click();
  await ask(page,'more');
  await expect(action(page)).toHaveText('Stop');
  const region = page.locator('#panel .viewport');
  await region.evaluate(el=>el.scrollTop=0);
  await expect(page.locator('.jump')).toBeVisible();
  await expect(progress(page)).toHaveText('Response complete');
  expect(await region.evaluate(el=>el.scrollTop)).toBe(0);
  await page.locator('.jump').click();
  await expect(page.locator('.jump')).toBeHidden();
});

test('integrated 30 second proxy stream and paint latency',async({page})=>{
  test.setTimeout(60000);
  await open(page);
  await ask(page,'fixture:timing');
  const result = await page.evaluate(async()=>{
    const samples:number[] = [];
    let last = '';
    let paints = 0;
    const start = performance.now();
    while(samples.length<1500) {
      const current = document.querySelector('#panel markdown-view p')?.textContent || '';
      await new Promise(requestAnimationFrame);
      if(last===current) continue;
      last=current;
      paints++;
      const now = Date.now();
      const stamps = current.trim().split(' ');
      while(samples.length < stamps.length) {
        samples.push((now-Number(stamps[samples.length])+10000)%10000);
      }
    }
    return {duration:performance.now()-start,paints,p95:samples.sort((a,b)=>a-b)[1424]};
  });
  console.log('Integrated proxy timing',JSON.stringify(result));
  expect(result.p95).toBeLessThanOrEqual(200);
  expect(result.paints).toBeLessThanOrEqual(301);
  await expect(progress(page)).toHaveText('Response complete');
});

test('visible history evicts complete views, reset releases transcript',async({page})=>{
  await page.route('**/api/ai/chat',r=>r.fulfill({contentType:'text/event-stream',
    body:'event: delta\ndata: {"seq":1,"text":"answer"}\n\nevent: done\ndata: {"seq":2}\n\n'}));
  await open(page);
  for(let i=0;i<34;i++) {
    await ask(page,'turn '+i);
    await expect(page.locator('.question').last()).toHaveText('turn '+i);
    await expect(progress(page)).toHaveText('Response complete');
  }
  await expect(answers(page)).toHaveCount(30);
  await expect(page.locator('.question').first()).toHaveText('turn 4');
  await expect(page.locator('#panel')).toContainText('history limits (4)');
  const old = await answers(page).first().elementHandle();
  await page.getByText('New chat').click();
  await expect(answers(page)).toHaveCount(0);
  expect(await old!.evaluate(el=>el.isConnected)).toBe(false);
  console.log('Browser retention: 34 turns submitted, 30 rendered, 4 evicted, 0 after reset');
});

test('tighter context keeps earlier turns visible through route cycles and page exit clears state',async({page})=>{
  const calls = requests(page);
  await page.route('**/api/ai/config',async route=>{
    const response = await route.fetch();
    await route.fulfill({response,json:{...await response.json(),maxPairs:1}});
  });
  await open(page);
  for(const q of ['first','second','third']) {
    await ask(page,q);
    await expect(page.locator('.question').last()).toHaveText(q);
    await expect(progress(page)).toHaveText('Response complete');
  }
  expect(calls[2]!.postDataJSON().messages.map((m:{content:string})=>m.content))
    .toEqual(['second',expect.stringContaining('Simulated'),'third']);
  await expect(answers(page)).toHaveCount(3);
  const cdp = await page.context().newCDPSession(page);
  const sample = async()=>{
    await cdp.send('HeapProfiler.collectGarbage');
    const listeners = await cdp.send('Runtime.evaluate',{
      expression:'["pagehide","pageshow"].map(k=>getEventListeners(window)[k]?.length || 0)',
      includeCommandLineAPI:true,returnByValue:true,
    });
    const {usedSize} = await cdp.send('Runtime.getHeapUsage');
    return {listeners:listeners.result.value,usedSize};
  };
  const initial = await sample();
  expect(initial.listeners[0]).toBeGreaterThan(0);
  for(let i=0;i<20;i++) {
    await page.getByLabel('Dismiss AI panel').click();
    const slug = i%2 ? 'animations' : 'signals';
    await page.locator('#articles a[href="/articles/'+slug+'"]').click();
    await expect(page.locator(i%2 ? '#build-the-notice' : '#derive-the-total')).toBeVisible();
    await page.getByLabel('Open AI panel').click();
  }
  const cycled = await sample();
  expect(cycled.listeners).toEqual(initial.listeners);
  await expect(answers(page)).toHaveCount(3);
  await input(page).fill('pending');
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
  await expect(answers(page)).toHaveCount(0);
  await expect(input(page)).toHaveValue('');
  const cleared = await sample();
  console.log('Page lifecycle listeners and browser heap bytes',JSON.stringify({initial,cycled,cleared}));
  await cdp.detach();
});

test('desktop attachments from picker and drop survive into a mock follow-up',async({page})=>{
  await page.setViewportSize({width:1440,height:960});
  await open(page);
  await expect(page.locator('#panel .badge')).toHaveText('Mock mode');
  const calls=requests(page);
  const picker=page.waitForEvent('filechooser');
  await page.getByRole('button',{name:'Attach files'}).click();
  await (await picker).setFiles(['a.ts','b.html'].map(name=>({name,mimeType:'text/plain',buffer:Buffer.from(name)})));
  await page.getByRole('button',{name:'Remove b.html'}).click();
  await page.locator('#panel .composer').evaluate(el=>{
    const dataTransfer=new DataTransfer();
    dataTransfer.items.add(new File(['.x{}'],'a.css'));
    el.dispatchEvent(new DragEvent('drop',{dataTransfer,bubbles:true,cancelable:true}));
  });
  await expect(page.getByRole('button',{name:'Remove a.css'})).toBeVisible();
  await ask(page,'Review these files');
  await expect(progress(page)).toHaveText('Response complete',{timeout:15000});
  await expect(page.locator('.question .filename')).toHaveText(['a.ts','a.css']);
  const files=[{name:'a.ts',content:'a.ts'},{name:'a.css',content:'.x{}'}];
  expect(calls[0]?.postDataJSON().messages[0].attachments).toEqual(files);
  await ask(page,'Explain the change');
  await expect.poll(()=>calls.length).toBe(2);
  expect(calls[1]?.postDataJSON().messages[0].attachments).toEqual(files);
});
