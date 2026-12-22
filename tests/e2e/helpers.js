import { expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

export const exampleText = (name) => readFileSync(new URL(`../../app/examples/${name}.txt`, import.meta.url), 'utf8');

/** Opens the app in English and fails the test on any script error. */
export async function openApp(page, { lang = 'en' } = {}) {
  page.on('pageerror', (error) => { throw error; });
  await page.addInitScript((l) => { if (!localStorage.getItem('portrayed.lang')) localStorage.setItem('portrayed.lang', l); }, lang);
  await page.goto('./');
  await expect(page.locator('.example svg')).toHaveCount(6);
}

export async function openExample(page, name) {
  await page.click(`[data-example=${name}]`);
  await expect(page.locator('#result')).toBeVisible();
}

/** Types the name of a model and takes the first match. */
export async function chooseModel(page, id) {
  await page.fill('#model', id);
  await page.press('#model', 'Enter');
  await expect(page.locator('#model')).toHaveValue(id);
}

/** Pastes like a user would, through a real paste event. */
export async function paste(page, text) {
  await page.locator('#source').evaluate((field, value) => {
    const data = new DataTransfer();
    data.setData('text/plain', value);
    field.focus();
    const event = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true });
    // Firefox ignores the data given to the constructor.
    if (!event.clipboardData?.getData('text/plain')) Object.defineProperty(event, 'clipboardData', { value: data });
    field.dispatchEvent(event);
  }, text);
}

export const port = (page, id) => page.locator(`#rack [data-port="${id}"]`);
/** The socket itself. The light of a port can sit elsewhere on the front. */
export const socket = (page, id) => port(page, id).locator('.port-hit').first();
