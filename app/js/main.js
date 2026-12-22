// portrayed: application entry point. Holds the state and connects the text
// field, the picture and the lists.
import { analyzeAll, portsOfVlan, searchPorts } from './core/model.js';
import { layoutFronts } from './core/layout.js';
import { vlanColors } from './core/colors.js';
import { mergeVlans } from './core/vlans.js';
import { MODELS } from './core/models.js';
import { detectLanguage, getLanguage, onLanguageChange, setLanguage, t } from './i18n.js';
import { setupThemeSwitch } from './ui/theme.js';
import { announce, toast } from './ui/announce.js';
import { setupInput, showError } from './ui/input.js';
import { setupExport } from './ui/export.js';
import { SwitchView } from './ui/switch-view.js';
import { showDetails } from './ui/details.js';
import { showNotices, showTables, showUnknown, showVlans } from './ui/lists.js';
import { showHints } from './ui/hints.js';
import { $, el } from './ui/dom.js';

const state = {
  switches: [], // the analysed switches, already redacted
  units: [], // [{ sw, fronts }], what the picture shows
  active: 0, // the switch that the lists below the picture are about
  hints: [],
  colors: new Map(),
  models: new Map(), // chosen by hand: host name -> model
  selected: null, // port ID on the active switch
  filter: null, // { type: 'vlan' | 'state' | 'hint' | 'search', key, ... }
};
const activeSwitch = () => state.switches[state.active] ?? null;
const chosenModel = (sw) => state.models.get(sw.hostname) ?? '';

const view = new SwitchView({ onSelect: selectPort, onFilter: toggleFilter, onActivate: activate });

/* ------------------------------------------------------------- drawing -- */

function useText(text) {
  const switches = analyzeAll(text);
  if (switches[0].isEmpty) return false;
  Object.assign(state, { switches, active: 0, selected: null, filter: null });
  $('search').value = '';
  render();
  showInput(false);
  const names = switches.map((sw) => sw.hostname ?? t('result.unnamed'));
  const ports = switches.flatMap((sw) => sw.ports).filter((p) => p.kind === 'front').length;
  announce(t('result.ready', { name: names.join(', '), ports, n: names.length }));
  $('switch-name').focus({ preventScroll: true });
  scrollTo({ top: 0 });
  return true;
}

function render() {
  const sw = activeSwitch();
  document.body.classList.toggle('has-switch', !!sw);
  $('result').hidden = !sw;
  $('switch-tools').hidden = !sw;
  $('notices').hidden = true;
  if (!sw) {
    $('switch-name').textContent = t('app.tagline');
    $('switch-facts').textContent = '';
    view.showBlank();
    return;
  }
  state.units = state.switches.map((one) => ({ sw: one, fronts: layoutFronts(one, { model: chosenModel(one) || null }) }));
  state.colors = vlanColors(mergeVlans(state.switches));
  view.show(state.units, state.colors);
  renderActive();
  applyFilter();
}

/** Everything around the picture, for the active switch. */
function renderActive() {
  const sw = activeSwitch();
  const { fronts } = state.units[state.active];
  $('switch-name').textContent = sw.hostname ?? t('result.unnamed');
  $('switch-facts').textContent = [sw.software && t('result.software', { version: sw.software }), sw.uptime && t('result.uptime', { uptime: sw.uptime })].filter(Boolean).join(', ');
  showModels();
  showNotices(sw, fronts, chosenModel(sw));
  showVlans(sw, state.colors, toggleFilter);
  showTables(sw, state.colors, selectPort);
  showUnknown(sw);
  state.hints = showHints(sw, { onSelect: selectPort, onFilter: toggleFilter });
  renderDetails();
  view.activate(state.active);
}

function activate(unit) {
  if (unit === state.active) return;
  Object.assign(state, { active: unit, selected: null });
  // A hint is about one switch only.
  if (state.filter?.type === 'hint') state.filter = null;
  renderActive();
  applyFilter();
}

function showModels() {
  const sw = activeSwitch();
  // Which model the text names, regardless of the choice.
  const found = [...new Set(layoutFronts(sw).map((f) => f.model?.id).filter(Boolean))];
  const families = Map.groupBy ? Map.groupBy(MODELS, (m) => m.family) : MODELS.reduce((map, m) => map.set(m.family, [...(map.get(m.family) ?? []), m]), new Map());
  $('model').replaceChildren(
    el('option', { value: '' }, found.length ? t('model.autoFound', { model: found.join(', ') }) : t('model.none')),
    ...[...families].map(([family, models]) => el('optgroup', { label: family }, models.map((m) => el('option', { value: m.id }, m.id)))));
  $('model').value = chosenModel(sw);
}

$('model').addEventListener('change', () => {
  state.models.set(activeSwitch().hostname, $('model').value);
  render();
});

/* ----------------------------------------------------------- selection -- */

