import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('five cold optimized clients send and stop through the real proxy',async({browser})=>{
  test.setTimeout(90000);
  const runs:{first:number;stop:number}[] = [];
  for(let i=0;i<5;i++){
    const page = await browser.newPage({viewport:{width:1440,height:960}});
    // Serve only the built application files. API requests go straight to Angular's proxy.
    await page.route(/^http:\/\/127\.0\.0\.1:4200\/(?!api\/)/,async route=>{
      const path = new URL(route.request().url()).pathname.slice(1) || 'index.html';
      if(!/^(?:index\.html|[\w-]+\.(?:css|js)|articles\/(?:[\w-]+\/)*[\w-]+\.(?:md|png))$/.test(path)) {
        return route.abort();
      }
      const body = await readFile('web/dist/web/browser/'+path);
      await route.fulfill({body,contentType:path.endsWith('.html')?'text/html; charset=utf-8':
        path.endsWith('.png')?'image/png':path.endsWith('.css')?'text/css':
        path.endsWith('.md')?'text/markdown; charset=utf-8':'text/javascript'});
    });
    await page.goto('http://127.0.0.1:4200/');
    await expect(page.locator('#panel .action')).toBeEnabled();
    await page.locator('#panel textarea').fill('Example');
    runs.push(await page.evaluate(async()=>{
      const frame = () => new Promise(requestAnimationFrame);
      const button = document.querySelector<HTMLButtonElement>('#panel .action')!;
      const start = performance.now();
      button.click();
      while(!document.querySelector('#panel markdown-view p')?.textContent) await frame();
      await frame();
      const first = performance.now()-start;
      const stop = performance.now();
      button.click();
      while(!button.textContent?.includes('Send') || button.disabled) await frame();
      return {first,stop:performance.now()-stop};
    }));
    await expect(page.locator('#panel .progress')).toHaveText('Response stopped');
    await page.close();
  }
  console.log('Edge',browser.version(),'optimized chat ms',JSON.stringify(runs));
  expect(runs.map(r=>r.first).sort((a,b)=>a-b)[2]).toBeLessThanOrEqual(500);
  expect(runs.map(r=>r.stop).sort((a,b)=>a-b)[2]).toBeLessThanOrEqual(150);
});
