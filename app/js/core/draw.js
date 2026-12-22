// Draws a switch front as a tree of plain objects. The interface turns the
// tree into SVG elements; nothing here touches the page, and all text goes
// through text nodes, never through markup.
//
// fronts.js says what sits where on the real device. Every state differs in
// shape, not only colour: a plugged cable, an open socket, a cover with a
// cross, a warning sign or a question mark.
import { VLAN_TEXT } from './colors.js';
import { arrangementOf, socketInUse, uplinkSockets } from './fronts.js';

const FONT = "'Barlow Condensed', 'Arial Narrow', sans-serif";

const CELL = 40; // width of one RJ45 or SFP position
const JACK_W = 34;
const JACK_H = 30;
const QSFP_W = 48;
const PITCH = { qsfp: 58, wide: 114 }; // distance between wider main ports
const WIDE_W = 104; // GBIC, X2 and XENPAK slots
const EAR = 28;
const PAD = 14;
const TOP = 34; // strip with buttons, status lights and the host name

const BODIES = {
  teal: { metal: ['#1F6A66', '#0C3B3D', '#07292C', '#052022'], light: false },
  slate: { metal: ['#5E7680', '#33474F', '#2A3C43', '#1F2D33'], light: false },
  graphite: { metal: ['#6A737C', '#4B545D', '#3E464E', '#2E353B'], light: false },
  black: { metal: ['#565B60', '#33373B', '#26292C', '#1A1C1F'], light: false },
  blue: { metal: ['#6F9AB1', '#3E6A82', '#335A70', '#274758'], light: false },
  silver: { metal: ['#F1F3F4', '#D3D8DB', '#C3C9CD', '#A9B0B5'], light: true },
  white: { metal: ['#FFFFFF', '#ECEFF1', '#E2E6E9', '#C9CFD3'], light: true },
};
const INK = { dark: '#10161C', light: '#E3E9EE' };

const LED = { connected: '#4BE07A', 'err-disabled': '#FFA22E', notconnect: '#14191E', disabled: '#14191E', unknown: 'none', other: '#14191E' };

export function h(tag, attrs = {}, ...children) {
  return { tag, attrs, children: children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false) };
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

