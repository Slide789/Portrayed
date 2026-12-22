// The picture as one self-contained drawing: heading, fronts, meaning of the
// sockets and VLAN legend. Built from the same trees as the page.
import { drawFront, drawKeyIcon, h } from './draw.js';
import { VLAN_TEXT } from './colors.js';
import { mergeVlans } from './vlans.js';

const FONT = "'Atkinson Hyperlegible Next', 'Segoe UI', sans-serif";
const LABEL = "'Barlow Condensed', 'Arial Narrow', sans-serif";
const INK = '#1A2127';
const MARGIN = 28;
const LEGEND_CELL = 230;
const STATES = ['connected', 'notconnect', 'disabled', 'err-disabled', 'unknown', 'other'];

const text = (x, y, content, attrs = {}) => h('text', { x, y, 'font-family': FONT, 'font-size': 15, fill: INK, ...attrs }, content);
const shorten = (s, max) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

/**
 * units: [{ sw, fronts, changed }], one entry per switch. changed: port IDs.
 * words: { title, subtitle, state(key), vlans, noName, label(sw, front), describe(port, sw) }.
 */
export function drawPicture(units, colors, words) {
  const groups = units.map(({ sw, fronts, changed = new Set() }, u) => fronts.map((front, i) => drawFront(front, {
    colors, changed, id: `front${u}-${i}`, title: words.label(sw, front), label: words.label(sw, front), describe: (port) => words.describe(port, sw),
  })));
  const drawings = groups.flat();
  const vlans = mergeVlans(units.map((u) => u.sw));
  const width = Math.max(720, ...drawings.map((d) => d.attrs.width)) + MARGIN * 2;
  const columns = Math.floor((width - MARGIN * 2) / LEGEND_CELL);
  const at = (i) => MARGIN + (i % columns) * LEGEND_CELL;
  const parts = [text(MARGIN, 50, shorten(words.title, 60), { 'font-size': 26, 'font-weight': 700 })];
  let y = 64;
  if (words.subtitle) {
    parts.push(text(MARGIN, 74, shorten(words.subtitle, 100), { fill: '#55616C' }));
    y = 90;
  }

  for (const group of groups) {
    // Members of a stack sit close together, separate switches do not.
    for (const drawing of group) {
      parts.push({ ...drawing, attrs: { ...drawing.attrs, x: MARGIN, y } });
      y += drawing.attrs.height + 4;
    }
    y += 14;
  }

  const slots = units.flatMap((u) => u.fronts).flatMap((f) => [...f.down, ...f.up]);
  const ports = slots.map((s) => s.port).filter(Boolean);
  const key = [...STATES.map((state) => [state, state, ports.filter((p) => p.state === state).length]),
    ['trunk', 'trunk', ports.filter((p) => p.mode === 'trunk').length],
    ['changed', 'changed', units.reduce((sum, u) => sum + u.sw.ports.filter((p) => p.kind === 'front' && u.changed?.has(p.id)).length, 0)],
    // A socket the model has but the text does not mention.
    ['unknown', 'absent', slots.length - ports.length]].filter(([, , n]) => n);
  y += 6;
  key.forEach(([icon, state, n], i) => {
    const top = y + Math.floor(i / columns) * 40;
    const drawing = drawKeyIcon(icon);
    // Two entries can share an icon, their gradients must not share a name.
    parts.push({ ...drawing, attrs: { ...drawing.attrs, x: at(i), y: top } }, text(at(i) + 38, top + 20, `${words.state(state)}: ${n}`));
  });
  y += Math.ceil(key.length / columns) * 40 + 14;

  if (vlans.length) {
    parts.push(text(MARGIN, y + 14, words.vlans, { 'font-size': 18, 'font-weight': 700 }));
    y += 28;
    vlans.forEach((vlan, i) => {
      const top = y + Math.floor(i / columns) * 32;
      parts.push(
        h('rect', { x: at(i), y: top, width: 44, height: 24, rx: 3, fill: colors.get(vlan.id), stroke: '#7D8A96', 'stroke-width': 0.75 }),
        text(at(i) + 22, top + 18, String(vlan.id), { 'font-family': LABEL, 'font-size': 17, 'font-weight': 700, 'text-anchor': 'middle', fill: VLAN_TEXT }),
        text(at(i) + 52, top + 17, shorten(vlan.name ?? words.noName, 21), vlan.name ? {} : { fill: '#55616C' }));
    });
    y += Math.ceil(vlans.length / columns) * 32;
  }
  const height = Math.round(y + MARGIN - 8);
  return h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: `0 0 ${width} ${height}`, width, height, role: 'img', 'aria-label': words.title },
    h('rect', { width, height, fill: '#EFF2F4' }), parts);
}

/* ------------------------------------------------------------- as a file */

// Only useful on the page: a file has no buttons.
const PAGE_ONLY = new Set(['class', 'tabindex', 'aria-pressed', 'focusable', 'data-port']);
const escape = (s) => String(s)
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function toXml(node, isRoot) {
  if (typeof node === 'string') return escape(node);
  const attrs = Object.entries(node.attrs)
    .filter(([key, value]) => value !== null && value !== undefined && !PAGE_ONLY.has(key) && !(key === 'xmlns' && !isRoot))
    .map(([key, value]) => ` ${key}="${escape(key === 'role' && value === 'button' ? 'img' : value)}"`).join('');
  const inner = node.children.map((c) => toXml(c, false)).join('');
  return inner ? `<${node.tag}${attrs}>${inner}</${node.tag}>` : `<${node.tag}${attrs}/>`;
}

/** The tree as an SVG file. css is trusted text for the embedded fonts. */
export function svgFile(tree, css = '') {
  const styled = css ? { ...tree, children: [h('style', {}, css), ...tree.children] } : tree;
  return `<?xml version="1.0" encoding="UTF-8"?>\n${toXml(styled, true)}\n`;
}

/** The font faces a picture needs, with a letter outside Latin-1 or not. */
export function fontsFor(tree) {
  const all = [];
  const collect = (node) => (typeof node === 'string' ? all.push(node) : node.children.forEach(collect));
  collect(tree);
  const extended = /[\u0100-\u02BA\u1E00-\u1EFF]/.test(all.join(''));
  return [
    { family: 'Atkinson Hyperlegible Next', weight: 400, file: 'atkinson-hyperlegible-next' },
    { family: 'Atkinson Hyperlegible Next', weight: 700, file: 'atkinson-hyperlegible-next' },
    { family: 'Barlow Condensed', weight: 700, file: 'barlow-condensed' },
  ].flatMap((font) => (extended ? ['latin', 'latin-ext'] : ['latin']).map((set) => ({ family: font.family, weight: font.weight, set, file: `${font.file}-${set}-${font.weight}.woff2` })));
}
