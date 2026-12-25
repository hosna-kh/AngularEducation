import { expect, test, type Page } from '@playwright/test';

async function capture(page: Page, name: string) {
  if (process.env['CAPTURE_ARTICLES']) {
    await page.screenshot({path:'docs/reports/screenshots/article-' + name + '.png'});
  }
}

test('library and metadata search', async ({page}) => {
  const bodies: string[] = [];
  page.on('request',req => { if(req.url().endsWith('.md')) bodies.push(req.url()); });
  await page.goto('/articles');
  const main = page.getByRole('main');
  const input = main.getByRole('searchbox');
  await input.fill('  REACTIVITY    basket   set ');
  await expect(main.getByRole('link')).toHaveCount(1);
  await capture(page,'search');
  await input.fill('xyznone');
  await expect(main.getByRole('status')).toContainText('No matching');
  await main.getByText('Clear search').click();
  await expect(main.getByRole('link').nth(2)).toBeVisible();
  expect(bodies).toEqual([]);
  await input.fill('keyframes');
  await input.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator('notice-example')).toBeVisible();
  expect(bodies).toHaveLength(2);
  expect(bodies.some(url=>url.includes('signals'))).toBe(false);
});

test('article headings, demo, history, refresh and component parity', async ({page}) => {
  await page.setViewportSize({width:1440,height:960});
  await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
  const bodies: string[] = [];
  page.on('request',req => {if(req.url().endsWith('.md')) bodies.push(req.url());});
  await page.goto('/articles/animations');
  const toc = page.locator('.contents');
  await expect(toc).toBeVisible();
  await expect(page.locator('.art img')).toHaveJSProperty('naturalWidth',1280);
  await capture(page,'desktop');
  await page.getByLabel('dark theme').click();
  await expect(page.locator('.shell')).toHaveAttribute('data-theme','dark');
  await capture(page,'dark');
  await page.getByLabel('light theme').click();
  await toc.evaluate(el => el.scrollIntoView({block:'center'}));
  await capture(page,'contents');
  await toc.getByText('Try the notification').press('Enter');
  await expect(page.locator('#try-the-notification')).toBeFocused();
  await capture(page,'hybrid');
  await page.getByText('Dismiss notice',{exact:true}).click();
  await expect(page.locator('.notice')).toHaveCount(0);
  await page.getByText('Show notice',{exact:true}).click();
  await expect(page.locator('.notice')).toHaveCSS('animation-name','none');
  await toc.getByText('Build the notice').click();
  await expect(page.locator('#build-the-notice')).toBeFocused();
  await expect(page.locator('pre .hljs-keyword').first()).toBeVisible();
  await capture(page,'code');
  await page.reload();
  await expect(page.locator('#build-the-notice')).toBeFocused();
  await expect.poll(() => page.locator('#build-the-notice').evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThan(71);
  await expect(page.locator('#build-the-notice')).toBeInViewport();
  const host = await page.locator('assistant-host').elementHandle();
  const count = bodies.length;
  await page.getByRole('link',{name:/Understanding Angular components/}).click();
  await expect(page.locator('reading-item')).toHaveCount(2);
  const ids = await page.locator('article :is(h2,h3)').evaluateAll(els=>els.map(el=>el.id));
  expect(await toc.locator('a').evaluateAll(els=>els.map(el=>(el as HTMLAnchorElement).hash.slice(1)))).toEqual(ids);
  await toc.getByText('Try the reading list').click();
  await page.getByText('Read Signals',{exact:true}).click();
  await expect(page.locator('.demo')).toContainText('Selected: Signals');
  await capture(page,'component');
  await page.goBack();
  await page.goBack();
  await expect(page.locator('#build-the-notice')).toBeInViewport();
  expect(bodies).toHaveLength(count);
  expect(await host!.evaluate(el=>el.isConnected)).toBe(true);
});

test('original nested source copy, duplicates and hostile editorial content',async ({page})=>{
  await page.route('**/signals.md', async route=>{
    const response = await route.fetch();
    const text = (await response.text()).replace(/\r?\n/g,'\r\n');
    await route.fulfill({response,body:text+'\r\n\r\n## Common mistakes\r\n\r\n<a onclick="bad()">bad</a>\n\n[bad](javascript:x) ![bad](https://invalid.test/a)'});
  });
  await page.goto('/articles/signals#common-mistakes-2');
  await expect(page.locator('#common-mistakes-2')).toBeFocused();
  await expect(page.locator('markdown-view :is(a,img,[onclick])')).toHaveCount(0);
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{
    writeText:async (text:string)=>{window.copied=text;}
  }}));
  await page.locator('li content-code button').click();
  expect(await page.evaluate(()=>window.copied)).toBe("const items = signal<string[]>([]);\r\nitems.update(previous => [\r\n  ...previous,\r\n  'Tea',\r\n]);");
  await page.locator('content-code button').first().click();
  expect(await page.evaluate(()=>window.copied)).toContain('signal(1);\r\nconsole.log');
});

