// The rack with the switch fronts: drawing, keyboard movement, highlighting.
import { t } from '../i18n.js';
import { BLANK_FRONT, drawFront, drawKeyIcon } from '../core/draw.js';
import { $, el, svgElement } from './dom.js';
import { frontLabel, portSummary } from './words.js';

const unitOf = (node) => Number(node.closest('[data-unit]').dataset.unit);
const onFront = ({ sw, changed }) => sw.ports.filter((p) => p.kind === 'front' && changed.has(p.id)).length;
const STATES = ['connected', 'notconnect', 'disabled', 'err-disabled', 'unknown', 'other'];

export class SwitchView {
  constructor({ onSelect, onFilter, onActivate }) {
    this.onActivate = onActivate;
    this.onSelect = onSelect;
    this.onFilter = onFilter;
    this.rack = $('rack');
    this.rack.addEventListener('click', (event) => {
      const port = event.target.closest('[data-port]');
      if (port) this.onSelect(port.dataset.port, { unit: unitOf(port) });
    });
    this.rack.addEventListener('keydown', (event) => this.onKey(event));
  }

  get ports() {
    return [...this.rack.querySelectorAll('[data-port]')];
  }

  /** Port names repeat from switch to switch, so the switch counts as well. */
  find(unit, id) {
    return this.ports.find((p) => p.dataset.port === id && unitOf(p) === unit);
  }

  showBlank() {
    this.rack.replaceChildren(this.wrap(drawFront(BLANK_FRONT, { blank: true, title: t('result.frontEmpty') })));
    this.rack.firstChild.setAttribute('aria-hidden', 'true');
    this.rack.firstChild.removeAttribute('tabindex');
    $('key').hidden = true;
  }

  wrap(tree) {
    const svg = svgElement(tree);
    // Read by the stylesheet to decide when to scale and when to scroll.
    svg.style.setProperty('--natural', `${tree.attrs.width}px`);
    return el('div', { class: 'shelf' }, svg);
  }

  /** units: [{ sw, fronts }]. Several switches get a button with their name. */
  show(units, colors) {
    this.rack.replaceChildren(...units.map(({ sw, fronts, changed }, unit) => el('div', { class: 'unit', 'data-unit': unit },
      units.length > 1 && el('button', { type: 'button', class: 'unit-name', 'aria-pressed': 'false', onclick: () => this.onActivate(unit) }, sw.hostname ?? t('result.unnamed')),
      fronts.map((front, i) => this.wrap(drawFront(front, {
        colors, changed, label: frontLabel(sw, front), id: `front${unit}-${i}`,
        title: t('result.front', { name: frontLabel(sw, front) || t('result.unnamed') }),
        describe: (port) => portSummary(port, sw) + (changed.has(port.id) ? `, ${t('state.changed')}` : ''),
      }))))));
    this.ports[0]?.setAttribute('tabindex', '0');
    this.showKey(units.flatMap((u) => u.fronts), units.reduce((sum, u) => sum + onFront(u), 0));
    this.skipBlankPanels();
  }

  /** On small screens, 24-port models would otherwise start with bare metal. */
  skipBlankPanels() {
    for (const shelf of this.rack.querySelectorAll('.shelf')) {
      const first = shelf.querySelector('[data-port] .port-hit');
      if (!first || shelf.scrollWidth <= shelf.clientWidth) continue;
      const [a, b] = [first.getBoundingClientRect(), shelf.getBoundingClientRect()];
      if (a.right > b.right) shelf.scrollLeft += a.left - b.left - 24;
    }
  }

  /** What the sockets mean, with numbers. Each entry highlights its ports. */
  activate(unit) {
    for (const button of this.rack.querySelectorAll('.unit-name')) button.setAttribute('aria-pressed', String(unitOf(button) === unit));
  }

  showKey(fronts, changed) {
    const slots = fronts.flatMap((f) => [...f.down, ...f.up]);
    const ports = slots.map((s) => s.port).filter(Boolean);
    const absent = slots.length - ports.length;
    const entry = (state, count) => el('li', {}, el('button', {
      type: 'button', class: 'key-entry', 'aria-pressed': 'false', 'data-key': state, onclick: () => this.onFilter({ type: 'state', key: state }),
    }, svgElement(drawKeyIcon(state)), el('span', {}, t(`state.${state}`)), el('b', {}, String(count))));
    const list = STATES.map((state) => [state, ports.filter((p) => p.state === state).length]);
    list.push(['trunk', ports.filter((p) => p.mode === 'trunk').length]);
    list.push(['changed', changed]);
    $('key').replaceChildren(...list.filter(([, count]) => count).map(([state, count]) => entry(state, count)),
      ...(absent ? [el('li', { class: 'key-entry is-static' }, svgElement(drawKeyIcon('unknown')), el('span', {}, t('state.absent')), el('b', {}, String(absent)))] : []));
    $('key').hidden = false;
  }

  select(unit, id) {
    const chosen = id && this.find(unit, id);
    for (const node of this.ports) {
      const on = node === chosen;
      node.classList.toggle('is-selected', on);
      node.setAttribute('aria-pressed', String(on));
      if (chosen) node.setAttribute('tabindex', on ? '0' : '-1');
    }
  }

  /**
   * Dims everything except the matches: one { ids, via } per switch, or null.
   * via marks trunks that only carry a VLAN.
   */
  highlight(matches) {
    for (const node of this.ports) {
      const id = node.dataset.port;
      const { ids = null, via = new Set() } = matches?.[unitOf(node)] ?? {};
      node.classList.toggle('is-hit', !!ids?.has(id));
      node.classList.toggle('is-via', !!ids && !ids.has(id) && via.has(id));
      node.classList.toggle('is-dim', !!ids && !ids.has(id) && !via.has(id));
    }
    this.rack.classList.toggle('is-filtered', !!matches);
  }

  /** Brings a port into view when the front is wider than the screen. */
  reveal(unit, id) {
    const node = this.find(unit, id);
    const shelf = node?.closest('.shelf');
    if (!shelf || shelf.scrollWidth <= shelf.clientWidth) return;
    const [a, b] = [node.getBoundingClientRect(), shelf.getBoundingClientRect()];
    if (a.left < b.left + 24 || a.right > b.right - 24) shelf.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
  }

  onKey(event) {
    const node = event.target.closest('[data-port]');
    if (!node) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.onSelect(node.dataset.port, { unit: unitOf(node) });
      return;
    }
    const next = this.neighbour(node, event.key);
    if (next === undefined) return;
    event.preventDefault();
    if (!next) return;
    node.setAttribute('tabindex', '-1');
    next.setAttribute('tabindex', '0');
    next.focus({ preventScroll: false });
    this.reveal(unitOf(next), next.dataset.port);
  }

  /** The nearest port in the direction of the key, undefined for other keys. */
  neighbour(node, key) {
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
    if (key === 'Home') return this.ports[0];
    if (key === 'End') return this.ports.at(-1);
    if (!direction) return undefined;
    // The light of a port may sit away from its socket, so measure the socket.
    const center = (n) => { const r = n.querySelector('.port-hit').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const [x, y] = center(node);
    let best = null;
    let bestScore = Infinity;
    for (const other of this.ports) {
      const [ox, oy] = center(other);
      const along = (ox - x) * direction[0] + (oy - y) * direction[1];
      const across = Math.abs((ox - x) * direction[1]) + Math.abs((oy - y) * direction[0]);
      if (other === node || along < 4) continue;
      const score = along + across * 4;
      if (score < bestScore) [best, bestScore] = [other, score];
    }
    return best;
  }
}