function drawChip(port, x, y, width, colors, light = false) {
  const label = chipLabel(port);
  const box = { x, y, width, height: 14, rx: 2 };
  const middle = [x + width / 2, y + 11];
  if (label.kind === 'vlan') {
    return [h('rect', { ...box, fill: colors.get(port.vlan.id) ?? '#D3DAE0', stroke: light ? '#59646E' : 'none', 'stroke-width': 0.6 }), text(...middle, label.text, { 'font-size': 12, fill: VLAN_TEXT })];
  }
  if (label.kind === 'unknown') {
    return [h('rect', { ...box, x: x + 0.5, y: y + 0.5, width: width - 1, height: 13, fill: 'none', stroke: light ? '#4A545E' : '#8D99A5', 'stroke-dasharray': '3 2' }), text(...middle, '?', { 'font-size': 12, fill: light ? INK.dark : '#C6CFD7' })];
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

/** Cage or fibre socket, with a plug when something is connected. */
function drawCage(port, state, x, y, width, colors, id, fiber = false) {
  const top = y + 3;
  const parts = [
    h('rect', { x, y: top, width, height: 24, rx: 1.5, fill: `url(#${id}-shield)`, stroke: '#0C1014', 'stroke-width': 0.75 }),
    h('rect', { x: x + 2.5, y: top + 3, width: width - 5, height: 18, fill: '#080B0E', stroke: '#59646E', 'stroke-width': 0.75 }),
  ];
  const cx = x + width / 2;
  const cy = top + 12;
  if (state === 'connected') {
    parts.push(h('rect', { x: x + 4, y: top + 5, width: width - 8, height: 14, rx: 1, fill: '#DCE3E8', stroke: '#8894A0', 'stroke-width': 0.75 }),
      ...[-6.5, 6.5].map((dx) => h('rect', { x: cx + dx - 5, y: cy - 5, width: 10, height: 10, rx: 1.5, fill: cableColor(port, colors), stroke: '#10161C', 'stroke-width': 1.25 })));
  } else if (fiber) {
    parts.push(...[-5.5, 5.5].map((dx) => h('circle', { cx: cx + dx, cy, r: 3.6, fill: '#1D242A', stroke: '#87929C', 'stroke-width': 1 })));
  } else if (state === 'notconnect') {
    parts.push(h('path', { d: `M${x + 6} ${cy - 5}h${width - 12}m-${width - 12} 4h${width - 12}`, stroke: '#1D242A', 'stroke-width': 1.5 }));
  }
  return [...parts, ...drawMark(state, cx, cy)];
}

const widthOf = (kind) => ({ qsfp: QSFP_W, wide: WIDE_W })[kind] ?? JACK_W;

/** The port light: a triangle that points to the socket it belongs to. */
function drawLed(state, cx, cy, up, light) {
  const d = up ? `M${cx} ${cy - 4}l5 8h-10z` : `M${cx} ${cy + 4}l5 -8h-10z`;
  const off = light ? '#8A949C' : '#0F1418';
  const open = state === 'unknown';
  return h('path', { d, fill: open ? 'none' : (LED[state] === '#14191E' ? off : LED[state]), stroke: open ? (light ? '#4A545E' : '#8D99A5') : '#0C1014', 'stroke-width': open ? 1 : 0.75, 'stroke-linejoin': 'round' });
}

/** A changed port: a sign of its own, so it does not depend on colour. */
function drawChanged(x, y) {
  return [h('rect', { x, y, width: 14, height: 14, rx: 7, fill: '#D6218F', stroke: '#FFFFFF', 'stroke-width': 1.5 }),
    h('path', { d: `M${x + 7} ${y + 3.6}l3.4 6.2h-6.8z`, fill: 'none', stroke: '#FFFFFF', 'stroke-width': 1.5, 'stroke-linejoin': 'round' })];
}

/**
 * One port. sockets: [{ kind, x, row, led: { x, y, up } }]. Two sockets are
 * two ways to use the same port; the plug is drawn only where the text says.
 */
function drawPort(slot, sockets, number, ctx) {
  const { colors, id, describe, selected, still, light, rows, changed } = ctx;
  const { port } = slot;
  const state = port?.state ?? 'unknown';
  const used = sockets.length > 1 && state === 'connected' ? socketInUse(port) : null;
  const attrs = still ? {} : port
    ? { class: `port${selected === port.id ? ' is-selected' : ''}`, 'data-port': port.id, role: 'button', tabindex: -1, 'aria-label': describe(port), 'aria-pressed': String(selected === port.id) }
    : { class: 'port is-absent', 'aria-hidden': 'true' };
  const under = [];
  const over = [];
  const hits = [];
  sockets.forEach(({ kind, x, row, led }, i) => {
    const isTop = row === 0;
    const at = rows[row];
    const width = widthOf(kind);
    const cx = x + width / 2;
    const ring = { x: x - 2.5, y: at.ring, width: width + 5, height: 63, rx: 4 };
    const shown = sockets.length > 1 && state === 'connected' && kind !== used ? 'open' : state;
    under.push(h('rect', { class: 'port-ring', ...ring, fill: 'none', stroke: 'none' }));
    if (led?.y && (i === 0 || sockets[0].led?.x !== led.x)) over.push(drawLed(state, led.x, led.y, led.up, light));
    over.push(text(cx, at.number, number, { 'font-size': 12, fill: light ? INK.dark : INK.light }),
      drawChip(port, x, at.chip, width, colors, light),
      kind === 'rj45' ? drawJack(port, shown, x, at.jack, isTop, colors, id) : drawCage(port, shown, x, at.jack, width, colors, id, kind === 'fiber'),
      port?.channel && [
        h('rect', { x: cx - 13, y: at.jack + (isTop ? -4 : JACK_H - 8), width: 26, height: 12, rx: 2, fill: '#FFFFFF', stroke: '#10161C', 'stroke-width': 0.75 }),
        text(cx, at.jack + (isTop ? 5.5 : JACK_H + 1.5), `Po${port.channel.id}`, { 'font-size': 10.5, fill: '#10161C' })]);
    if (port && changed.has(port.id)) over.push(drawChanged(x + width - 9, at.jack + (isTop ? -5 : JACK_H - 9)));
    hits.push(h('rect', { class: 'port-hit', ...ring, fill: 'transparent' }));
  });
  return h('g', attrs, under, over.flat(), hits);
}

function gradients(id, { metal, light } = BODIES.graphite) {
  const stops = (...list) => list.map(([offset, color]) => h('stop', { offset, 'stop-color': color }));
  return h('defs', {},
    h('linearGradient', { id: `${id}-metal`, x1: 0, y1: 0, x2: 0, y2: 1 }, stops([0, metal[0]], [0.05, metal[1]], [0.5, metal[2]], [1, metal[3]])),
    h('linearGradient', { id: `${id}-ear`, x1: 0, y1: 0, x2: 1, y2: 0 }, stops([0, '#6C7782'], [1, '#4A545E'])),
    h('linearGradient', { id: `${id}-shield`, x1: 0, y1: 0, x2: 0, y2: 1 }, stops([0, '#98A3AD'], [1, '#6A7580'])),
    h('pattern', { id: `${id}-brush`, width: 60, height: 5, patternUnits: 'userSpaceOnUse' },
      h('path', { d: 'M0 .5h38M12 2.5h48M0 4.5h22', stroke: light ? '#000000' : '#FFFFFF', 'stroke-opacity': light ? 0.025 : 0.035, 'stroke-width': 0.6 })),
    h('pattern', { id: `${id}-vent`, width: 7, height: 7, patternUnits: 'userSpaceOnUse' },
      h('circle', { cx: 1.8, cy: 1.8, r: 1.35, fill: '#14191E' }), h('circle', { cx: 5.3, cy: 5.3, r: 1.35, fill: '#14191E' })));
}

/** Shortens a host name so that it fits on the label. */
const shorten = (name, max) => (name.length > max ? `${name.slice(0, max - 1)}…` : name);

/** Where rows, numbers and lights sit, from top to bottom. */
function verticals(leds) {
  let y = TOP + 4;
  const lights = {};
  if (leds === 'above') { lights.y = y + 5; y += 13; }
  const top = { ring: y, number: y + 11, chip: y + 15, jack: y + 31 };
  y += 63;
  if (leds === 'middle') { lights.y = y + 7; y += 14; } else y += 3;
  const bottom = { ring: y, jack: y + 2, chip: y + 34, number: y + 59 };
  y += 63;
  if (leds === 'below') { lights.y = y + 7; y += 13; }
  return { rows: [top, bottom], light: lights.y, height: y + 6 };
}

const small = (x, y, content, light, attrs = {}) => text(x, y, content, { 'font-size': 8.5, 'font-weight': 600, fill: light ? INK.dark : INK.light, ...attrs });

/** Buttons, status lights and service sockets. x, y: top left corner. */
const PARTS = {
  beacon: { width: 15, draw: (x, y) => [h('rect', { x, y: y + 5, width: 10, height: 10, rx: 2, fill: '#DCE9F5', stroke: '#2C3A46', 'stroke-width': 1 })] },
  mode: { width: 21, draw: (x, y, light) => [h('circle', { cx: x + 8, cy: y + 7, r: 5.5, fill: '#20262C', stroke: light ? '#59646E' : '#9AA5AF', 'stroke-width': 1 }), small(x + 8, y + 21, 'MODE', light, { 'font-size': 7.5 })] },
  leds: { width: 56, draw: (x, y, light) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => h('rect', { x: x + (i % 4) * 13, y: y + 4 + Math.floor(i / 4) * 9, width: 9, height: 5, rx: 1.5, fill: light ? '#9AA4AC' : '#10161C', stroke: light ? '#59646E' : '#7C8894', 'stroke-width': 0.6 })) },
  mini: { width: 25, draw: (x, y) => [h('path', { d: `M${x} ${y + 4}h18v6l-3 5h-12l-3 -5z`, fill: '#0A0E12', stroke: '#87929C', 'stroke-width': 1 })] },
  usbA: { width: 33, draw: (x, y) => [h('rect', { x, y: y + 4, width: 27, height: 12, rx: 1, fill: '#0A0E12', stroke: '#87929C', 'stroke-width': 1 }), h('rect', { x: x + 4, y: y + 6.5, width: 19, height: 3, fill: '#59646E' })] },
  usbC: { width: 27, draw: (x, y) => [h('rect', { x, y: y + 6, width: 20, height: 8, rx: 4, fill: '#0A0E12', stroke: '#87929C', 'stroke-width': 1 })] },
};
const stripWidth = (parts) => parts.reduce((sum, p) => sum + PARTS[p].width, 0);

function drawStrip(parts, x, y, light) {
  let left = x;
  return parts.flatMap((name) => {
    const drawn = PARTS[name].draw(left, y, light);
    left += PARTS[name].width;
    return drawn;
  });
}

const EMPTY = new Map();
/** A console or management socket: never a switch port, so not clickable. */
const service = (x, y, isTop, label, light, id, fill) => [
  ...drawJack(null, 'open', x, y, isTop, EMPTY, id),
  h('rect', { x, y: isTop ? y - 11 : y + JACK_H + 1.5, width: JACK_W, height: 9.5, rx: 1.5, fill }),
  text(x + JACK_W / 2, isTop ? y - 3.3 : y + JACK_H + 9.2, label, { 'font-size': 8.5, fill: INK.dark })];
const CONSOLE = '#9ED3EA';
const MGMT = '#F2D64B';
const ALARM = '#EFA39A';

const dots = (x, y, n, step, light) => Array.from({ length: n }, (_, i) => h('circle', { cx: x, cy: y + i * step, r: 2.6, fill: light ? '#9AA4AC' : '#10161C', stroke: light ? '#59646E' : '#9AA5AF', 'stroke-width': 0.8 }));

/** Everything left of the ports. */
const SIDES = {
  column: { width: 34, draw: (x, v, light) => [...dots(x + 9, v.rows[0].ring + 14, 5, 13, light), ...PARTS.mode.draw(x + 1, v.height - 34, light)] },
  lights: { width: 24, draw: (x, v, light) => dots(x + 8, v.rows[0].ring + 30, 4, 14, light) },
  columnConsole: { width: 84, draw: (x, v, light, id) => [...SIDES.column.draw(x, v, light), ...service(x + 38, v.rows[1].jack, false, 'CONSOLE', light, id, CONSOLE)] },
  compact: { width: 104, draw: (x, v, light, id) => [
    ...PARTS.mode.draw(x, v.rows[1].jack + 6, light), ...PARTS.mini.draw(x + 25, v.rows[1].jack + 8, light),
    ...service(x + 49, v.rows[1].jack, false, 'CONSOLE', light, id, CONSOLE), ...dots(x + 92, v.rows[0].ring + 22, 5, 13, light)] },
  compactUsb: { width: 124, draw: (x, v, light, id) => [
    ...PARTS.mode.draw(x, v.rows[1].jack + 6, light), ...upright(x + 25, v),
    ...PARTS.mini.draw(x + 45, v.rows[1].jack + 8, light), ...service(x + 69, v.rows[1].jack, false, 'CONSOLE', light, id, CONSOLE), ...dots(x + 112, v.rows[0].ring + 22, 5, 13, light)] },
  cx: { width: 116, draw: (x, v, light, id) => [
    ...PARTS.mode.draw(x, v.rows[1].jack + 6, light), ...upright(x + 25, v), ...service(x + 44, v.rows[1].jack, false, 'CONSOLE', light, id, CONSOLE),
    ...dots(x + 94, v.rows[0].ring + 16, 5, 12, light), ...PARTS.mini.draw(x + 85, v.rows[1].jack + 14, light)] },
  card: { width: 84, draw: (x, v, light) => [
    h('circle', { cx: x + 7, cy: v.rows[1].ring - 14, r: 11, fill: '#C9CFD3', stroke: '#59646E' }), h('rect', { x: x + 5, y: v.rows[0].ring + 10, width: 5, height: 62, rx: 1.5, fill: '#0A0E12' }),
    h('rect', { x: x + 20, y: v.rows[1].jack - 4, width: 8, height: 11, rx: 2, fill: '#DCE9F5', stroke: '#2C3A46' }), ...PARTS.mini.draw(x + 15, v.rows[1].jack + 11, light),
    ...dots(x + 45, v.rows[0].ring + 18, 4, 12, light), ...PARTS.mode.draw(x + 37, v.rows[1].jack + 13, light), ...upright(x + 62, v)] },
  tag: { width: 24, draw: (x, v, light) => [h('rect', { x: x - 8, y: TOP + 2, width: 20, height: v.height - TOP - 8, rx: 2, fill: 'none', stroke: '#59646E' }), small(x + 2, v.rows[1].ring, 'RFID', light)] },
  usb: { width: 24, draw: (x, v) => upright(x, v) },
  consoleMgmt: { width: 106, draw: (x, v, light, id) => [
    ...consoleOver('MGMT', x + 6, v, light, id), ...PARTS.beacon.draw(x + 53, v.rows[0].ring + 12), ...PARTS.mini.draw(x + 72, v.rows[0].ring + 12, light), ...dots(x + 58, v.rows[0].ring + 48, 4, 12, light), ...upright(x + 80, v)] },
  mgmtUsb: { width: 92, draw: (x, v, light, id) => [
    ...consoleOver('CONSOLE', x + 6, v, light, id), ...PARTS.mini.draw(x + 50, v.rows[0].ring + 12, light), ...dots(x + 54, v.rows[0].ring + 48, 5, 12, light), ...upright(x + 66, v)] },
  slim: { width: 26, draw: (x, v, light) => [
    ...dots(x + 6, v.rows[0].ring + 14, 5, 11, light), h('rect', { x: x + 2, y: v.rows[1].ring + 4, width: 8, height: 24, rx: 4, fill: '#0A0E12', stroke: '#87929C' }), h('circle', { cx: x + 6, cy: v.rows[1].ring + 42, r: 3.5, fill: '#F4F7F9', stroke: '#2C3A46' })] },
  ventUsb: { width: 104, draw: (x, v, light) => [
    h('rect', { x, y: v.rows[0].ring + 12, width: 56, height: 58, rx: 3, fill: '#2A3036' }), ...[0, 1, 2, 3].map((i) => h('path', { d: `M${x + 5} ${v.rows[0].ring + 21 + i * 13}h46`, stroke: '#8D99A5', 'stroke-width': 4 })),
    ...dots(x + 6, v.rows[1].ring + 36, 1, 0, light), ...[0, 1, 2, 3].flatMap((i) => dots(x + 22 + i * 11, v.rows[1].ring + 36, 1, 0, light)), ...PARTS.usbA.draw(x + 66, v.rows[0].jack + 6, light),
    h('rect', { x: x + 70, y: v.rows[1].jack + 4, width: 19, height: 18, rx: 2, fill: '#0A0E12', stroke: '#87929C' })] },
  metro: { width: 296, draw: (x, v, light, id) => [
    ...drawInlet(x - 4, v), h('rect', { x: x + 68, y: v.rows[1].ring - 14, width: 46, height: 26, rx: 2, fill: '#0A0E12', stroke: '#87929C' }), ...[0, 1, 2, 3].map((i) => h('circle', { cx: x + 76 + i * 10, cy: v.rows[1].ring - 1, r: 3, fill: '#8D99A5' })),
    ...drawInlet(x + 120, v), ...SIDES.metroSmall.draw(x + 192, v, light, id)] },
  metroSmall: { width: 104, draw: (x, v, light, id) => [
    ...dots(x + 6, v.rows[0].ring + 14, 6, 13, light), ...service(x + 18, v.rows[1].jack, false, 'ALARM', light, id, ALARM), ...consoleOver('CONSOLE', x + 60, v, light, id)] },
  industrial: { width: 136, draw: (x, v, light) => [
    ...Array.from({ length: 14 }, (_, i) => dots(x + 4 + i * 7.4 + (i > 11 ? 4 : 0), v.rows[0].ring + 14, 2, 14, light)).flat(), ...Array.from({ length: 14 }, (_, i) => dots(x + 4 + i * 7.4, v.rows[0].ring + 50, 1, 0, light)).flat(),
    h('rect', { x, y: v.rows[1].ring + 14, width: 104, height: 28, rx: 3, fill: '#5B3FA0', stroke: '#0C1014' }), h('circle', { cx: x + 12, cy: v.rows[1].ring + 28, r: 8, fill: '#8D99A5', stroke: '#0C1014' }),
    h('circle', { cx: x + 122, cy: v.rows[0].ring + 34, r: 7, fill: '#F4F7F9', stroke: '#2FA04E', 'stroke-width': 2.5 }), ...dots(x + 122, v.rows[1].ring + 18, 1, 0, light)] },
  mgmtConsole: { width: 52, draw: (x, v, light, id) => [...service(x, v.rows[0].jack, true, 'MGMT', light, id, MGMT), ...service(x, v.rows[1].jack, false, 'CONSOLE', light, id, CONSOLE)] },
  modeUsbConsole: { width: 104, draw: (x, v, light, id) => [
    ...PARTS.mode.draw(x, v.rows[1].jack - 4, light), ...dots(x + 34, v.rows[0].ring + 16, 5, 11, light), ...PARTS.mini.draw(x + 25, v.rows[1].jack + 4, light),
    ...PARTS.usbA.draw(x + 57, v.rows[0].jack + 10, light), ...service(x + 54, v.rows[1].jack, false, 'CONSOLE', light, id, CONSOLE)] },
  resetUsbConsole: { width: 84, draw: (x, v, light, id) => [
    ...reset(x, v, light), ...PARTS.usbA.draw(x + 37, v.rows[0].jack + 10, light), ...service(x + 34, v.rows[1].jack, false, 'CONSOLE', light, id, CONSOLE)] },
  resetUsb: { width: 56, draw: (x, v, light) => [...reset(x, v, light), ...SIDES.usb.draw(x + 28, v)] },
};
/** USB socket that stands on end. */
const upright = (x, v) => [h('rect', { x, y: v.rows[1].ring - 2, width: 12, height: 34, rx: 1, fill: '#0A0E12', stroke: '#87929C' }), h('rect', { x: x + 6, y: v.rows[1].ring + 3, width: 3, height: 24, fill: '#59646E' })];
const reset = (x, v, light) => [h('circle', { cx: x + 9, cy: v.rows[1].jack + 2, r: 4.5, fill: '#F4F7F9', stroke: '#2C3A46' }), small(x + 9, v.rows[1].jack - 8, 'RESET', light), ...dots(x + 9, v.rows[1].jack + 20, 1, 0, light)];

/**
 * Draws one front. options: colors (Map of VLAN colours), title, label (text
 * on the name plate), describe(port) (text for screen readers), selected
 * (port ID), changed (set of port IDs to mark), id (prefix for gradient names, unique on the page), still (a
 * plain picture whose ports cannot be selected).
 */
export function drawFront(front, { colors = new Map(), title = '', label = '', describe = () => '', selected = null, id = 'front', still = false, changed = new Set() } = {}) {
  const spec = arrangementOf(front);
  const body = BODIES[spec.body];
  const { light } = body;
  const v = verticals(spec.leds);
  const ctx = { colors, id, describe, selected, still, light, rows: v.rows, changed };

  // Main ports, group by group
  const side = SIDES[spec.side];
  const portsLeft = EAR + PAD + (side?.width ?? 0);
  const pitch = spec.pitch ?? PITCH[front.model?.downKind] ?? CELL;
  const total = spec.grid.reduce((sum, n) => sum + n, 0);
  const columnOf = (n) => (n >= spec.single ? Math.floor((spec.single - 1) / spec.rows) + n - spec.single : Math.floor((n - 1) / spec.rows));
  const groups = [];
  let x = portsLeft + spec.lead;
  let column = 0;
  spec.grid.forEach((columns, i) => {
    const isBlank = i < spec.first;
    const last = spec.byRow ? total : columnOf(Math.max(0, ...front.down.map((s) => s.n))) + 1;
    const used = isBlank ? 0 : Math.min(columns, Math.max(0, last - column));
    groups.push({ x, width: columns * pitch - (pitch - widthOf(front.model?.downKind)), columns, from: column, isBlank: !used });
    if (used) column += columns;
    x += columns * pitch + spec.gap;
  });
  const groupsRight = x - spec.gap - (pitch - widthOf(front.model?.downKind));
  const portsRight = groupsRight + spec.tail;
  const downPlaces = front.down.map((slot) => {
    const at = spec.byRow ? (slot.n - 1) % total : columnOf(slot.n);
    const group = groups.findLast((g) => !g.isBlank && at >= g.from) ?? groups[0];
    const single = spec.rows === 1 || slot.n >= spec.single;
    const row = spec.byRow ? Number(slot.n > total) : single ? 1 : (slot.n - 1) % 2;
    const kind = spec.kinds?.[row] ?? front.model?.downKind ?? 'rj45';
    const left = group.x + (at - group.from) * pitch;
    const middle = left + widthOf(kind) / 2;
    const led = { x: single ? middle : middle + (row ? 8 : -8), y: v.light, up: row === 0 };
    return { slot, number: slot.port?.port ?? slot.n, sockets: spec.dualDown ? [{ kind: 'sfp', x: left, row: 0, led }, { kind: 'rj45', x: left, row: 1, led }] : [{ kind, x: left, row, led }] };
  });

  // Uplinks
  const upSockets = front.up.map((slot) => ({ slot, sockets: uplinkSockets(spec, slot.n) }));
  const all = upSockets.flatMap((u) => u.sockets);
  const hasUplinks = all.length > 0 || spec.module || spec.upTop;
  // Two uplinks sit in the middle of the space that others use for four.
  const centred = spec.module || (spec.up === 'row' && spec.grid.length === 4 && !spec.upTop);
  const upInner = Math.max(0, ...all.map((s) => s.col * CELL + widthOf(s.kind)), centred ? 4 * CELL : 0, spec.upTop ? 140 : 0);
  const upLeft = portsRight + (spec.module ? 34 : 26);
  const upWidth = hasUplinks ? upInner + (spec.module ? 24 : 10) + (ENDS[spec.end]?.width ?? 0) : 0;
  const inset = centred && all.length ? (upInner - Math.max(...all.map((s) => s.col * CELL + widthOf(s.kind)))) / 2 : 0;
  const upPlaces = upSockets.map(({ slot, sockets }) => ({
    slot,
    number: slot.port?.port ?? slot.label ?? (spec.countOn ? front.model.down + slot.n : slot.n),
    sockets: sockets.map(({ kind, col, row }) => {
      const left = upLeft + inset + col * CELL;
      const middle = left + widthOf(kind) / 2;
      const paired = upSockets.some((u) => u.slot !== slot && u.sockets.some((s) => s.col === col && s.row !== row));
      const led = { x: paired ? middle + (row ? 8 : -8) : middle, y: v.light, up: row === 0 };
      // Lights above the ports would be far away from a single lower row.
      if (spec.leds === 'above' && !all.some((s) => s.row === 0)) Object.assign(led, { x: middle + 12, y: v.rows[1].number - 4 });
      return { kind, x: left, row, led };
    }),
  }));

  const inner = Math.max(440, (hasUplinks ? upLeft + upWidth : portsRight) + PAD - EAR);
  const width = inner + EAR * 2;
  const right = EAR + inner;

  // Strip above the ports: parts of the device, the name plate, vents
  const stripEnd = EAR + PAD + stripWidth(spec.strip);
  const plateLeft = spec.strip.length ? Math.max(stripEnd + 8, groups[1]?.x ?? 0) : EAR + PAD + (side?.width ?? 0);
  const name = shorten(label, 34);
  const plate = Math.min(300, 24 + name.length * 8.2);
  const ventsFrom = label ? plateLeft + plate + 10 : plateLeft;
  const vent = (from, to, y, height, edge = light) => to - from > 14 && h('rect', { x: from, y, width: to - from, height, rx: 3, fill: `url(#${id}-vent)`, stroke: edge ? '#8A949C' : 'none', 'stroke-width': 0.75 });
  const ear = (at) => h('g', {},
    h('rect', { x: at, y: 6, width: EAR, height: v.height - 12, rx: 3, fill: `url(#${id}-ear)`, stroke: '#1B2126' }),
    [30, v.height - 44].map((y) => h('rect', { x: at + 7, y, width: 14, height: 9, rx: 4.5, fill: '#0F1418', stroke: '#87929C', 'stroke-width': 0.75 })));
  const screw = (cx, cy) => [h('circle', { cx, cy, r: 5, fill: '#4A545E', stroke: '#1B2126' }), h('path', { d: `M${cx - 3} ${cy}h6m-3 -3v6`, stroke: '#C6CFD7', 'stroke-width': 1 })];
  const upRowsUsed = new Set(all.map((s) => s.row));

  return h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: `0 0 ${width} ${v.height}`, width, height: v.height, class: `front${light ? ' is-light' : ''}`, role: 'group', 'aria-label': title },
    gradients(id, body),
    ear(0), ear(width - EAR),
    h('rect', { x: EAR - 4, y: 0.5, width: inner + 8, height: v.height - 1, rx: 4, fill: `url(#${id}-metal)`, stroke: '#171C21' }),
    h('rect', { x: EAR - 4, y: 0.5, width: inner + 8, height: v.height - 1, rx: 4, fill: `url(#${id}-brush)` }),
    drawStrip(spec.strip, EAR + PAD, 6, light),
    spec.strip.length > 0 && vent(ventsFrom, portsRight, 8, 18),
    label && h('g', {},
      h('rect', { x: plateLeft, y: 6, width: plate, height: 22, rx: 2, fill: '#F4F7F9', stroke: '#59646E', 'stroke-width': 0.75 }),
      text(plateLeft + 10, 22, name, { 'font-size': 16, fill: VLAN_TEXT, 'text-anchor': 'start' })),
    side?.draw(EAR + PAD, v, light, id),
    spec.blank === 'vent' && groups.filter((g) => g.isBlank).map((g) => vent(g.x, g.x + g.width + spec.gap, TOP + 6, v.height - TOP - 16)),
    drawMultigig(spec, downPlaces, v),
    spec.vents === 'top' && vent(ventsFrom, right - PAD, 8, 18),
    spec.vents === 'between' && [[portsLeft, groups[0].x], ...groups.map((g, i) => [g.x + g.width, groups[i + 1]?.x ?? Math.min(portsRight, g.x + g.width + 110)])]
      .map(([from, to]) => vent(from + 10, to - 10, v.rows[1].ring - 6, 58, true)),
    spec.end && ENDS[spec.end].draw(upLeft + upInner + 20, v, light, id),
    spec.service !== undefined && consoleOver('MGMT', upLeft + spec.service * CELL, v, light, id),
    spec.module && [
      h('rect', { x: upLeft - 14, y: 2, width: right - upLeft + 12, height: v.height - 4, rx: 3, fill: light ? '#E2E6E9' : '#C3C9CD', stroke: '#4A545E' }),
      screw(upLeft - 3, 14), screw(right - 14, 14),
      vent(upLeft + 14, right - 30, 8, 14), !upRowsUsed.has(0) && vent(upLeft + 14, right - 30, 30, 14)],
    spec.upTop && drawUpTop(upLeft, v, light, id),
    !spec.module && !spec.upTop && spec.strip.length > 0 && hasUplinks && [vent(upLeft, right - PAD, 8, 18), !upRowsUsed.has(0) && vent(upLeft, right - PAD, 34, 18)],
    downPlaces.map((p) => drawPort(p.slot, p.sockets, p.number, ctx)),
    upPlaces.map((p) => drawPort(p.slot, p.sockets, p.number, spec.module ? { ...ctx, light: true } : ctx)));
}

