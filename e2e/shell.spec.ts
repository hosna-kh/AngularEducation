import { test, expect, type Page } from '@playwright/test';

async function capture(page: Page, name: string) {
  if (process.env['CAPTURE_SHELL']) {
    await page.screenshot({ path: 'docs/reports/screenshots/' + name + '.png' });
  }
}

async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test('desktop layout, persistent host, history and fallback', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const main = page.getByRole('main');
  const panel = page.locator('#panel');
  const nav = page.getByRole('navigation', {name:'Articles',exact:true});
  await expect(nav).toBeVisible();
  await expect(panel).toBeVisible();
  await fits(page);
  const initial = (await main.boundingBox())!;
  expect((await nav.boundingBox())!.x).toBeLessThan(initial.x);
  expect((await panel.boundingBox())!.x).toBeGreaterThan(initial.x);
  await capture(page, 'desktop');
  const original = await page.locator('assistant-host').elementHandle();
  await page.getByLabel('Dismiss AI panel').click();
  await expect(panel).toBeHidden();
  expect((await main.boundingBox())!.width).toBeGreaterThan(initial.width);
  await expect(page.getByLabel('Open AI panel')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(panel).toBeVisible();
  await nav.getByText('Understanding Angular signals').click();
  await expect(page.locator('h1')).toContainText('signals');
  await page.getByText('Skip to content').focus();
  await page.keyboard.press('Enter');
  await expect(main).toBeFocused();
  await expect(page).toHaveURL(/articles\/signals$/);
  await page.goBack();
  await expect(page.locator('h1')).toContainText('animations');
  await page.goForward();
  await expect(page.locator('h1')).toContainText('signals');
  expect(await original!.evaluate(el => el === document.querySelector('assistant-host'))).toBe(true);
  await page.goto('/missing');
  await expect(page.locator('h1')).toHaveText('Page not found');
  await expect(panel).toBeVisible();
  await page.getByText('Return to articles').click();
  await expect(page).toHaveURL(/articles\/animations$/);
});

test('system preference, manual themes and storage', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const shell = page.locator('.shell');
  const background = () => shell.evaluate(el => getComputedStyle(el).backgroundColor);
  const dark = await background();
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(background).not.toBe(dark);
  const light = await background();
  await page.getByLabel('dark theme').click();
  await page.reload();
  await expect(shell).toHaveAttribute('data-theme', 'dark');
  expect(await background()).toBe(dark);
  await capture(page, 'dark');
  await page.getByLabel('light theme').click();
  await expect.poll(background).toBe(light);
  await page.getByLabel('system theme').click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(background).toBe(dark);
  expect(await page.evaluate(() => [Object.keys(localStorage), sessionStorage.length])).toEqual([['theme'], 0]);
});

for (const width of [320, 390, 959]) {
  test('mobile keyboard, reading position and reflow at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 650 });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    const open = page.getByLabel('Open AI panel');
    await expect(open).toBeVisible();
    await fits(page);
    if (width === 390) await capture(page, 'mobile');
    await expect(page.locator("markdown-view").first()).toBeVisible();
    const y = await page.evaluate(() => { scrollTo(0, 130); return scrollY; });
    if (width === 320) expect(y).toBeGreaterThan(0);
    await open.focus();
    await page.keyboard.press('Enter');
    const close = page.getByLabel('Dismiss AI panel');
    await expect(close).toBeFocused();
    await fits(page);
    if (width === 390) await capture(page, 'mobile-panel');
    await expect(page.getByRole('button',{name:'Send',exact:true})).toBeEnabled();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('button',{name:'Send',exact:true})).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(close).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(open).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(y);
    const menu = page.getByLabel('Open articles');
    await menu.click();
    await expect(page.getByLabel('Close articles')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('link',{name:/Understanding Angular components/})).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await menu.click();
    await page.getByText('Understanding Angular signals').click();
    await expect(page.locator('h1')).toContainText('signals');
    await expect(page.locator('#articles')).toBeHidden();
    await fits(page);
  });
}
