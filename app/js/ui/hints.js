// The hints: what stands out, in three levels, each with the ports, the
// original lines, the reason and a suggested command.
import { t } from '../i18n.js';
import { LEVELS, findHints, missingForHints } from '../core/hints.js';
import { $, el } from './dom.js';

const keyOf = (hint) => (hint.vars.vlan ? `${hint.id}-${hint.vars.vlan}` : hint.id);
const title = (hint) => t(`hint.${hint.id}.title`, { ...hint.vars, n: hint.ports.length });

function hintBox(hint, sw, { onSelect, onFilter }) {
  const key = keyOf(hint);
  const care = `hint.${hint.id}.care`;
  const portButtons = hint.ports.map((id) => el('button', { type: 'button', class: 'btn btn-small', onclick: () => onSelect(id, { scroll: true }) }, id));
  return el('li', {}, el('details', { class: `hint is-${hint.level}`, id: `hint-${key}` },
    el('summary', {}, el('span', { class: 'hint-title' }, title(hint)), el('span', { class: 'hint-where' }, hint.ports.length ? t('hint.ports', { n: hint.ports.length, first: hint.ports[0] }) : t('hint.wholeSwitch'))),
    el('div', { class: 'hint-body' },
      el('p', {}, t(`hint.${hint.id}.why`, hint.vars), hint.isDefault && ` ${t('hint.default')}`),
      hint.ports.length > 0 && el('div', { class: 'hint-ports' }, portButtons,
        hint.ports.length > 1 && el('button', { type: 'button', class: 'link', 'data-key': `hint-${key}`, 'aria-pressed': 'false', onclick: () => onFilter({ type: 'state', state: `hint-${key}`, ids: hint.ports }) }, t('hint.show'))),
      el('h4', {}, t('details.lines')),
      el('ol', { class: 'code', tabindex: '0', 'aria-label': t('details.lines') }, hint.lines.map(({ n, text }) => el('li', {},
        el('span', { class: 'code-n', title: t('details.line', { n }) }, String(n)), el('code', {}, text)))),
      el('h4', {}, t('hint.command')),
      t(care) !== care && el('p', { class: 'hint-care' }, t(care)),
      hint.locks && el('p', { class: 'hint-care' }, t('hint.locks')),
      el('pre', { class: 'code hint-commands', tabindex: '0', 'aria-label': t('hint.command') }, hint.commands.join('\n')))));
}

export function showHints(sw, actions) {
  const hints = findHints(sw);
  const open = new Set([...document.querySelectorAll('.hint[open]')].map((d) => d.id));
  const missing = missingForHints(sw);
  $('hints-intro').textContent = [
    t(hints.length ? 'hints.intro' : 'hints.none'),
    missing.length > 0 && t('hints.missing', { commands: missing.map((m) => t(`hints.output.${m}`)).join(', ') }),
  ].filter(Boolean).join(' ');
  $('hints-body').replaceChildren(...LEVELS.flatMap((level) => {
    const group = hints.filter((h) => h.level === level);
    return group.length ? [el('h3', { class: `hint-level is-${level}` }, t(`level.${level}`, { n: group.length })), el('ul', { class: 'hint-list' }, group.map((h) => hintBox(h, sw, actions)))] : [];
  }));
  for (const id of open) $(id)?.setAttribute('open', '');
  return hints;
}

/** Hints about one port, for the panel with its details. */
export function portHints(hints, id) {
  const own = hints.filter((h) => h.ports.includes(id));
  if (!own.length) return null;
  return el('div', { class: 'port-hints' }, el('h4', {}, t('hints.title')), el('ul', {}, own.map((hint) => el('li', {}, el('button', {
    type: 'button', class: 'link', onclick: () => {
      const box = $(`hint-${keyOf(hint)}`);
      box.open = true;
      const summary = box.querySelector('summary');
      summary.focus({ preventScroll: true });
      summary.scrollIntoView({ block: 'center' });
    },
  }, `${t(`level.${hint.level}.one`)}: ${title(hint)}`)))));
}
