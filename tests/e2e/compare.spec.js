import { test, expect } from '@playwright/test';
import { EXAMPLE_SECRETS } from '../shared/secrets.js';
import { exampleText, openApp, openExample, port, socket } from './helpers.js';

async function compareExample(page, options) {
  await openApp(page, options);
  await openExample(page, 'office');
  await page.click('#compare-open');
  await page.click('#before-example');
  await expect(page.locator('#changes')).toBeVisible();
}

test('changes are listed in plain words and marked in the picture', async ({ page }) => {
  await compareExample(page);
  await expect(page.locator('#changes-summary')).toContainText('12 ports have changed, and 1 VLAN.');
  const both = page.locator('.change', { hasText: 'Gi1/0/19' });
  await expect(both).toContainText('Gi1/0/20');
  await expect(both).toContainText('VLAN: VLAN 10 (Buero) before, VLAN 20 (Verwaltung) now');
  await expect(page.locator('#changes')).toContainText('Allowed VLANs: 70 added');
  await expect(page.locator('[data-key=changed] b')).toHaveText('11');
  await expect(port(page, 'Gi1/0/19')).toHaveAttribute('aria-label', /Changed$/);
  await page.click('#changes-mark');
  await expect(page.locator('.port.is-hit')).toHaveCount(11);
});

test('the picture switches between both states', async ({ page }) => {
  await compareExample(page);
  await socket(page, 'Gi1/0/32').click();
  await expect(page.locator('#details')).toContainText('AP Flur 4');
  await page.click('#show-before');
  await expect(page.locator('#details')).toContainText('Raum 2.14');
  await expect(page.locator('#show-before')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#compare-end');
  await expect(page.locator('#changes')).toBeHidden();
  await expect(page.locator('[data-key=changed]:visible')).toHaveCount(0);
  // The port stays selected, now with its current settings.
  await expect(page.locator('#details')).toContainText('AP Flur 4');
});

test('a removed port opens the older state', async ({ page }) => {
  const text = (ports) => `hostname SW1\n${ports.map((n) => `interface GigabitEthernet1/0/${n}\n description Port ${n}\n!\n`).join('')}end\n`;
  await openApp(page);
  await page.fill('#source', text([1]));
  await page.click('#input-form [type=submit]');
  await page.click('#compare-open');
  await page.fill('#before', 'hello');
  await page.click('#compare-form [type=submit]');
  await expect(page.locator('#before-error')).toContainText('No ports found');
  await page.fill('#before', text([1, 2]));
  await page.click('#compare-form [type=submit]');
  await page.locator('.change button', { hasText: 'Gi1/0/2' }).click();
  await expect(page.locator('#show-before')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#details')).toContainText('Port 2');
});

test('no secret of the older state shows up, and it fits on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 860 });
  await compareExample(page, { lang: 'de' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(400);
  await page.click('#show-before');
  const content = await page.evaluate(() => document.documentElement.outerHTML + document.getElementById('before').value);
  for (const secret of EXAMPLE_SECRETS) expect(content.includes(secret), secret).toBe(false);
  expect(exampleText('office-before')).toContain('n0c-Wartung!77');
});
