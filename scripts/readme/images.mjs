// Makes the pictures of the README: the banner and the screenshots, in both
// languages. Run after a visible change: npm run readme
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { analyze } from '../../app/js/core/model.js';
import { layoutFronts } from '../../app/js/core/layout.js';
import { vlanColors } from '../../app/js/core/colors.js';
import { drawFront } from '../../app/js/core/draw.js';
import { svgFile } from '../../app/js/core/export-picture.js';

const root = new URL('../../', import.meta.url);
const path = (name) => fileURLToPath(new URL(name, root));
const PORT = 4187;

const server = spawn(process.execPath, [path('scripts/serve.mjs'), String(PORT)], { stdio: 'ignore' });
const browser = await chromium.launch();

/* ------------------------------------------------------------ banner -- */

const TEXT = {
  en: { head: 'Paste the text.<br>See the switch.', sub: 'VLANs, trunks, free ports and everything that stands out, drawn from the show output of a Cisco switch. Runs in your browser, nothing is uploaded.' },
  de: { head: 'Text einfügen.<br>Switch sehen.', sub: 'VLANs, Trunks, freie Ports und alles, was auffällt, gezeichnet aus der show-Ausgabe eines Cisco-Switches. Läuft im Browser, nichts wird hochgeladen.' },
};
const LINES = ['SW-Etage2#show running-config', 'interface GigabitEthernet1/0/19', ' description Raum 2.10 Buchhaltung', ' switchport access vlan 20', ' switchport voice vlan 40', ' spanning-tree portfast'];

async function banner(lang) {
  const sw = analyze(await readFile(path('app/examples/office.txt'), 'utf8'));
  const [front] = layoutFronts(sw);
  const svg = svgFile(drawFront(front, { colors: vlanColors(sw.vlans), label: sw.hostname })).replace(/^<\?xml.*\?>\n/, '');
  const font = async (file) => `url(data:font/woff2;base64,${(await readFile(path(`app/fonts/${file}`))).toString('base64')})`;
  const icon = await readFile(path('app/icons/icon.svg'), 'utf8');
  const page = await browser.newPage({ viewport: { width: 1280, height: 600 }, deviceScaleFactor: 1.5 });
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    @font-face{font-family:'Barlow Condensed';font-weight:700;src:${await font('barlow-condensed-latin-700.woff2')}}
    @font-face{font-family:Atkinson;font-weight:400;src:${await font('atkinson-hyperlegible-next-latin-400.woff2')}}
    @font-face{font-family:Atkinson;font-weight:700;src:${await font('atkinson-hyperlegible-next-latin-700.woff2')}}
    *{box-sizing:border-box;margin:0}
    body{width:1280px;height:600px;overflow:hidden;background:#E6E0EB;color:#1D1822;font:20px/1.45 Atkinson}
    .top{display:grid;grid-template-columns:1fr 470px;gap:56px;padding:44px 60px 0}
    .name{display:flex;align-items:center;gap:14px;font-size:30px;font-weight:700}
    .name svg{width:46px;height:46px}
    h1{margin:18px 0 14px;font:700 68px/1 'Barlow Condensed'}
    p{max-width:560px}
    pre{align-self:end;padding:20px 22px;border-radius:8px;background:#14191D;color:#A3AFBA;font:17px/1.65 'DejaVu Sans Mono',monospace}
    pre b{display:inline-block;padding:0 6px;border-radius:3px;background:#F6C445;color:#10161C;font-weight:400}
    .front{position:absolute;left:0;right:0;bottom:22px;padding:0 24px}
    .front svg{display:block;width:100%;height:auto}
  </style><div class="top"><div><div class="name">${icon}portrayed</div><h1>${TEXT[lang].head}</h1><p>${TEXT[lang].sub}</p></div>
  <pre>${LINES.join('\n').replace('vlan 20', '<b>vlan 20</b>')}</pre></div><div class="front">${svg}</div>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path(`docs/readme/banner-${lang}.png`) });
  await page.close();
}

/* ------------------------------------------------------- screenshots -- */

async function shot(lang, name, { width = 1280, height = 900, theme = 'light', example = 'office', steps = async () => {}, until }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1.5, colorScheme: theme, serviceWorkers: 'block' });
  await context.addInitScript((l) => localStorage.setItem('portrayed.lang', l), lang);
  const page = await context.newPage();
  await page.goto(`http://localhost:${PORT}/`);
  await page.click(`[data-example=${example}]`);
  await steps(page);
  // The message about removed secrets would cover the picture.
  await page.evaluate(() => { document.getElementById('toast').remove(); document.activeElement.blur(); scrollTo(0, 0); });
  let bottom = height;
  if (until) {
    const box = await page.locator(until).boundingBox();
    bottom = Math.ceil(box.y + box.height + (until.startsWith('.change') ? 0 : 20));
  }
  await page.screenshot({ path: path(`docs/screenshots/${name}-${lang}.png`), fullPage: true, clip: { x: 0, y: 0, width, height: bottom } });
  await context.close();
}

const click = (id) => (page) => page.locator(`#rack [data-port="${id}"] .port-hit`).first().click();
const jobs = ['en', 'de'].flatMap((lang) => [
  () => banner(lang),
  () => shot(lang, 'overview-light', { steps: click('Gi1/0/19'), until: '#details' }),
  () => shot(lang, 'overview-dark', { theme: 'dark', steps: click('Gi1/0/19'), until: '#details' }),
  () => shot(lang, 'hints', { steps: (page) => page.click('#hint-portfastNoGuard summary'), until: '#hint-portfastNoGuard' }),
  () => shot(lang, 'stack', { example: 'stack', steps: (page) => page.click('[data-vlan="60"]'), until: '#rack' }),
  () => shot(lang, 'compare', { steps: async (page) => { await page.click('#compare-open'); await page.click('#before-example'); await page.waitForSelector('#changes li'); }, until: '.change:nth-child(5)' }),
  () => shot(lang, 'mobile', { width: 400, height: 860, theme: 'dark', steps: async (page) => { await click('Gi1/0/1')(page); } }),
]);
// Wait until the server answers.
for (let i = 0; i < 50; i++) if (await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)) break; else await new Promise((r) => { setTimeout(r, 100); });
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await jobs.shift()(); }));
await browser.close();
server.kill();
