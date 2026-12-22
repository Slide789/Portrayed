// The export dialog. Files are made in the browser and handed over as a
// download, nothing leaves the page.
import { getLanguage, t } from '../i18n.js';
import { anonymizeAll } from '../core/anonymize.js';
import { fileName, portsCsv } from '../core/export-csv.js';
import { drawPicture, fontsFor, svgFile } from '../core/export-picture.js';
import { layoutFronts } from '../core/layout.js';
import { vlanColors } from '../core/colors.js';
import { mergeVlans } from '../core/vlans.js';
import { frontLabel, modeText, portSummary } from './words.js';
import { $ } from './dom.js';

const OPTIONS = { hostname: 'hide-hostname', addresses: 'hide-addresses', descriptions: 'hide-descriptions', vlanNames: 'hide-vlan-names' };
const PNG_SCALE = 2;
// The ranges from app.css, so that both files of a font work together.
const RANGES = {
  latin: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
  'latin-ext': 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1E00-1E9F, U+1EF2-1EFF, U+20A0-20AB, U+20AD-20C0',
};

function dataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Fonts go into the file: other computers do not have them. */
async function fontCss(tree) {
  const faces = await Promise.all(fontsFor(tree).map(async ({ family, weight, set, file }) => {
    const response = await fetch(`./fonts/${file}`);
    if (!response.ok) throw new Error(file);
    const url = await dataUrl(new Blob([await response.arrayBuffer()], { type: 'font/woff2' }));
    return `@font-face{font-family:'${family}';font-weight:${weight};src:url(${url}) format('woff2');unicode-range:${RANGES[set]}}`;
  }));
  return faces.join('');
}

async function pictureFile(switches, { models, changed }, hidden) {
  const units = switches.map((sw, i) => ({ sw, changed: changed[i], fronts: layoutFronts(sw, { model: models[i] || null }) }));
  const tree = drawPicture(units, vlanColors(mergeVlans(switches)), {
    title: switches.map((sw) => sw.hostname ?? t('result.unnamed')).join(', '),
    subtitle: switches.every((sw) => sw.has.status) ? '' : t('export.linkUnknown'),
    state: (key) => t(`state.${key}`),
    vlans: t('vlans.title'),
    noName: hidden.vlanNames ? '' : t('vlans.noName'),
    label: frontLabel,
    describe: portSummary,
  });
  return { svg: svgFile(tree, await fontCss(tree)), width: tree.attrs.width, height: tree.attrs.height };
}

async function toPng({ svg, width, height }) {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width * PNG_SCALE, height * PNG_SCALE];
  const context = canvas.getContext('2d');
  // Safari decodes embedded fonts late: the first drawing starts that work,
  // the second one has them.
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  await new Promise((resolve) => { setTimeout(resolve, 150); });
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => { canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('png'))), 'image/png'); });
}

function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  [link.href, link.download] = [url, name];
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

const nameFor = (switches) => (switches.length > 1 ? 'switches' : switches[0].hostname);

const MAKERS = {
  png: async (...args) => [await toPng(await pictureFile(...args)), fileName(nameFor(args[0]), 'front.png')],
  svg: async (...args) => [new Blob([(await pictureFile(...args)).svg], { type: 'image/svg+xml' }), fileName(nameFor(args[0]), 'front.svg')],
  csv: async (switches) => {
    const words = {
      column: (key) => t(`csv.${key}`), state: (key) => t(`state.${key}`), mode: modeText,
      yes: t('csv.yes'), no: t('csv.no'), unknown: t('short.unknown'), name: t('result.unnamed'),
    };
    // Excel splits columns at the list separator of the system: ";" in German.
    const text = portsCsv(switches, words, { separator: getLanguage() === 'de' ? ';' : ',' });
    return [new Blob([text], { type: 'text/csv;charset=utf-8' }), fileName(nameFor(switches), 'ports.csv')];
  },
};

/** current() returns { switches, models, changed } at the moment of the click. */
export function setupExport(current) {
  const say = (text, isError = false) => {
    $('export-status').textContent = text;
    $('export-status').classList.toggle('error', isError);
  };
  $('export-open').addEventListener('click', () => {
    say('');
    $('export').showModal();
  });
  $('export-close').addEventListener('click', () => $('export').close());
  for (const button of document.querySelectorAll('[data-export]')) {
    button.addEventListener('click', async () => {
      const { switches, ...rest } = current();
      const chosen = Object.fromEntries(Object.entries(OPTIONS).map(([key, id]) => [key, $(id).checked]));
      try {
        const [blob, name] = await MAKERS[button.dataset.export](anonymizeAll(switches, chosen), rest, chosen);
        save(blob, name);
        say(t('export.saved', { name }));
      } catch {
        say(t('export.failed'), true);
      }
    });
  }
}
