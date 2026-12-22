// portrayed: application entry point. Holds the state and connects the text
// field, the picture and the lists.
import { analyze, portsOfVlan, searchPorts } from './core/model.js';
import { layoutFronts } from './core/layout.js';
import { vlanColors } from './core/colors.js';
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
  sw: null, // the analysed switch, already redacted
  fronts: [],
  hints: [],
  colors: new Map(),
  model: '', // chosen by hand, '' = from the text
  selected: null, // port ID
  filter: null, // { type: 'vlan' | 'state' | 'search', ... }
};

const view = new SwitchView({ onSelect: (id) => selectPort(id), onFilter: toggleFilter });

/* ------------------------------------------------------------- drawing -- */

function useText(text) {
  const sw = analyze(text);
  if (sw.isEmpty) return false;
  Object.assign(state, { sw, selected: null, filter: null });
  $('search').value = '';
  render();
  showInput(false);
  const name = sw.hostname ?? t('result.unnamed');
  announce(t('result.ready', { name, ports: sw.ports.filter((p) => p.kind === 'front').length }));
  $('switch-name').focus({ preventScroll: true });
  scrollTo({ top: 0 });
  return true;
}

function render() {
  const { sw } = state;
  document.body.classList.toggle('has-switch', !!sw);
  $('result').hidden = !sw;
  $('switch-tools').hidden = !sw;
  $('notices').hidden = true;
  $('switch-name').textContent = sw ? sw.hostname ?? t('result.unnamed') : t('app.tagline');
  $('switch-facts').textContent = sw ? [sw.software && t('result.software', { version: sw.software }), sw.uptime && t('result.uptime', { uptime: sw.uptime })].filter(Boolean).join(', ') : '';
  if (!sw) {
    view.showBlank();
    return;
  }
  state.fronts = layoutFronts(sw, { model: state.model || null });
  state.colors = vlanColors(sw.vlans);
  view.show(sw, state.fronts, state.colors, state.selected);
  showModels();
  showNotices(sw, state.fronts, state.model);
  showVlans(sw, state.colors, toggleFilter);
  showTables(sw, state.colors, selectPort);
  showUnknown(sw);
  state.hints = showHints(sw, { onSelect: selectPort, onFilter: toggleFilter });
  renderDetails();
  applyFilter();
}

function showModels() {
  // Which model the text names, regardless of the choice.
  const found = [...new Set(layoutFronts(state.sw).map((f) => f.model?.id).filter(Boolean))];
  const families = Map.groupBy ? Map.groupBy(MODELS, (m) => m.family) : MODELS.reduce((map, m) => map.set(m.family, [...(map.get(m.family) ?? []), m]), new Map());
  $('model').replaceChildren(
    el('option', { value: '' }, found.length ? t('model.autoFound', { model: found.join(', ') }) : t('model.none')),
    ...[...families].map(([family, models]) => el('optgroup', { label: family }, models.map((m) => el('option', { value: m.id }, m.id)))));
  $('model').value = state.model;
}

$('model').addEventListener('change', () => {
  state.model = $('model').value;
  render();
});

/* ----------------------------------------------------------- selection -- */

function renderDetails() {
  const port = state.sw.ports.find((p) => p.id === state.selected) ?? null;
  const slot = state.fronts.flatMap((f) => [...f.down, ...f.up]).find((s) => s.port && [s.port, ...s.others].includes(port));
  const slotMates = slot ? [slot.port, ...slot.others].filter((p) => p !== port) : [];
  showDetails(port, state.sw, { slotMates, hints: state.hints, onSelect: selectPort });
  view.select(slot?.port.id ?? null);
}

function selectPort(id, { scroll = false } = {}) {
  state.selected = id === state.selected && !scroll ? null : id;
  renderDetails();
  if (!state.selected) return;
  view.reveal(id);
  if (scroll) {
    $('details').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    $('details').focus({ preventScroll: true });
  }
}

/* -------------------------------------------------------- highlighting -- */

const sameFilter = (a, b) => a && b && a.type === b.type && a.state === b.state && a.vlan?.id === b.vlan?.id;

function toggleFilter(filter) {
  if (filter.type !== 'search') $('search').value = '';
  state.filter = sameFilter(state.filter, filter) && filter.type !== 'search' ? null : filter;
  applyFilter();
}

function applyFilter() {
  const { filter, sw } = state;
  let message = '';
  if (!filter) view.highlight(null);
  else if (filter.type === 'vlan') {
    const { access, voice, trunks } = portsOfVlan(filter.vlan);
    view.highlight(new Set([...access, ...voice]), trunks);
    message = t('filter.vlan', { vlan: filter.vlan, access: access.size, voice: voice.size, trunks: trunks.size });
  } else {
    const ids = new Set(filter.type === 'state' ? filter.ids : searchPorts(sw, filter.query).map((p) => p.id));
    view.highlight(ids);
    message = t('filter.found', { n: ids.size });
  }
  $('filter-text').textContent = message;
  $('filter-clear').hidden = !filter;
  for (const b of document.querySelectorAll('[data-vlan]')) b.setAttribute('aria-pressed', String(filter?.type === 'vlan' && String(filter.vlan.id) === b.dataset.vlan));
  for (const b of document.querySelectorAll('[data-key]')) b.setAttribute('aria-pressed', String(filter?.type === 'state' && filter.state === b.dataset.key));
}

$('search').addEventListener('input', () => {
  const query = $('search').value;
  state.filter = query.trim() ? { type: 'search', query } : null;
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
  $('input-cancel').hidden = !state.sw;
  $('edit-text').setAttribute('aria-expanded', String(open));
}

setupInput({ onText: useText });
setupExport(() => ({ sw: state.sw, model: state.model }));
$('edit-text').addEventListener('click', () => {
  showInput($('input').hidden);
  if (!$('input').hidden) $('source').focus();
});
$('input-cancel').addEventListener('click', () => {
  showInput(false);
  $('edit-text').focus();
});
$('start-over').addEventListener('click', () => {
  Object.assign(state, { sw: null, fronts: [], selected: null, filter: null, model: '' });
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
