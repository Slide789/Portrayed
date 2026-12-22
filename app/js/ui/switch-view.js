// The rack with the switch fronts: drawing, keyboard movement, highlighting.
import { t } from '../i18n.js';
import { BLANK_FRONT, drawFront, drawKeyIcon } from '../core/draw.js';
import { $, el, svgElement } from './dom.js';
import { portSummary } from './words.js';

const STATES = ['connected', 'notconnect', 'disabled', 'err-disabled', 'unknown', 'other'];

export class SwitchView {
  constructor({ onSelect, onFilter }) {
    this.onSelect = onSelect;
    this.onFilter = onFilter;
    this.rack = $('rack');
    this.rack.addEventListener('click', (event) => {
      const port = event.target.closest('[data-port]');
      if (port) this.onSelect(port.dataset.port);
    });
    this.rack.addEventListener('keydown', (event) => this.onKey(event));
  }

  get ports() {
    return [...this.rack.querySelectorAll('[data-port]')];
  }

  find(id) {
    return this.ports.find((p) => p.dataset.port === id);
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

  show(sw, fronts, colors, selected) {
    const name = sw.hostname ?? t('result.unnamed');
    this.rack.replaceChildren(...fronts.map((front, i) => {
      const member = fronts.length > 1 ? t('result.member', { n: front.member }) : '';
      const label = [sw.hostname, member].filter(Boolean).join('  ');
      return this.wrap(drawFront(front, {
        colors, selected, label, id: `front${i}`,
        title: t('result.front', { name: [name, member].filter(Boolean).join(', ') }),
        describe: (port) => portSummary(port, sw),
      }));
    }));
    const start = this.find(selected) ?? this.ports[0];
    start?.setAttribute('tabindex', '0');
    this.showKey(fronts);
    this.skipBlankPanels();
  }

  /** On small screens, 24-port models would otherwise start with bare metal. */
  skipBlankPanels() {
    for (const shelf of this.rack.children) {
      const first = shelf.querySelector('[data-port] .port-hit');
      if (!first || shelf.scrollWidth <= shelf.clientWidth) continue;
      const [a, b] = [first.getBoundingClientRect(), shelf.getBoundingClientRect()];
      if (a.right > b.right) shelf.scrollLeft += a.left - b.left - 24;
    }
  }

  /** What the sockets mean, with numbers. Each entry highlights its ports. */
  showKey(fronts) {
    const slots = fronts.flatMap((f) => [...f.down, ...f.up]);
    const ports = slots.map((s) => s.port).filter(Boolean);
    const absent = slots.length - ports.length;
    const entry = (state, ids) => el('li', {}, el('button', {
      type: 'button', class: 'key-entry', 'aria-pressed': 'false', 'data-key': state, onclick: () => this.onFilter({ type: 'state', state, ids }),
    }, svgElement(drawKeyIcon(state)), el('span', {}, t(`state.${state}`)), el('b', {}, String(ids.length))));
    const list = STATES.map((state) => [state, ports.filter((p) => p.state === state).map((p) => p.id)]);
    list.push(['trunk', ports.filter((p) => p.mode === 'trunk').map((p) => p.id)]);
    $('key').replaceChildren(...list.filter(([, ids]) => ids.length).map(([state, ids]) => entry(state, ids)),
      ...(absent ? [el('li', { class: 'key-entry is-static' }, svgElement(drawKeyIcon('unknown')), el('span', {}, t('state.absent')), el('b', {}, String(absent)))] : []));
    $('key').hidden = false;
  }

  select(id) {
    for (const node of this.ports) {
      const on = node.dataset.port === id;
      node.classList.toggle('is-selected', on);
      node.setAttribute('aria-pressed', String(on));
      if (id && this.find(id)) node.setAttribute('tabindex', on ? '0' : '-1');
    }
  }

  /** Dims everything except ids. via marks trunks that only carry a VLAN. */
  highlight(ids, via = new Set()) {
    for (const node of this.ports) {
      const id = node.dataset.port;
      node.classList.toggle('is-hit', !!ids?.has(id));
      node.classList.toggle('is-via', !!ids && !ids.has(id) && via.has(id));
      node.classList.toggle('is-dim', !!ids && !ids.has(id) && !via.has(id));
    }
    this.rack.classList.toggle('is-filtered', !!ids);
  }

  /** Brings a port into view when the front is wider than the screen. */
  reveal(id) {
    const node = this.find(id);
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
      this.onSelect(node.dataset.port);
      return;
    }
    const next = this.neighbour(node, event.key);
    if (next === undefined) return;
    event.preventDefault();
    if (!next) return;
    node.setAttribute('tabindex', '-1');
    next.setAttribute('tabindex', '0');
    next.focus({ preventScroll: false });
    this.reveal(next.dataset.port);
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
