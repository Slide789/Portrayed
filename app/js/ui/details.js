// Panel with everything the text says about one port.
import { t } from '../i18n.js';
import { describePort } from '../core/describe.js';
import { formatVlanList } from '../core/vlans.js';
import { portHints } from './hints.js';
import { $, el } from './dom.js';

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

export function showDetails(port, sw, { slotMates = [], hints = [], onSelect }) {
  const box = $('details-body');
  if (!port) {
    box.replaceChildren(el('p', { class: 'quiet' }, t('details.empty')));
    return;
  }
  const facts = describePort(port, sw);
  const lines = [...port.configLines, port.statusLine, port.briefLine].filter(Boolean)
    .filter((l, i, all) => all.findIndex((o) => o.n === l.n) === i).sort((a, b) => a.n - b.n);
  box.replaceChildren(...[
    el('div', { class: 'details-head' },
      el('h3', { class: 'details-port' }, port.id, el('span', { class: 'details-long' }, port.long)),
      el('p', { class: port.description ? 'details-name' : 'details-name quiet' }, port.description ? port.description + (port.descriptionCut ? '…' : '') : t('details.noDescription'))),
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