/** Two stacked service sockets: the console and the management port. */
const consoleOver = (lower, x, v, light, id) => {
  const [a, b] = lower === 'MGMT' ? [CONSOLE, MGMT] : [MGMT, CONSOLE];
  return [...service(x, v.rows[0].jack, true, lower === 'MGMT' ? 'CONSOLE' : 'MGMT', light, id, a), ...service(x, v.rows[1].jack, false, lower, light, id, b)];
};

/** The screw terminal for the power of an industrial switch. */
const terminal = (x, v) => [
  h('rect', { x, y: v.rows[0].ring + 8, width: 112, height: v.height - TOP - 24, rx: 4, fill: '#C22F2A', stroke: '#0C1014' }),
  h('rect', { x: x + 10, y: v.rows[0].ring + 22, width: 92, height: v.height - TOP - 52, rx: 2, fill: '#2A3036', stroke: '#0C1014' }),
  [0, 1].flatMap((row) => [0, 1, 2, 3].map((col) => h('circle', { cx: x + 24 + col * 21, cy: v.rows[row].ring + 40 - row * 6, r: 7, fill: '#8D99A5', stroke: '#0C1014' })))];
const coax = (x, y, fill) => [h('circle', { cx: x, cy: y, r: 11, fill, stroke: '#0C1014' }), h('circle', { cx: x, cy: y, r: 4, fill: '#0A0E12' })];

