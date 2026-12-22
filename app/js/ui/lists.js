// The lists around the picture: VLANs, ports, other interfaces, notices and
// lines that were not understood.
import { t } from '../i18n.js';
import { isDocumented } from '../core/fronts.js';
import { $, el } from './dom.js';
import { modeText, vlanText } from './words.js';

export function showVlans(sw, colors, onFilter) {
  $('vlans-hint').textContent = t(sw.vlans.length ? 'vlans.hint' : 'vlans.none');
  $('vlan-list').replaceChildren(...sw.vlans.map((vlan) => {
    const swatch = el('span', { class: 'vlan-number' }, String(vlan.id));
    swatch.style.backgroundColor = colors.get(vlan.id);
    const counts = { access: vlan.access.length, voice: vlan.voice.length, trunks: vlan.trunks.length };
    return el('li', {}, el('button', {
      type: 'button', class: 'vlan', 'aria-pressed': 'false', 'data-vlan': vlan.id, onclick: () => onFilter({ type: 'vlan', key: `vlan-${vlan.id}`, vlan }),
    }, swatch, el('span', { class: vlan.name ? 'vlan-name' : 'vlan-name quiet' }, vlan.name ?? t('vlans.noName')), el('span', { class: 'vlan-count' }, t('vlans.ports', counts))));
  }));
}

function portTable(ports, colors, onSelect) {
  const head = ['port', 'description', 'state', 'mode', 'vlan'];
  return el('div', { class: 'table-wrap', tabindex: '0', role: 'group', 'aria-label': t('table.port') }, el('table', {},
    el('thead', {}, el('tr', {}, head.map((key) => el('th', { scope: 'col' }, t(`table.${key}`))))),
    el('tbody', {}, ports.map((port) => {
      const swatch = port.vlan && el('span', { class: 'dot', 'aria-hidden': 'true' });
      if (swatch) swatch.style.backgroundColor = colors.get(port.vlan.id);
      return el('tr', { 'data-row': port.id },
        el('th', { scope: 'row' }, el('button', { type: 'button', class: 'link', onclick: () => onSelect(port.id, { scroll: true }) }, port.id)),
        el('td', {}, port.description ?? ''), el('td', {}, t(`state.${port.state}`)), el('td', {}, modeText(port)), el('td', {}, swatch, vlanText(port)));
    }))));
}

export function showTables(sw, colors, onSelect) {
  const front = sw.ports.filter((p) => p.kind === 'front');
  const other = sw.ports.filter((p) => p.kind !== 'front');
  $('ports-title').textContent = t('table.title', { n: front.length });
  $('ports-body').replaceChildren(portTable(front, colors, onSelect));
  $('other').hidden = !other.length;
  $('other-title').textContent = t('other.title', { n: other.length });
  $('other-body').replaceChildren(el('p', { class: 'quiet' }, t('other.hint')), el('ul', { class: 'other-list' }, other.map((port) => el('li', {},
    el('button', { type: 'button', class: 'link', onclick: () => onSelect(port.id, { scroll: true }) }, port.id), ' ', port.description ?? ''))));
}

export function showUnknown(sw) {
  const { unknown, knownCount } = sw;
  $('unknown').open = unknown.length > 0 && unknown.length <= 10;
  $('unknown-title').textContent = unknown.length ? t('unknown.title', { n: unknown.length }) : t('unknown.none');
  $('unknown-body').replaceChildren(...[
    unknown.length > 0 && el('p', { class: 'quiet' }, t('unknown.hint')),
    unknown.length > 0 && el('ol', { class: 'code', tabindex: '0', 'aria-label': t('unknown.title', { n: unknown.length }) }, unknown.map(({ n, text, context }) => el('li', {},
      el('span', { class: 'code-n', title: t('details.line', { n }) }, String(n)), el('code', {}, text.trim()),
      context && el('span', { class: 'code-note' }, t('unknown.context', { context }))))),
    knownCount > 0 && el('p', { class: 'quiet' }, t('unknown.known', { n: knownCount })),
  ].filter(Boolean));
}

export function showNotices(sw, fronts, chosenModel) {
  const list = [];
  const nameless = sw.vlans.filter((v) => !v.name && v.id !== 1).length;
  if (!sw.has.status) list.push(t('notice.noStatus'));
  if (!sw.has.config) list.push(t('notice.noConfig'));
  if (nameless && !sw.has.vlans) list.push(t('notice.noNames', { n: nameless }));
  if (sw.has.config && !sw.configComplete) list.push(t('notice.incomplete'));
  if (sw.otherHosts.length) list.push(t('notice.otherHosts', { hosts: sw.otherHosts.join(', ') }));
  if (sw.ignoredCommands.length) list.push(t('notice.ignored', { commands: sw.ignoredCommands.join(', ') }));
  const misfit = fronts.find((f) => !f.modelFits);
  if (misfit) list.push(t('model.misfit', { model: misfit.model.id }));
  const unchecked = [...new Set(fronts.filter((f) => f.model && f.modelFits && !isDocumented(f.model)).map((f) => f.model.id))];
  if (unchecked.length) list.push(t('model.unchecked', { model: unchecked.join(', ') }));
  const absent = fronts.flatMap((f) => [...f.down, ...f.up]).filter((s) => !s.port).length;
  if (absent) list.push(t('model.added', { model: chosenModel || fronts.find((f) => f.model)?.model.id, n: absent }));
  $('notices').hidden = !list.length;
  $('notices').replaceChildren(...list.map((text) => el('li', {}, text)));
}
