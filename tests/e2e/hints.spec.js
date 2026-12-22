import { test, expect } from '@playwright/test';
import { openApp, openExample, port, socket } from './helpers.js';

test('hints come in three levels with reason, line and command', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'office');
  await expect(page.locator('.hint-level')).toHaveText([/^Important/, /^Worth checking/, /^Info/]);
  const hint = page.locator('#hint-vlanMissing-70');
  await hint.locator('summary').click();
  await expect(hint).toContainText('switchport access vlan 70');
  await expect(hint.locator('.hint-commands')).toContainText('vlan 70');
  await hint.getByRole('button', { name: 'Gi1/0/47' }).click();
  await expect(port(page, 'Gi1/0/47')).toHaveAttribute('aria-pressed', 'true');
});

test('a hint highlights its ports, and a port leads to its hints', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'office');
  const hint = page.locator('#hint-portfastNoGuard');
  await hint.locator('summary').click();
  await hint.getByRole('button', { name: 'Highlight in the picture' }).click();
  await expect(page.locator('.port.is-hit')).toHaveCount(4);
  await socket(page, 'Gi1/0/22').click();
  await page.locator('.port-hints button').first().click();
  await expect(page.locator('#hint-errDisabled')).toHaveAttribute('open', '');
});

test('missing outputs are named, and an open hint survives a language change', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'lab');
  await expect(page.locator('#hints-intro')).toContainText('show interfaces status');
  await page.locator('#hint-snmpDefault summary').click();
  await page.click('#lang-toggle');
  await expect(page.locator('#hint-snmpDefault')).toHaveAttribute('open', '');
  await expect(page.locator('#hint-snmpDefault')).toContainText('Monitoring');
});
