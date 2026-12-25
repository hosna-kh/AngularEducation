import { test, expect, type Page } from '@playwright/test';
import { fixture, hostile, prose } from './content-fixtures';

declare global {
  interface Window {
    metrics: { highlights: number; renders: number };
    update: (value: string, partial?: boolean) => void;
    dark: () => void;
    editorial: () => void;
    copied?: string;
    compromised?: number;
  }
}

async function start(page: Page) {
  const requests = await fixture(page);
  await page.waitForFunction(() => !!window.update);
  return requests;
}

async function show(page: Page, source: string, partial = false) {
  await page.evaluate(([value, streaming]) => window.update(value, streaming), [source, partial] as const);
}

async function capture(page: Page, name: string) {
  if (process.env['CAPTURE_CONTENT']) {
    await page.screenshot({path: 'docs/reports/screenshots/content-' + name + '.png', fullPage:true});
  }
}

test('prose, direction, tables, code, images and themes', async ({page}) => {
  const requests = await start(page);
  await show(page, prose);
  await expect(page.locator('h2#example')).toHaveText('Working with signals');
  await expect(page.locator('ol ul li')).toHaveText('Nested item');
  await expect(page.locator('strong')).toHaveText('signal');
  await expect(page.locator('em')).toHaveText('one value');
  await expect(page.locator('blockquote')).toContainText('Read a value');
  await expect(page.locator('a')).toHaveAttribute('href','https://angular.dev/');
  await expect(page.locator('th')).toHaveCount(2);
  await expect(page.locator('p').first()).toHaveCSS('direction','ltr');
  await expect(page.locator('p').filter({hasText:'سلام'})).toHaveCSS('direction','rtl');
  await expect(page.locator('bdi code')).toHaveCSS('direction','ltr');
  await expect(page.locator('bdi').filter({hasText:'Hello!'})).toHaveCSS('direction','ltr');
  await expect(page.locator('pre')).toHaveCSS('direction','ltr');
  await expect(page.locator('.hljs-keyword')).toHaveText('const');
  await expect(page.locator('markdown-view + aside')).toHaveCount(1);
  expect(requests).toEqual([]);
  await capture(page,'light');
  await page.evaluate(() => window.dark());
  await expect(page.locator('.shell')).toHaveAttribute('data-theme','dark');
  await capture(page,'dark');
  await page.evaluate(() => window.editorial());
  await expect(page.locator('img')).toHaveAttribute('src','/articles/sample.png');
  await expect.poll(() => requests).toEqual(['http://127.0.0.1:4300/articles/sample.png']);
});

test('clipboard exactness, denial, mixed text, mobile overflow', async ({page}) => {
  await start(page);
  const source = '  const value = "<span>سلام</span>";  \n\tconsole.log(value);';
  await show(page, '## نمونه کد\n\nاین مقدار `value` است. Hello!\n\n~~~typescript\n' + source + '\n~~~\n\nEnglish and فارسی.');
  await expect(page.locator('.hljs-keyword')).toBeVisible();
  await capture(page,'mixed');
  await page.evaluate(() => Object.defineProperty(navigator,'clipboard',{ configurable:true,
    value:{writeText: async (text:string) => { window.copied = text; }} }));
  const copy = page.getByRole('button',{name:'Copy code'});
  await copy.click();
  await expect(page.getByRole('status')).toHaveText('Copied');
  expect(await page.evaluate(() => window.copied)).toBe(source);
  await page.evaluate(() => Object.defineProperty(navigator,'clipboard',{value:undefined}));
  await copy.click();
  await expect(page.getByRole('status')).toContainText('manually');
  await page.setViewportSize({width:320,height:680});
  await show(page,prose + '\n\n| Wide | Text |\n|---|---|\n|'+ 'W'.repeat(90) +'| ok |\n\n~~~unknown\n'+'X'.repeat(500)+'\n~~~');
  await expect(page.locator('pre')).toHaveCount(2);
  await expect(page.locator('pre').last().locator('span')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  for (const selector of ['pre','.scroll']) {
    expect(await page.locator(selector).last().evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
  }
  await capture(page,'mobile');
});

test('reject active markup and remote loads in partial and terminal DOM', async ({page}) => {
  const requests = await start(page);
  const violations = await page.evaluate(async sample => {
    const bad: string[] = [];
    const inspect = () => {
      const match = document.querySelector('markdown-view :is(img,iframe,script,svg,object,embed,style,a,[onerror],[onload])');
      if (match) bad.push(match.outerHTML);
    };
    const observer = new MutationObserver(inspect);
    observer.observe(document.body,{subtree:true,attributes:true,childList:true});
    for (let i=1;i<sample.length;i+=23) {
      window.update(sample.slice(0,i),true);
      await new Promise(resolve => setTimeout(resolve,130));
    }
    window.update(sample);
    await new Promise(resolve => setTimeout(resolve,160));
    observer.disconnect();
    return { bad, ran: !!window.compromised };
  },hostile);
  expect(violations).toEqual({bad:[],ran:false});
  expect(requests).toEqual([]);
});

test('fragmented formatting, final reconciliation and cancellation', async ({page}) => {
  await start(page);
  let text = '## Signals\n\nSome **bold';
  await show(page,text,true);
  await expect(page.locator('h2')).toHaveText('Signals');
  await expect(page.locator('p')).toContainText('bold');
  text += '** text.\n\n- first\n- second\n\n| a | b |\n|---|---|\n|1|2|\n\n~~~ts\nconst x = 1;';
  await show(page,text,true);
  await expect(page.locator('strong')).toHaveText('bold');
  await expect(page.locator('li')).toHaveCount(2);
  await expect(page.locator('td')).toHaveCount(2);
  await expect(page.locator('pre')).toHaveText('const x = 1;');
  await expect(page.locator('pre span')).toHaveCount(0);
  await capture(page,'progressive');
  text += '\n~~~\n\nMore';
  await show(page,text,true);
  await expect(page.locator('.hljs-keyword')).toBeVisible();
  const stable = await page.locator('pre').elementHandle();
  await show(page,text+' text',true);
  await expect(page.locator('p').last()).toHaveText('More text');
  await show(page,text+' text');
  await expect.poll(() => page.evaluate(() => window.metrics.highlights)).toBe(1);
  expect(await stable!.evaluate(el => el.isConnected)).toBe(true);
  const final = await page.locator('markdown-view').innerText();
  await show(page,'reset');
  await expect(page.locator('p')).toHaveText('reset');
  await show(page,text+' text');
  await expect.poll(() => page.locator('markdown-view').innerText()).toBe(final);
  await page.evaluate(() => {
    window.update('~~~js\nx',true);
    setTimeout(() => window.update('~~~js\nx + pending'),30);
  });
  await expect(page.locator('pre')).toHaveText('x + pending');
  await expect(page.locator('pre span')).toHaveCount(0);
});

test('selected grammars load', async ({ page }) => {
  await start(page);
  const samples = { ts:'const x = 1;', js:'let x = true;', html:'<div>', css:'a {color:red}', scss:'$a: red;',
    json:'{"a":1}', bash:'echo "hi"', 'c#':'public class A {}', py:'def hello(): pass', sql:'SELECT 1' };
  await show(page,Object.entries(samples).map(([name,value])=>'~~~'+name+'\n'+value+'\n~~~').join('\n\n'));
  await expect(page.locator('pre:has(span)')).toHaveCount(10);
  await capture(page,'code');
});
