// Draws a switch front as a tree of plain objects. The interface turns the
// tree into SVG elements; nothing here touches the page, and all text goes
// through text nodes, never through markup.
//
// The front is a generic one. Every state differs in shape, not only colour:
// a plugged cable, an open socket, a cover with a cross, a warning sign or a
// question mark.
import { VLAN_TEXT } from './colors.js';

const FONT = "'Barlow Condensed', 'Arial Narrow', sans-serif";

const CELL = 40; // width of one RJ45 position
const JACK_W = 34;
const JACK_H = 30;
const CAGE_CELL = 52; // width of one SFP position
const CAGE_W = 46;
const BLOCK_GAP = 14; // after every 12 ports
const EAR = 28;
const PAD = 18;
const TOP = 34; // strip with the host name

const ROWS = [
  { led: TOP + 11, chip: TOP + 18, jack: TOP + 34 },
  { jack: TOP + 68, chip: TOP + 100, led: TOP + 125 },
];
export const FRONT_HEIGHT = TOP + 138;

const LED = { connected: '#4BE07A', 'err-disabled': '#FFA22E', notconnect: '#14191E', disabled: '#14191E', unknown: 'none', other: '#14191E' };

export function h(tag, attrs = {}, ...children) {
  return { tag, attrs, children: children.flat().filter((c) => c !== null && c !== undefined && c !== false) };
}

const text = (x, y, content, attrs = {}) => h('text', { x, y, 'font-family': FONT, 'font-weight': 700, 'text-anchor': 'middle', ...attrs }, String(content));

/** What the label strip of a port says: { text, kind }. */
export function chipLabel(port) {
  if (!port) return { text: '?', kind: 'unknown' };
  if (port.mode === 'trunk') return { text: 'Trunk', kind: 'trunk' };
  if (port.mode === 'routed') return { text: 'L3', kind: 'routed' };
  if (port.vlan) return { text: String(port.vlan.id), kind: 'vlan' };
  return { text: '?', kind: 'unknown' };
}

function drawChip(port, x, y, width, colors) {
  const label = chipLabel(port);
  const box = { x, y, width, height: 14, rx: 2 };
  const middle = [x + width / 2, y + 11];
  if (label.kind === 'vlan') {
    return [h('rect', { ...box, fill: colors.get(port.vlan.id) ?? '#D3DAE0' }), text(...middle, label.text, { 'font-size': 12, fill: VLAN_TEXT })];
  }
  if (label.kind === 'unknown') {
    return [h('rect', { ...box, x: x + 0.5, y: y + 0.5, width: width - 1, height: 13, fill: 'none', stroke: '#8D99A5', 'stroke-dasharray': '3 2' }), text(...middle, '?', { 'font-size': 12, fill: '#C6CFD7' })];
  }
  return [h('rect', { ...box, x: x + 0.75, y: y + 0.75, width: width - 1.5, height: 12.5, fill: '#0E1317', stroke: '#F4F7F9', 'stroke-width': 1.5 }), text(...middle, label.text, { 'font-size': 11, fill: '#FFFFFF' })];
}

const cableColor = (port, colors) => (port?.vlan && port.mode !== 'trunk' && port.mode !== 'routed' ? colors.get(port.vlan.id) : '#F4F7F9');

/** Marks on top of a socket for everything that is not simply open or plugged. */
function drawMark(state, cx, cy) {
  if (state === 'disabled') {
    return [h('rect', { x: cx - 12, y: cy - 9, width: 24, height: 18, rx: 2, fill: '#49535C', stroke: '#6B7681', 'stroke-width': 0.75 }),
      h('path', { d: `M${cx - 6} ${cy - 5}l12 10m0-10l-12 10`, stroke: '#D7DEE4', 'stroke-width': 2, 'stroke-linecap': 'round', fill: 'none' })];
  }
  if (state === 'err-disabled') {
    return [h('path', { d: `M${cx} ${cy - 10}l11 19h-22z`, fill: '#FFA22E', stroke: '#10161C', 'stroke-width': 1, 'stroke-linejoin': 'round' }),
      h('path', { d: `M${cx} ${cy - 3}v6`, stroke: '#10161C', 'stroke-width': 2.2, 'stroke-linecap': 'round' }), h('circle', { cx, cy: cy + 6, r: 1.3, fill: '#10161C' })];
  }
  if (state === 'unknown') return [text(cx, cy + 5.5, '?', { 'font-size': 16, fill: '#C6CFD7' })];
  if (state === 'other') return [h('path', { d: `M${cx - 6} ${cy}h12`, stroke: '#C6CFD7', 'stroke-width': 2.5, 'stroke-linecap': 'round' })];
  return [];
}

