import { test, expect } from '@playwright/test';
import { chooseModel, exampleText, openApp, openExample, paste, port, socket } from './helpers.js';

test('pasting text draws the switch', async ({ page }) => {
  await openApp(page);
  await paste(page, exampleText('office'));
  await expect(page.locator('#switch-name')).toHaveText('SW-Etage2');
  await expect(page.locator('#rack [data-port]')).toHaveCount(52);
  await expect(page.locator('#input')).toBeHidden();
  await expect(page.locator('[data-key=connected] b')).toHaveText('32');
  await expect(page.locator('[data-key=err-disabled] b')).toHaveText('1');
});

test('a click on a port shows plain text and the original lines', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'office');
  await socket(page, 'Gi1/0/19').click();
  const details = page.locator('#details');
  await expect(details).toContainText('Raum 2.10 Buchhaltung');
  await expect(details).toContainText('VLAN 20 (Verwaltung)');
  await expect(details).toContainText('VLAN 40 (Telefonie)');
  await expect(details.locator('.code')).toContainText('switchport access vlan 20');
  await expect(port(page, 'Gi1/0/19')).toHaveAttribute('aria-pressed', 'true');
  await socket(page, 'Gi1/0/5').click();
  await expect(details).toContainText('That only means that nothing answers at the moment');
});

test('selecting a VLAN highlights its ports and the trunks that carry it', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'office');
  await page.click('[data-vlan="30"]');
  await expect(page.locator('.port.is-hit')).toHaveCount(4);
  await expect(page.locator('.port.is-via')).toHaveCount(2);
  await expect(page.locator('#filter-text')).toHaveText('VLAN 30 (Drucker): 4 access ports, carried by 3 trunks.');
  await page.click('[data-vlan="30"]');
  await expect(page.locator('.port.is-dim')).toHaveCount(0);
});

test('search finds descriptions', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'office');
  await page.fill('#search', 'kamera');
  // Three descriptions and the door station, whose VLAN is called Kameras.
  await expect(page.locator('.port.is-hit')).toHaveCount(4);
  await page.fill('#search', 'nothing like this');
  await expect(page.locator('#filter-text')).toHaveText('No port matches.');
  await page.click('#filter-clear');
  await expect(page.locator('.port.is-dim')).toHaveCount(0);
});

test('without the status output the link is unknown and the missing command is named', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'lab');
  await expect(page.locator('#notices')).toContainText('show interfaces status');
  await expect(page.locator('[data-key=unknown] b')).toHaveText('22');
  await expect(page.locator('[data-key=connected]')).toHaveCount(0);
});

test('lines that were not understood are listed', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'capture');
  await expect(page.locator('#unknown-title')).toHaveText('Lines not understood (2)');
  await expect(page.locator('#unknown-body')).toContainText('switchport mode acess');
});

test('a chosen model adds missing sockets, but never hides ports of the text', async ({ page }) => {
  await openApp(page);
  await paste(page, 'interface GigabitEthernet1/0/1\n switchport access vlan 10\n!\ninterface GigabitEthernet1/0/2\n!');
  await expect(page.locator('#rack .port')).toHaveCount(2);
  await chooseModel(page, 'C9200L-48T-4G');
  await expect(page.locator('#rack .port')).toHaveCount(52);
  await expect(page.locator('#rack [data-port]')).toHaveCount(2);
  await expect(page.locator('#notices')).toContainText('50 ports are not in the text');
  await page.click('#start-over');
  await openExample(page, 'office');
  await expect(page.locator('#model')).toHaveValue('From the text: C9300L-48T-4X');
  await chooseModel(page, 'C2960X-24TS-L');
  await expect(page.locator('#rack [data-port]')).toHaveCount(52);
  await expect(page.locator('#notices')).toContainText('The picture follows the text');
});

test('more text can be added later', async ({ page }) => {
  await openApp(page);
  await paste(page, 'hostname SW9\n!\ninterface GigabitEthernet1/0/1\n switchport access vlan 10\n switchport mode access\n!\nend\n');
  await page.click('#edit-text');
  await page.locator('#source').press('ControlOrMeta+End');
  await paste(page, 'Port      Name               Status       Vlan       Duplex  Speed Type\nGi1/0/1                      connected    10         a-full a-1000 10/100/1000BaseTX\n');
  await expect(page.locator('[data-key=connected] b')).toHaveText('1');
  await expect(page.locator('#switch-name')).toHaveText('SW9');
});

test('files can be opened', async ({ page }) => {
  await openApp(page);
  await page.setInputFiles('#file', { name: 'switch.log', mimeType: 'text/plain', buffer: Buffer.from(`\uFEFF${exampleText('lab')}`, 'utf16le') });
  await expect(page.locator('#switch-name')).toHaveText('Labor-SW1');
});

test('text without ports and empty text get a helpful message', async ({ page }) => {
  await openApp(page);
  await page.click('#input-form [type=submit]');
  await expect(page.locator('#input-error')).toHaveText('Paste the output of your switch first.');
  await page.fill('#source', 'hello');
  await page.click('#input-form [type=submit]');
  await expect(page.locator('#input-error')).toContainText('No ports found');
});

