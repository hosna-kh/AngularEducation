import { expect,test } from '@playwright/test';

test('README local workflow and desktop keyboard conversation',async({page,browser,request},info)=>{
  const external:string[] = [];
  page.on('request',r=>{if(new URL(r.url()).hostname!=='127.0.0.1') external.push(r.url());});
  expect(await (await request.get('http://127.0.0.1:3000/api/health')).json()).toEqual({status:'ok',provider:'mock'});
  await page.goto('/articles/animations');
  await expect(page.locator('notice-example')).toBeVisible();
  await expect(page.locator('article img').first()).toBeVisible();
  const search=page.getByRole('searchbox');
  await search.fill('signals');
  const link=page.locator('#articles a[href="/articles/signals"]');
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#derive-the-total')).toBeVisible();
  const composer=page.getByLabel('Programming question');
  for(const mode of ['light','dark']){
    await page.getByLabel(mode+' theme').click();
    const contrast=await page.locator('#panel .badge').evaluate(element=>{
      function luminance(css:string){
        const canvas=document.createElement('canvas');
        const ctx=canvas.getContext('2d')!;
        ctx.fillStyle=css;
        ctx.fillRect(0,0,1,1);
        const [r,g,b]=Array.from(ctx.getImageData(0,0,1,1).data,v=>v/255)
          .map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
        return r!*0.2126+g!*0.7152+b!*0.0722;
      }
      const style=getComputedStyle(element);
      const a=luminance(style.color), b=luminance(style.backgroundColor);
      return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
    });
    expect(contrast).toBeGreaterThanOrEqual(4.5);
    console.log(mode,'mock badge contrast',contrast.toFixed(2));
  }
  await composer.fill('Explain count در TypeScript');
  await composer.press('Enter');
  const answer=page.locator('#panel markdown-view');
  await expect(answer.locator('p').first()).toHaveCSS('direction','rtl');
  await expect(page.locator('#panel .progress')).toHaveText('Response complete');
  await expect(page.locator('#panel .progress')).toHaveAttribute('role','status');
  expect(await answer.evaluate(el=>el.closest('[aria-live], [role=status], [role=log]')===null)).toBe(true);
  await expect(answer.locator('pre').first()).toHaveCSS('direction','ltr');
  await page.getByLabel('dark theme').focus();
  await page.keyboard.press('Enter');
  await answer.locator('pre').first().scrollIntoViewIfNeeded();
  await page.screenshot({path:'.runtime/phase07/'+info.project.name+'.png'});
  await page.getByLabel('Dismiss AI panel').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Open AI panel')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(answer).toHaveCount(1);
  const copy=answer.getByRole('button',{name:'Copy code'}).first();
  await copy.focus();
  await page.keyboard.press('Enter');
  await expect(answer.getByRole('status').first()).toHaveText(/Copied|Select code/);
  await composer.fill('Second example');
  await composer.press('Enter');
  const stop=page.locator('#panel .action');
  await expect(stop).toHaveText('Stop');
  await stop.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#panel .progress')).toHaveText('Response stopped');
  expect(external).toEqual([]);
  await page.reload();
  await expect(page.locator('#panel .intro')).toBeVisible();
  const reset=page.getByRole('button',{name:'New chat'});
  await composer.fill('Unsaved draft');
  await reset.focus();
  await page.keyboard.press('Enter');
  await expect(composer).toHaveValue('');
  await expect(composer).toBeFocused();
  console.log(info.project.name,browser.version(),'local proxy, keyboard, mixed text, refresh and same-origin network passed');
});