function renderDetails() {
  const sw = activeSwitch();
  const port = sw.ports.find((p) => p.id === state.selected) ?? null;
  const slot = state.units[state.active].fronts.flatMap((f) => [...f.down, ...f.up]).find((s) => s.port && [s.port, ...s.others].includes(port));
  const slotMates = slot ? [slot.port, ...slot.others].filter((p) => p !== port) : [];
  showDetails(port, sw, { slotMates, hints: state.hints, onSelect: selectPort });
  view.select(state.active, slot?.port.id ?? null);
}

function selectPort(id, { scroll = false, unit = state.active } = {}) {
  activate(unit);
  state.selected = id === state.selected && !scroll ? null : id;
  renderDetails();
  if (!state.selected) return;
  view.reveal(state.active, id);
  if (scroll) {
    $('details').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    $('details').focus({ preventScroll: true });
  }
}

/* -------------------------------------------------------- highlighting -- */

function toggleFilter(filter) {
  $('search').value = '';
  state.filter = state.filter?.key === filter.key ? null : filter;
  applyFilter();
}

/** Which ports of one switch match: { ids, via }. */
function matchOf(filter, sw) {
  if (filter.type === 'vlan') {
    const own = sw.vlans.find((v) => v.id === filter.vlan.id);
    if (!own) return { ids: new Set(), via: new Set() };
    const { access, voice, trunks } = portsOfVlan(own);
    return { ids: new Set([...access, ...voice]), via: trunks, access, voice };
  }
  if (filter.type === 'search') return { ids: new Set(searchPorts(sw, filter.query).map((p) => p.id)) };
  if (filter.type === 'hint') return { ids: new Set(sw === activeSwitch() ? filter.ids : []) };
  return { ids: new Set(sw.ports.filter((p) => p.kind === 'front' && (filter.key === 'trunk' ? p.mode === 'trunk' : p.state === filter.key)).map((p) => p.id)) };
}

function applyFilter() {
  const { filter } = state;
  const matches = filter && state.switches.map((sw) => matchOf(filter, sw));
  const total = (key) => matches.reduce((sum, m) => sum + (m[key]?.size ?? 0), 0);
  let message = '';
  if (filter?.type === 'vlan') message = t('filter.vlan', { vlan: filter.vlan, access: total('access'), voice: total('voice'), trunks: total('via') });
  else if (filter) message = t('filter.found', { n: total('ids') });
  view.highlight(matches);
  $('filter-text').textContent = message;
  $('filter-clear').hidden = !filter;
  for (const b of document.querySelectorAll('[data-vlan]')) b.setAttribute('aria-pressed', String(filter?.key === `vlan-${b.dataset.vlan}`));
  for (const b of document.querySelectorAll('[data-key]')) b.setAttribute('aria-pressed', String(filter?.key === b.dataset.key));
}

$('search').addEventListener('input', () => {
  const query = $('search').value;
  state.filter = query.trim() ? { type: 'search', key: 'search', query } : null;
  applyFilter();
});
$('filter-clear').addEventListener('click', () => {
  state.filter = null;
  $('search').value = '';
  applyFilter();
  $('search').focus();
});

/* --------------------------------------------------------------- input -- */

function showInput(open) {
  $('input').hidden = !open;
  $('input-cancel').hidden = !activeSwitch();
  $('edit-text').setAttribute('aria-expanded', String(open));
}

setupInput({ onText: useText });
setupExport(() => ({ switches: state.switches, models: state.switches.map(chosenModel) }));
$('edit-text').addEventListener('click', () => {
  showInput($('input').hidden);
  if (!$('input').hidden) $('source').focus();
});
$('input-cancel').addEventListener('click', () => {
  showInput(false);
  $('edit-text').focus();
});
$('start-over').addEventListener('click', () => {
  Object.assign(state, { switches: [], units: [], active: 0, selected: null, filter: null, models: new Map() });
  $('source').value = '';
  showError('');
  render();
  showInput(true);
  $('source').focus();
});

/* ---------------------------------------------------------------- page -- */

$('lang-toggle').addEventListener('click', () => setLanguage(getLanguage() === 'de' ? 'en' : 'de'));
for (const button of document.querySelectorAll('[data-privacy]')) button.addEventListener('click', () => $('privacy').showModal());
$('privacy-close').addEventListener('click', () => $('privacy').close());
onLanguageChange(() => {
  document.title = t('app.title');
  showError('');
  render();
});
setupThemeSwitch();
setLanguage(detectLanguage(), { save: false });
showInput(true);

/* ------------------------------------------------------------- offline -- */

// Skipped on localhost so that changes show up at once; "?sw" turns it on.
if ('serviceWorker' in navigator && (location.hostname !== 'localhost' || new URLSearchParams(location.search).has('sw'))) {
  // An update reloads the page, and pasted text does not survive that, so it
  // only happens after a click.
  const offer = (worker) => toast(t('app.update'), { action: t('app.reload'), duration: 0, onAction: () => worker.postMessage('skipWaiting') });
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js').then((registration) => {
    if (registration.waiting && hadController) offer(registration.waiting);
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) offer(worker);
      });
    });
  }).catch(() => {});
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });
}