/** RJ45 socket. The clip is at the top in the upper row, below in the lower. */
function drawJack(port, state, x, y, isTop, colors, id) {
  const flip = isTop ? { transform: `translate(0 ${2 * y + JACK_H}) scale(1 -1)` } : {};
  const opening = `M${x + 4} ${y + 4}h26v14h-5v4h-4v4h-8v-4h-4v-4h-5z`;
  const cx = x + JACK_W / 2;
  const cy = y + (isTop ? JACK_H - 13 : 13);
  const parts = [
    h('rect', { x, y, width: JACK_W, height: JACK_H, rx: 2, fill: `url(#${id}-shield)`, stroke: '#0C1014', 'stroke-width': 0.75 }),
    h('g', flip,
      h('path', { d: opening, fill: '#080B0E', stroke: '#59646E', 'stroke-width': 0.75 }),
      h('path', { d: Array.from({ length: 8 }, (_, i) => `M${x + 8.4 + i * 2.45} ${y + 5}v5`).join(''), stroke: '#C9A44B', 'stroke-width': 1.1, fill: 'none' }),
      state === 'connected' && [
        h('path', { d: `M${x + 5.5} ${y + 6}h23v11h-5v4h-4v4h-5v-4h-4v-4h-5z`, fill: '#DCE3E8', stroke: '#8894A0', 'stroke-width': 0.75, 'stroke-linejoin': 'round' }),
      ]),
  ];
  if (state === 'connected') {
    parts.push(h('circle', { cx, cy: cy - (isTop ? -1 : 1), r: 6, fill: cableColor(port, colors), stroke: '#10161C', 'stroke-width': 1.25 }),
      h('circle', { cx, cy: cy - (isTop ? -1 : 1), r: 2.2, fill: '#10161C', 'fill-opacity': 0.35 }));
  }
  return [...parts, ...drawMark(state, cx, cy)];
}

/** SFP cage with a handle when something is plugged in. */
function drawCage(port, state, x, y, colors, id) {
  const top = y + 3;
  const parts = [
    h('rect', { x, y: top, width: CAGE_W, height: 24, rx: 1.5, fill: `url(#${id}-shield)`, stroke: '#0C1014', 'stroke-width': 0.75 }),
    h('rect', { x: x + 3, y: top + 3, width: CAGE_W - 6, height: 18, fill: '#080B0E', stroke: '#59646E', 'stroke-width': 0.75 }),
  ];
  const cx = x + CAGE_W / 2;
  const cy = top + 12;
  if (state === 'connected') {
    parts.push(h('rect', { x: x + 5, y: top + 5, width: CAGE_W - 10, height: 14, rx: 1, fill: '#DCE3E8', stroke: '#8894A0', 'stroke-width': 0.75 }),
      ...[-8, 8].map((dx) => h('rect', { x: cx + dx - 5.5, y: cy - 5, width: 11, height: 10, rx: 1.5, fill: cableColor(port, colors), stroke: '#10161C', 'stroke-width': 1.25 })));
  } else if (state === 'notconnect') {
    parts.push(h('path', { d: `M${x + 7} ${cy - 5}h${CAGE_W - 14}m-${CAGE_W - 14} 4h${CAGE_W - 14}`, stroke: '#1D242A', 'stroke-width': 1.5 }));
  }
  return [...parts, ...drawMark(state, cx, cy)];
}

