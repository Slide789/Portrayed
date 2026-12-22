import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { EXAMPLE_SECRETS } from '../shared/secrets.js';
import { openApp, openExample } from './helpers.js';

async function download(page, format) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click(`[data-export=${format}]`)]);
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
}

test('picture and port list are exported without secrets', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'office');
  await page.click('#export-open');

  const csv = await download(page, 'csv');
  expect(csv.name).toBe('SW-Etage2-ports.csv');
  expect(csv.bytes.toString('utf8')).toContain('"Gi1/0/19"');

  const svg = await download(page, 'svg');
  expect(svg.name).toBe('SW-Etage2-front.svg');
  const markup = svg.bytes.toString('utf8');
  expect(markup).toContain('font/woff2;base64,');
  expect(markup).not.toMatch(/(?:href|src)="|url\(http/);

  for (const secret of EXAMPLE_SECRETS) {
    expect(csv.bytes.includes(secret), secret).toBe(false);
    expect(svg.bytes.includes(secret), secret).toBe(false);
  }

  const png = await download(page, 'png');
  expect(png.name).toBe('SW-Etage2-front.png');
  expect(png.bytes.subarray(1, 4).toString()).toBe('PNG');
  // An empty canvas of this size would only take a few kilobytes.
  expect(png.bytes.length).toBeGreaterThan(100_000);
  await expect(page.locator('#export-status')).toContainText('SW-Etage2-front.png');
});

test('chosen details are left out of the export', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'office');
  await page.click('#export-open');
  for (const label of ['Host name', 'IP and MAC addresses', 'Port descriptions', 'VLAN names']) await page.getByLabel(label).check();
  for (const format of ['csv', 'svg']) {
    const file = await download(page, format);
    expect(file.name.startsWith('switch-')).toBe(true);
    for (const word of ['SW-Etage2', 'Buchhaltung', 'Telefonie', '198.51.100.']) expect(file.bytes.includes(word), word).toBe(false);
  }
});

test('in German the list opens in columns in Excel', async ({ page }) => {
  await openApp(page, { lang: 'de' });
  await openExample(page, 'lab');
  await page.click('#export-open');
  const { bytes } = await download(page, 'csv');
  expect(bytes.toString('utf8').startsWith('\uFEFF"Switch";"Port";')).toBe(true);
});
