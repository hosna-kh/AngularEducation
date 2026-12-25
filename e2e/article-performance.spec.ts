import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

declare global {
  interface Window { vitals(): {lcp:number; cls:number} }
}

test('five optimized article loads and 500-entry searches', async ({browser})=>{
  test.setTimeout(90000);
  const runs: Record<'lcp'|'cls'|'markdown'|'code'|'navigation'|'search', number>[] = [];
  for (let i=0; i<5; i++) {
    const page = await browser.newPage({viewport:{width:1440,height:960}});
    const fetched: string[] = [];
    await page.route('**/*',async route=>{
      const url = new URL(route.request().url());
      const file = url.pathname.slice(1) || 'index.html';
      if (url.hostname !== '127.0.0.1' || !/^(?:index\.html|[\w-]+\.(?:css|js)|articles\/(?:[\w-]+\/)*[\w-]+\.(?:md|png))$/.test(file)) {
        return route.abort();
      }
      const root = url.port === '4302' ? 'search' : 'web';
      const body = await readFile(join('web/dist',root,'browser',file));
      fetched.push(file);
      await route.fulfill({body,contentType:file.endsWith('.html')?'text/html; charset=utf-8':
        file.endsWith('.png')?'image/png':file.endsWith('.css')?'text/css':
        file.endsWith('.md')?'text/markdown; charset=utf-8':'text/javascript'});
    });
    await page.addInitScript(()=>{
      let lcp = 0, cls = 0;
      new PerformanceObserver(list=>{
        for (const entry of list.getEntries()) lcp = entry.startTime;
      }).observe({type:'largest-contentful-paint',buffered:true});
      new PerformanceObserver(list=>{
        for (const entry of list.getEntries()) {
          if ('hadRecentInput' in entry && !entry.hadRecentInput && 'value' in entry) cls += Number(entry.value);
        }
      }).observe({type:'layout-shift',buffered:true});
      Object.assign(window,{vitals:()=>({lcp,cls})});
    });
    await page.goto('http://127.0.0.1:4301/');
    const ready = await page.evaluate(async ()=>{
      while (!document.querySelector('markdown-view h2')) await new Promise(requestAnimationFrame);
      const markdown = performance.now();
      while (!document.querySelector('pre .hljs-keyword')) await new Promise(requestAnimationFrame);
      return {markdown,code:performance.now()};
    });
    await page.waitForLoadState('networkidle');
    expect(fetched.filter(f=>f.endsWith('.md')).sort()).toEqual(['articles/motion/intro.md','articles/motion/practice.md']);
    const vitals = await page.evaluate(()=>window.vitals());
    const navigation = await page.evaluate(async ()=>{
      const start = performance.now();
      document.querySelector<HTMLAnchorElement>('#articles a[href="/articles/signals"]')!.click();
      while (!document.querySelector('#derive-the-total')) await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      return performance.now()-start;
    });
    await page.goto('http://127.0.0.1:4302/');
    await page.waitForSelector('article-search nav a');
    const search = await page.evaluate(async ()=>{
      const field = document.querySelector('input')!;
      const start = performance.now();
      field.value='example 499';
      field.dispatchEvent(new Event('input'));
      while (document.querySelectorAll('nav a').length!==1) await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      return performance.now()-start;
    });
    await expect(page.locator('nav a')).toContainText('Reading example 499');
    runs.push({...vitals,...ready,navigation,search});
    await page.close();
  }
  console.log('Article runs', JSON.stringify(runs));
  const median = (key:keyof typeof runs[number])=>runs.map(run=>run[key]).sort((a,b)=>a-b)[2]!;
  expect(median('lcp')).toBeGreaterThan(0);
  expect(median('lcp')).toBeLessThanOrEqual(2500);
  expect(median('cls')).toBeLessThanOrEqual(0.1);
  expect(median('search')).toBeLessThanOrEqual(100);
});