test('missing article, retry and stale responses', async ({page})=>{
  await page.goto('/articles/not-found');
  await page.getByText('Browse articles').click();
  await page.route('**/signals.md', route=>route.fulfill({status:404}),{times:1});
  await page.locator('main').getByText('Understanding Angular signals').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByText('Try again').click();
  await expect(page.locator('#derive-the-total')).toBeVisible();
  let release!: () => void;
  const wait = new Promise<void>(resolve=>release=resolve);
  await page.route('**/motion/intro.md',async route=>{await wait; await route.continue();});
  await page.locator('#articles').getByText('Entry and exit',{exact:false}).click();
  await expect(page.getByText('Loading article…')).toBeVisible();
  await page.locator('#articles').getByText('Understanding Angular components').click();
  await expect(page.locator('reading-item')).toHaveCount(2);
  release();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('notice-example')).toHaveCount(0);
  await expect(page.locator('reading-item')).toHaveCount(2);
});

test('twenty cached article switches retain the original panel and code nodes survive theme changes', async ({page})=>{
  const markdown: string[] = [];
  page.on('request',req=>{ if (req.url().endsWith('.md')) markdown.push(req.url()); });
  await page.goto('/articles/animations');
  await expect(page.locator('notice-example')).toBeVisible();
  const owner = await page.locator('assistant-host').elementHandle();
  for (let i=0;i<20;i++) {
    const slug = i%2 ? 'animations' : 'signals';
    await page.locator('#articles a[href="/articles/'+slug+'"]').click();
    await expect(page.locator(i%2 ? '#build-the-notice' : '#derive-the-total')).toBeVisible();
    await page.getByLabel('Dismiss AI panel').click();
    await page.getByLabel('Open AI panel').click();
  }
  expect(await owner!.evaluate(el=>el === document.querySelector('assistant-host'))).toBe(true);
  expect(markdown).toHaveLength(3);
  const keyword = await page.locator('pre .hljs-keyword').first().elementHandle();
  await page.getByLabel('dark theme').click();
  await expect(page.locator('.shell')).toHaveAttribute('data-theme','dark');
  expect(await keyword!.evaluate(el=>el.isConnected)).toBe(true);
});

for (const width of [320,390,768,959,1024,1440]) {
  test('article reflow at '+width, async ({page})=>{
    await page.setViewportSize({width,height:800});
    await page.emulateMedia({colorScheme:'light'});
    await page.goto('/articles/animations');
    await expect(page.locator('notice-example')).toBeVisible();
    if(width===390) await capture(page,'mobile');
    await page.locator('.contents').getByText('Build the notice').click();
    await expect(page.locator('#build-the-notice')).toBeInViewport();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    if(width===320) expect(await page.locator('pre').last().evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);
  });
}