test('the picture can be used with the keyboard', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'office');
  await expect(page.locator('#rack [tabindex="0"]')).toHaveCount(1);
  await port(page, 'Gi1/0/1').focus();
  await page.keyboard.press('ArrowRight');
  await expect(port(page, 'Gi1/0/3')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(port(page, 'Gi1/0/4')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.details-port')).toContainText('Gi1/0/4');
  await page.keyboard.press('End');
  await expect(port(page, 'Te1/1/4')).toBeFocused();
});

test('works at 400 px width', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 800 });
  for (const lang of ['en', 'de']) {
    await openApp(page, { lang });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(400);
    await openExample(page, 'office');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(400);
    // Ports stay large enough to tap; the front scrolls sideways instead.
    const box = await socket(page, 'Gi1/0/2').boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(34);
    await socket(page, 'Te1/1/2').click();
    await expect(page.locator('.details-port')).toContainText('Te1/1/2');
    await page.evaluate(() => localStorage.clear());
  }
});

test('language and colour scheme are switched and remembered, pasted text is not', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'office');
  await page.click('#lang-toggle');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.locator('[data-key=connected]')).toContainText('Verbunden');
  await page.click('[data-theme-choice=dark]');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#input-title')).toHaveText('Ausgabe deines Switches einfügen');
  await expect(page.locator('#source')).toHaveValue('');
  expect(await page.evaluate(() => Object.keys(localStorage).sort())).toEqual(['portrayed.lang', 'portrayed.theme']);
});

test('the front follows the real model, and models without a source say so', async ({ page }) => {
  await openApp(page);
  await paste(page, 'interface GigabitEthernet1/0/1\n switchport access vlan 10\n');
  const left = async () => (await socket(page, 'Gi1/0/1').boundingBox()).x;
  await chooseModel(page, 'C9300-48P');
  const start = await left();
  await chooseModel(page, 'C9300-24P');
  expect(await left()).toBeGreaterThan(start + 200);
  await expect(page.locator('#notices')).not.toContainText('neutral');
  await chooseModel(page, 'C3850-24T');
  await expect(page.locator('#notices')).toContainText('neutral');
});

test('a small screen starts at the first port, not at a blank panel', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 860 });
  await openApp(page);
  await paste(page, 'interface GigabitEthernet1/0/1\n switchport access vlan 10\n');
  await chooseModel(page, 'C9300-24P');
  const box = await socket(page, 'Gi1/0/1').boundingBox();
  expect(box.x).toBeGreaterThan(0);
  expect(box.x + box.width).toBeLessThan(400);
});

test('the examples show their switches, without anything to select', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('[data-example=stack] svg')).toHaveCount(3);
  await expect(page.locator('.example [data-port], .example [tabindex], .example [role=button]')).toHaveCount(0);
});

test('each VLAN has a small map of its ports and trunks', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'office');
  const drucker = page.locator('[data-vlan="30"]');
  await expect(drucker.locator('.miniature .is-own')).toHaveCount(4);
  await expect(drucker.locator('.miniature .is-via')).toHaveCount(2);
  await expect(drucker.locator('.miniature rect')).toHaveCount(52);
});

test('the details start with the socket, its state and its VLANs', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('.enlarged')).toHaveCount(0);
  await openExample(page, 'office');
  await socket(page, 'Gi1/0/19').click();
  await expect(page.locator('.enlarged text').first()).toHaveText('19');
  await expect(page.locator('.badge')).toHaveText(['Connected', 'VLAN 20 Verwaltung', 'Voice 40 Telefonie']);
  await socket(page, 'Te1/1/1').click();
  await expect(page.locator('.badge')).toHaveText(['Connected', 'Trunk']);
  // The copy must not count as a second port of the picture.
  await expect(page.locator('[data-port="Te1/1/1"]')).toHaveCount(1);
});

test('the model list can be searched with the keyboard and the pointer', async ({ page }) => {
  await openApp(page);
  await paste(page, 'interface GigabitEthernet0/1\n switchport access vlan 10\n');
  const field = page.locator('#model');
  const list = page.locator('#model-list');
  await expect(field).toHaveValue('Not in the text');
  await field.click();
  await expect(list).toBeVisible();
  await page.keyboard.type('2960g');
  await expect(list.getByRole('option')).toHaveText(['C2960G-8TC', 'C2960G-24TC', 'C2960G-48TC']);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(field).toHaveValue('C2960G-24TC');
  await expect(list).toBeHidden();
  await expect(page.locator('#rack .port')).toHaveCount(24);
  await expect(page.locator('#notices')).not.toContainText('neutral');

  await field.fill('nexus');
  await expect(list).toContainText('No model matches');
  await field.press('Escape');
  await expect(field).toHaveValue('C2960G-24TC');

  await field.fill('9200CX-12T');
  await list.getByRole('option', { name: 'C9200CX-12T-2X2G' }).click();
  await expect(field).toHaveValue('C9200CX-12T-2X2G');
  await field.click();
  await list.getByRole('option', { name: 'Not in the text' }).click();
  await expect(page.locator('#rack .port')).toHaveCount(1);
});