function drawPort(slot, side, x, row, ctx) {
  const { colors, id, describe, selected } = ctx;
  const { port } = slot;
  const state = port?.state ?? (ctx.blank ? 'notconnect' : 'unknown');
  const cage = side.kind === 'sfp';
  const width = cage ? CAGE_W : JACK_W;
  const isTop = row === ROWS[0];
  const cx = x + width / 2;
  const y0 = isTop ? TOP + 1 : ROWS[1].jack - 1;
  const ring = { x: x - 2.5, y: y0, width: width + 5, height: 66, rx: 4 };
  const attrs = port
    ? { class: `port${selected === port.id ? ' is-selected' : ''}`, 'data-port': port.id, role: 'button', tabindex: -1, 'aria-label': describe(port), 'aria-pressed': String(selected === port.id) }
    : { class: 'port is-absent', 'aria-hidden': 'true' };
  return h('g', attrs,
    h('rect', { class: 'port-ring', ...ring, fill: 'none', stroke: 'none' }),
    h('circle', { cx: cx - 10, cy: row.led - 3.5, r: 3.5, fill: LED[state], stroke: state === 'unknown' ? '#8D99A5' : '#0C1014', 'stroke-width': 1 }),
    text(cx + 5, row.led, slot.port ? slot.port.port : slot.n, { 'font-size': 12, fill: '#E3E9EE' }),
    !ctx.blank && drawChip(port, x, row.chip, width, colors),
    cage ? drawCage(port, state, x, row.jack, colors, id) : drawJack(port, state, x, row.jack, isTop, colors, id),
    port?.channel && [
      h('rect', { x: cx - 13, y: row.jack + (isTop ? -4 : JACK_H - 8), width: 26, height: 12, rx: 2, fill: '#FFFFFF', stroke: '#10161C', 'stroke-width': 0.75 }),
      text(cx, row.jack + (isTop ? 5.5 : JACK_H + 1.5), `Po${port.channel.id}`, { 'font-size': 10.5, fill: '#10161C' })],
    h('rect', { class: 'port-hit', ...ring, fill: 'transparent' }));
}

function gradients(id) {
  const stops = (...list) => list.map(([offset, color]) => h('stop', { offset, 'stop-color': color }));
  return h('defs', {},
    h('linearGradient', { id: `${id}-metal`, x1: 0, y1: 0, x2: 0, y2: 1 }, stops([0, '#5A6570'], [0.04, '#48525C'], [0.5, '#3B444D'], [1, '#2B3239'])),
    h('linearGradient', { id: `${id}-ear`, x1: 0, y1: 0, x2: 1, y2: 0 }, stops([0, '#6C7782'], [1, '#4A545E'])),
    h('linearGradient', { id: `${id}-shield`, x1: 0, y1: 0, x2: 0, y2: 1 }, stops([0, '#98A3AD'], [1, '#6A7580'])),
    h('pattern', { id: `${id}-brush`, width: 60, height: 5, patternUnits: 'userSpaceOnUse' },
      h('path', { d: 'M0 .5h38M12 2.5h48M0 4.5h22', stroke: '#FFFFFF', 'stroke-opacity': 0.035, 'stroke-width': 0.6 })),
    h('pattern', { id: `${id}-vent`, width: 7, height: 7, patternUnits: 'userSpaceOnUse' },
      h('circle', { cx: 1.8, cy: 1.8, r: 1.35, fill: '#14191E' }), h('circle', { cx: 5.3, cy: 5.3, r: 1.35, fill: '#14191E' })));
}

const columnsOf = (slots) => Math.ceil(Math.max(0, ...slots.map((s) => s.n)) / 2);
const blockOffset = (column) => Math.floor(column / 6) * BLOCK_GAP;

/** Shortens a host name so that it fits on the label. */
const shorten = (name, max) => (name.length > max ? `${name.slice(0, max - 1)}…` : name);

/** A front with 24 empty sockets and 4 uplinks for the start page. */
export const BLANK_FRONT = {
  member: null,
  model: null,
  down: Array.from({ length: 24 }, (_, i) => ({ n: i + 1, port: null, others: [] })),
  up: Array.from({ length: 4 }, (_, i) => ({ n: i + 1, port: null, others: [] })),
};