/** Parts right of the uplinks. */
const ENDS = {
  inlet: { width: 92, draw: (x, v) => drawInlet(x, v) },
  usbConsole: { width: 112, draw: (x, v, light, id) => [
    ...PARTS.mini.draw(x + 8, v.rows[0].ring + 12, light), ...PARTS.usbA.draw(x + 3, v.rows[0].jack + 6, light), ...service(x, v.rows[1].jack, false, 'CONSOLE', light, id, CONSOLE),
    ...[0, 1, 2, 3].flatMap((i) => dots(x + 52 + i * 12, v.rows[0].ring + 24, 6, 13, light))] },
  ie4010: { width: 214, draw: (x, v, light, id) => [...service(x, v.rows[0].jack, true, 'CONSOLE', light, id, CONSOLE), ...service(x, v.rows[1].jack, false, 'ALARM', light, id, ALARM),
    ...PARTS.mini.draw(x + 48, v.rows[1].jack + 4, light), ...terminal(x + 84, v)] },
  ie5000: { width: 214, draw: (x, v, light, id) => [
    ...coax(x - 150, v.rows[0].jack + 14, '#D79B2C'), ...coax(x - 102, v.rows[0].jack + 14, '#C6CFD7'), ...coax(x - 54, v.rows[0].jack + 14, '#C6CFD7'), ...PARTS.mini.draw(x - 12, v.rows[0].jack + 6, light),
    ...service(x + 40, v.rows[0].jack, true, 'TOD', light, id, '#C6CFD7'), ...service(x, v.rows[1].jack, false, 'CONSOLE', light, id, CONSOLE), ...service(x + 40, v.rows[1].jack, false, 'ALARM', light, id, ALARM), ...terminal(x + 84, v)] },
};

