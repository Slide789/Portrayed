import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';

test('works offline after the first visit', async ({ page }) => {
  // A separate server that the test can switch off to simulate being offline.
  const server = spawn(process.execPath, ['scripts/serve.mjs', '4174'], { stdio: 'ignore' });
  try {
    await expect.poll(() => fetch('http://localhost:4174/').then((r) => r.ok, () => false)).toBe(true);
    await page.goto('http://localhost:4174/?sw');
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 30_000 }).toBe(true);
  } finally {
    server.kill();
    await new Promise((resolve) => { if (server.exitCode !== null || server.signalCode) resolve(); else server.on('exit', resolve); });
  }
  await page.reload();
  await page.click('[data-example=office]');
  await expect(page.locator('#switch-name')).toHaveText('SW-Etage2');
});

test('the manifest is valid', async ({ page }) => {
  await page.goto('./');
  const manifest = await (await page.request.get('manifest.webmanifest')).json();
  expect(manifest.name).toBe('portrayed');
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).ok()).toBe(true);
});

test('the language follows the browser', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'de-DE' });
  const page = await context.newPage();
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await context.close();
});
