import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { chooseModel, openApp, openExample } from './helpers.js';

const inUnit = (page, unit, id) => page.locator(`[data-unit="${unit}"] [data-port="${id}"]`);

test('a stack and another switch are drawn in one view', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'stack');
  await expect(page.locator('.unit')).toHaveCount(2);
  await expect(page.locator('[data-unit="0"] .shelf')).toHaveCount(2);
  await expect(page.locator('#switch-name')).toHaveText('SW-Keller');

  // The same port name exists on both switches.
  await inUnit(page, 1, 'Gi1/0/1').locator('.port-hit').first().click();
  await expect(page.locator('#switch-name')).toHaveText('SW-Halle');
  await expect(page.locator('#details')).toContainText('Halle Station 1');
  await expect(inUnit(page, 1, 'Gi1/0/1')).toHaveAttribute('aria-pressed', 'true');
  await expect(inUnit(page, 0, 'Gi1/0/1')).toHaveAttribute('aria-pressed', 'false');

  await page.getByRole('button', { name: 'SW-Keller', exact: true }).click();
  await expect(page.locator('#hint-errDisabled')).toContainText('Gi2/0/6');
});

test('a VLAN and the search highlight ports on every switch', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'stack');
  await page.click('[data-vlan="60"]');
  await expect(page.locator('#filter-text')).toHaveText('VLAN 60 (Lager): 23 access ports, carried by 5 trunks.');
  await expect(page.locator('[data-unit="1"] .port.is-hit')).toHaveCount(9);
  await page.fill('#search', 'SW-');
  await expect(page.locator('.port.is-hit')).toHaveCount(2);
});

test('the arrow keys lead from one front to the next', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'stack');
  await inUnit(page, 0, 'Gi1/0/48').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-port^="Gi2/"]:focus')).toHaveCount(1);
});

test('a chosen model only counts for its switch, the export holds all', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'stack');
  await page.locator('.unit-name').nth(1).click();
  await chooseModel(page, 'C9300-48P');
  await expect(page.locator('[data-unit="1"] .port.is-absent')).toHaveCount(20);
  await page.locator('.unit-name').nth(0).click();
  await expect(page.locator('#model')).toHaveValue(/^From the text: /);
  await page.click('#export-open');
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('[data-export=csv]')]);
  expect(file.suggestedFilename()).toBe('switches-ports.csv');
  const csv = await readFile(await file.path(), 'utf8');
  expect(csv).toContain('"SW-Keller","Gi1/0/1"');
  expect(csv).toContain('"SW-Halle","Gi1/0/1"');
});
