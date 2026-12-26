import { expect, test } from '@playwright/test';
import type { Health } from '../contracts/chat';

test('standalone bootstrap and same-origin health proxy', async ({ page, request }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  const expected: Health = { status: 'ok', provider: 'mock' };
  const direct = await request.get('http://127.0.0.1:3106/api/health');
  expect(await direct.json()).toEqual(expected);
  const proxied = await page.evaluate(async () => (await fetch('/api/health')).json());
  expect(proxied).toEqual(expected);
  expect(errors).toEqual([]);
});