/** The socket for the power cable. */
const drawInlet = (x, v) => [
  h('rect', { x, y: v.rows[0].ring + 14, width: 66, height: 50, rx: 9, fill: '#2A3036', stroke: '#0C1014' }),
  h('path', { d: `M${x + 13} ${v.rows[0].ring + 54}v-22l9 -9h22l9 9v22z`, fill: '#0A0E12', stroke: '#59646E' }),
  [24, 33, 42].map((dx) => h('rect', { x: x + dx - 1.5, y: v.rows[0].ring + (dx === 33 ? 29 : 37), width: 3, height: 11, fill: '#C6CFD7' }))];

/** The blue bar at multigigabit ports. */
function drawMultigig({ mgig }, places, v) {
  const xs = places.filter((p) => mgig && p.slot.n >= mgig[0] && p.slot.n <= mgig[1]).map((p) => p.sockets[0].x);
  if (!xs.length || !v.light) return null;
  return h('rect', { x: Math.min(...xs), y: v.light - 6, width: Math.max(...xs) - Math.min(...xs) + JACK_W, height: 12, rx: 1.5, fill: '#35A9DC' });
}

/** USB, console and management sockets above the uplinks. */
function drawUpTop(x, v, light, id) {
  const y = v.rows[0].jack;
  return [...PARTS.usbA.draw(x, y - 6, light), ...PARTS.mini.draw(x + 4, y + 12, light),
    ...service(x + 46, y, true, 'CONSOLE', light, id, CONSOLE), ...service(x + 92, y, true, 'MGMT', light, id, MGMT)];
}

/** A single socket for the key below the picture. */
export function drawKeyIcon(state) {
  const id = `key-${state}`;
  return h('svg', { viewBox: `-1 -1 ${JACK_W + 2} ${JACK_H + 2}`, width: 30, height: 28, 'aria-hidden': 'true', focusable: 'false' },
    gradients(id),
    state === 'changed' ? drawChanged(10, 8) : state === 'trunk'
      ? drawChip({ mode: 'trunk' }, 0, 8, JACK_W, new Map())
      : drawJack(null, state, 0, 0, false, new Map(), id));
}
