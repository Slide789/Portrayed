// Panel with everything the text says about one port.
import { t } from '../i18n.js';
import { describePort } from '../core/describe.js';
import { drawKeyIcon, h } from '../core/draw.js';
import { formatVlanList } from '../core/vlans.js';
import { portHints } from './hints.js';
import { modeText } from './words.js';
import { $, el, svgElement } from './dom.js';

function factText({ key, vars = {} }) {
  const shown = Array.isArray(vars.list) ? { ...vars, list: formatVlanList(vars.list) } : vars;
  return t(key, shown);
}

function originalLines(lines, unknown) {
  const odd = new Set(unknown.map((l) => l.n));
  return el('ol', { class: 'code', tabindex: '0', 'aria-label': t('details.lines') }, lines.map(({ n, text }) => el('li', { class: odd.has(n) ? 'is-odd' : null },
    el('span', { class: 'code-n', title: t('details.line', { n }) }, String(n)), el('code', {}, text),
    odd.has(n) && el('span', { class: 'code-note' }, t('details.notUnderstood')))));
}

/** The socket as it looks in the picture, only larger. */
function enlarged(socket) {
  const ring = socket.querySelector('.port-ring');
  const area = Object.fromEntries(['x', 'y', 'width', 'height'].map((key) => [key, ring.getAttribute(key)]));
  const copy = socket.cloneNode(true);
  for (const { name } of [...copy.attributes]) copy.removeAttribute(name);
  for (const node of copy.querySelectorAll('.port-ring, .port-hit')) node.remove();
  const metal = socket.closest('svg').querySelector('linearGradient').id;
  const svg = svgElement(h('svg', { class: 'enlarged', viewBox: Object.values(area).join(' '), 'aria-hidden': 'true' }, h('rect', { ...area, fill: `url(#${metal})` })));
  svg.append(copy);
  return svg;
}

/** State and VLANs at a glance. The list below says the same in sentences. */
function badges(port, sw, colors) {
  const vlan = (id, word) => {
    const name = sw.vlans.find((v) => v.id === id)?.name;
    const badge = el('li', { class: 'badge is-vlan' }, `${word} ${id}${name ? ` ${name}` : ''}`);
    badge.style.backgroundColor = colors.get(id);
    return badge;
  };
  const single = port.mode !== 'trunk' && port.mode !== 'routed';
  return el('ul', { class: 'badges' },
    el('li', { class: `badge is-${port.state}` }, t(`state.${port.state}`)),
    !single && el('li', { class: 'badge is-trunk' }, modeText(port)),
    single && port.vlan && vlan(port.vlan.id, 'VLAN'),
    single && port.voiceVlan && vlan(port.voiceVlan, 'Voice'));
}

export function showDetails(port, sw, { slotMates = [], hints = [], colors, socket, onSelect }) {
  const box = $('details-body');
  if (!port) {
    box.replaceChildren(el('div', { class: 'details-empty' }, svgElement(drawKeyIcon('notconnect')), el('p', {}, t('details.empty'))));
    return;
  }
  const facts = describePort(port, sw);
  const lines = [...port.configLines, port.statusLine, port.briefLine].filter(Boolean)
    .filter((l, i, all) => all.findIndex((o) => o.n === l.n) === i).sort((a, b) => a.n - b.n);
  box.replaceChildren(...[
    el('div', { class: 'details-head' }, socket && enlarged(socket), el('div', {},
      el('h3', { class: 'details-port' }, port.id, el('span', { class: 'details-long' }, port.long)),
      el('p', { class: port.description ? 'details-name' : 'details-name quiet' }, port.description ? port.description + (port.descriptionCut ? '…' : '') : t('details.noDescription')),
      port.kind === 'front' && badges(port, sw, colors))),
    el('dl', { class: 'facts' }, facts.flatMap(({ term, lines: values }) => [
      el('dt', { class: term === 'notes' ? 'is-note' : null }, t(`term.${term}`)),
      el('dd', {}, values.map((v) => el('span', { class: v.key.startsWith('source.') ? 'quiet' : null }, factText(v)))),
    ])),
    slotMates.length > 0 && el('p', { class: 'slot-mates' }, t('details.sameSlot'), ' ', slotMates.map((p) => el('button', { type: 'button', class: 'btn btn-small', onclick: () => onSelect(p.id) }, p.id))),
    portHints(hints, port.id),
    el('h4', {}, t('details.lines')),
    originalLines(lines, port.unknownLines),
  ].filter(Boolean));
}
