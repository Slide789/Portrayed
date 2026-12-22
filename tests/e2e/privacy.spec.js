import { test, expect } from '@playwright/test';
import { BASE_URL } from '../../playwright.config.js';
import { EXAMPLE_SECRETS } from '../shared/secrets.js';
import { exampleText, openApp, paste } from './helpers.js';

const escaped = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

for (const name of ['office', 'lab', 'capture', 'stack']) {
  test(`no secret of the ${name} example ever shows up on the page`, async ({ page }) => {
    await openApp(page);
    await paste(page, exampleText(name));
    await expect(page.locator('#result')).toBeVisible();
    await page.click('#edit-text');
    // Selects every port once and collects what the page contains each time.
    const seen = await page.evaluate(() => {
      const read = () => `${document.documentElement.outerHTML}\n${document.body.innerText}\n${document.getElementById('source').value}`;
      for (const fold of document.querySelectorAll('.folds details')) fold.open = true;
      return [read(), ...[...document.querySelectorAll('.folds button')].map((button) => {
        button.click();
        return read();
      })];
    });
    expect(seen.length).toBeGreaterThan(20);
    const content = seen.join('\n');
    for (const secret of EXAMPLE_SECRETS) {
      expect(content.includes(secret) || content.includes(escaped(secret)), secret).toBe(false);
    }
  });
}

test('typed secrets are removed when the switch is drawn', async ({ page }) => {
  await openApp(page);
  await page.fill('#source', 'enable password hunter2\ninterface Gi1/0/1');
  await page.click('#input-form [type=submit]');
  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#source')).toHaveValue('enable password <redacted>\ninterface Gi1/0/1');
});

test('pasted text is never treated as markup', async ({ page }) => {
  await openApp(page);
  const attack = '<img src=x onerror=window.hacked=1>';
  await paste(page, `hostname ${attack.replaceAll(' ', '/')}\nvlan 10\n name ${attack}\ninterface Gi1/0/1\n description ${attack}\n switchport access vlan 10\n ${attack}\n`);
  await page.click('[data-port] .port-hit');
  await expect(page.locator('.details-name')).toHaveText(attack);
  await expect(page.locator('main img')).toHaveCount(0);
  expect(await page.evaluate(() => window.hacked)).toBeUndefined();
});

test('no request leaves the origin, and the security policy causes no errors', async ({ page }) => {
  const foreign = [];
  const errors = [];
  page.on('request', (r) => { if (!r.url().startsWith(BASE_URL) && !/^(blob|data):/.test(r.url())) foreign.push(r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await openApp(page);
  for (const name of ['office', 'lab', 'capture', 'stack']) {
    await page.click(`[data-example=${name}]`);
    await expect(page.locator('#result')).toBeVisible();
    await page.locator('[data-port] .port-hit').first().click();
    await page.click('#start-over');
  }
  expect(foreign).toEqual([]);
  expect(errors).toEqual([]);
});