/**
 * Draws one front. options: colors (Map of VLAN colours), title, label (text
 * on the name plate), describe(port) (text for screen readers), selected
 * (port ID), id (prefix for gradient names, unique on the page), blank (an
 * empty front without any data, shown before text is pasted).
 */
export function drawFront(front, { colors = new Map(), title = '', label = '', describe = () => '', selected = null, id = 'front', blank = false } = {}) {
  const downKind = front.model?.downKind ?? 'rj45';
  const upKind = front.model?.upKind ?? 'sfp';
  const cell = (kind) => (kind === 'sfp' ? CAGE_CELL : CELL);
  const downColumns = columnsOf(front.down);
  const upColumns = columnsOf(front.up);
  const downWidth = downColumns ? downColumns * cell(downKind) + blockOffset(downColumns - 1) : 0;
  const upWidth = upColumns * cell(upKind);
  const inner = Math.max(420, PAD * 2 + downWidth + (upWidth ? upWidth + 26 : 0));
  const width = inner + EAR * 2;
  const ctx = { colors, id, describe, selected, blank };

  const place = (slots, kind, left) => slots.map((slot) => {
    const column = Math.floor((slot.n - 1) / 2);
    const x = left + column * cell(kind) + (kind === downKind && slots === front.down ? blockOffset(column) : 0);
    return drawPort(slot, { kind }, x, ROWS[(slot.n + 1) % 2], ctx);
  });

  const left = EAR + PAD;
  const upLeft = EAR + inner - PAD - upWidth;
  const plate = Math.min(300, 40 + shorten(label, 34).length * 8);
  const ear = (x) => h('g', {},
    h('rect', { x, y: 6, width: EAR, height: FRONT_HEIGHT - 12, rx: 3, fill: `url(#${id}-ear)`, stroke: '#1B2126' }),
    [30, FRONT_HEIGHT - 44].map((y) => h('rect', { x: x + 7, y, width: 14, height: 9, rx: 4.5, fill: '#0F1418', stroke: '#87929C', 'stroke-width': 0.75 })));

  return h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: `0 0 ${width} ${FRONT_HEIGHT}`, width, height: FRONT_HEIGHT, class: 'front', role: 'group', 'aria-label': title },
    gradients(id),
    ear(0), ear(width - EAR),
    h('rect', { x: EAR - 4, y: 0.5, width: inner + 8, height: FRONT_HEIGHT - 1, rx: 4, fill: `url(#${id}-metal)`, stroke: '#171C21' }),
    h('rect', { x: EAR - 4, y: 0.5, width: inner + 8, height: FRONT_HEIGHT - 1, rx: 4, fill: `url(#${id}-brush)` }),
    h('rect', { x: left + plate + 14, y: 7, width: Math.max(0, inner - PAD * 2 - plate - 14), height: 21, rx: 2, fill: `url(#${id}-vent)` }),
    label && h('g', {},
      h('rect', { x: left, y: 6, width: plate, height: 22, rx: 2, fill: '#F4F7F9' }),
      text(left + 10, 22, shorten(label, 34), { 'font-size': 16, fill: VLAN_TEXT, 'text-anchor': 'start' })),
    upWidth > 0 && h('rect', { x: upLeft - 10, y: TOP + 2, width: upWidth + 14, height: FRONT_HEIGHT - TOP - 8, rx: 3, fill: '#20262C', 'fill-opacity': 0.55, stroke: '#626E79', 'stroke-width': 0.75 }),
    place(front.down, downKind, left), place(front.up, upKind, upLeft));
}

/** A single socket for the key below the picture. */
export function drawKeyIcon(state) {
  const id = `key-${state}`;
  return h('svg', { viewBox: `-1 -1 ${JACK_W + 2} ${JACK_H + 2}`, width: 30, height: 28, 'aria-hidden': 'true', focusable: 'false' },
    gradients(id),
    state === 'trunk'
      ? drawChip({ mode: 'trunk' }, 0, 8, JACK_W, new Map())
      : drawJack(null, state, 0, 0, false, new Map(), id));
}
