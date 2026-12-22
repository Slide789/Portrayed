// The comparison of two states: the dialog for the older text and the list of
// changes in plain words.
import { t } from '../i18n.js';
import { ALL_VLANS, formatVlanList } from '../core/vlans.js';
import { groupChanges } from '../core/compare.js';
import { textField } from './input.js';
import { $, el } from './dom.js';
import { vlanLabel } from './words.js';

const FLAGS = new Set(['portfast', 'bpduguard', 'bpdufilter', 'rootguard', 'portSecurity', 'dhcpTrust', 'arpTrust', 'poeOff']);
const TERMS = { description: 'table.description', enabled: 'term.admin', mode: 'term.mode', vlan: 'term.vlan', voice: 'term.voice', native: 'term.native', allowed: 'term.allowed', channel: 'term.channel', speed: 'term.speed', duplex: 'csv.duplex', ip: 'term.ip', template: 'compare.template', portSecurityMax: 'compare.portSecurityMax', link: 'term.link' };
const LINKS = new Set(['connected', 'notconnect', 'disabled', 'err-disabled']);

function valueText(key, value, sw) {
  if (FLAGS.has(key)) return t(value === true ? 'compare.on' : value === false ? 'compare.off' : 'short.unset');
  if (key === 'enabled') return t(value ? 'csv.yes' : 'csv.no');
  if (value === null) return t('short.unset');
  if (key === 'mode') return ['access', 'trunk', 'routed'].includes(value) ? t(`short.${value}`) : value;
  if (key === 'vlan' || key === 'voice' || key === 'native') return vlanLabel(value, sw);
  if (key === 'allowed') return JSON.stringify(value) === JSON.stringify(ALL_VLANS) ? t('compare.all') : formatVlanList(value) || '–';
  if (key === 'channel') return `Po${value.id}${value.mode ? ` (${value.mode})` : ''}`;
  if (key === 'link') return LINKS.has(value) ? t(`state.${value}`) : value;
  if (key === 'description') return t('compare.quote', { text: value });
  return String(value);
}

/** Values that belong to only one kind of port: an access port has no list. */
const ONE_SIDED = new Set(['vlan', 'allowed', 'native']);

function itemLine(item, { before, after }) {
  const { key } = item;
  if (key === 'lines') {
    const line = (word, text) => el('li', {}, el('span', { class: 'code-when' }, t(word)), el('code', {}, text));
    return el('li', {}, t('compare.lines'), el('ul', { class: 'code', tabindex: '0', 'aria-label': t('compare.lines') },
      item.before.map((text) => line('compare.before', text)), item.after.map((text) => line('compare.now', text))));
  }
  const term = FLAGS.has(key) ? t(`protect.${key}`) : t(TERMS[key]);
  if (item.added) {
    return el('li', {}, t('compare.vlanList', { term, added: item.added.length && formatVlanList(item.added), removed: item.removed.length && formatVlanList(item.removed) }));
  }
  const old = valueText(key, item.before, before);
  const now = valueText(key, item.after, after);
  if (ONE_SIDED.has(key) && item.before === null) return el('li', {}, t('compare.onlyNow', { term, now }));
  if (ONE_SIDED.has(key) && item.after === null) return el('li', {}, t('compare.onlyBefore', { term, old }));
  return el('li', {}, t('compare.item', { term, old, now }));
}

/** pair: { before, after, result }, one of the switches can be missing. */
export function showChanges(pair, { showing, onSelect }) {
  $('changes').hidden = !pair;
  if (!pair) return;
  for (const side of ['before', 'after']) $(`show-${side}`).setAttribute('aria-pressed', String(showing === side));
  const { result } = pair;
  const notes = [];
  const blocks = [];
  $('changes-mark').hidden = !result?.ports.some((p) => p.kind !== 'link');
  if (!result) {
    $('changes-summary').textContent = t(pair.before ? 'compare.onlyInBefore' : 'compare.onlyInAfter');
    $('changes-body').replaceChildren();
    return;
  }
  const changed = result.ports.filter((p) => p.kind !== 'link');
  const linkOnly = result.ports.filter((p) => p.kind === 'link');
  $('changes-summary').textContent = [t('compare.summary', { ports: changed.length, vlans: result.vlans.length }), t('compare.scope')].join(' ');
  if (result.hostname) notes.push(t('compare.hostname', result.hostname));
  if (result.incomplete) notes.push(t('compare.incomplete'));
  if (result.noConfig) notes.push(t('compare.noConfig'));
  if (notes.length) blocks.push(el('ul', { class: 'notices' }, notes.map((text) => el('li', {}, text))));

  const list = (ports) => el('ul', { class: 'change-list' }, groupChanges(ports).map(({ kind, items, ids }) => el('li', { class: 'change' },
    el('div', { class: 'hint-ports' }, ids.map((id) => el('button', { type: 'button', class: 'btn btn-small', onclick: () => onSelect(id, { scroll: true }) }, id))),
    kind === 'added' || kind === 'removed' ? el('p', {}, t(`compare.${kind}`)) : el('ul', {}, items.map((item) => itemLine(item, pair))))));
  if (changed.length) blocks.push(list(changed));
  if (result.vlans.length) {
    blocks.push(el('h3', {}, t('vlans.title')), el('ul', { class: 'change-vlans' }, result.vlans.map((v) => el('li', {}, t(`compare.vlan.${v.kind}`, {
      id: v.id, before: v.before, after: v.after, name: v.before ?? v.after ?? null,
    })))));
  }
  if (linkOnly.length) {
    blocks.push(el('details', { class: 'change-links' }, el('summary', {}, t('compare.linkOnly', { n: linkOnly.length })), el('p', { class: 'quiet' }, t('compare.linkHint')), list(linkOnly)));
  }
  $('changes-body').replaceChildren(...blocks);
}

/** onText(text) returns false if the text contains no ports. */
export function setupCompare({ onText, onShow, onEnd, onMark, isExample }) {
  const field = textField({
    field: 'before', form: 'compare-form', file: 'before-file', openFile: 'before-open', error: 'before-error',
    onText: (text) => {
      if (!onText(text)) return false;
      $('compare').close();
      return true;
    },
  });
  $('compare-open').addEventListener('click', () => {
    $('before-example').hidden = !isExample();
    $('compare').showModal();
  });
  $('compare-close').addEventListener('click', () => $('compare').close());
  $('before-example').addEventListener('click', () => field.example('office-before'));
  $('show-before').addEventListener('click', () => onShow('before'));
  $('show-after').addEventListener('click', () => onShow('after'));
  $('changes-mark').addEventListener('click', onMark);
  $('compare-end').addEventListener('click', onEnd);
  return field;
}
