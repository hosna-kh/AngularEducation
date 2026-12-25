import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Page } from '@playwright/test';

export const prose = [
  '## Working with signals', '', 'A **signal** holds *one value*. See [Angular](https://angular.dev).', '',
  'سلام، مقدار `count()` را بخوانید. Hello!', '',
  '> Read a value before updating it.', '', '1. Read', '   - Nested item', '2. Update', '',
  '| Name | Type |', '| --- | --- |', '| count | number |', '',
  '```ts', 'const count = signal(0);', '```', '',
  '![Sample](/articles/sample.png)',
].join('\n');

export const hostile = [
  '<script>window.compromised=1</script>', '<img src="https://invalid.test/x" onerror="window.compromised=1">',
  '<svg onload="window.compromised=1"></svg>', '<iframe src="https://invalid.test/frame"></iframe>',
  '[bad](javascript:alert%281%29) [encoded](java&#x73;cript:alert) [escaped](%6aavascript%3Aalert)',
  '[data](data:text/html,test) [relative](//invalid.test/a)', '![tracker](https://invalid.test/pixel)',
  '<img src=x onerror="window.compromised=1"', '[partial](javascript:',
].join('\n\n');

export async function fixture(page: Page, build = 'content') {
  const requests: string[] = [];
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    const file = url.pathname.slice(1) || 'index.html';
    if (url.origin === 'http://127.0.0.1:4300' && /^(index\.html|[\w-]+\.(js|css))$/.test(file)) {
      const body = await readFile(join('web/dist', build, 'browser', file));
      return route.fulfill({ body, contentType: file.endsWith('js') ? 'text/javascript' :
        file.endsWith('css') ? 'text/css' : 'text/html; charset=utf-8' });
    }
    requests.push(url.href);
    return route.abort();
  });
  await page.goto('http://127.0.0.1:4300/');
  return requests;
}
