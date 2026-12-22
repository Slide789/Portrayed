// Text field with a list below it: type a part of the model name, then choose
// with the arrow keys or the pointer. Follows the ARIA combobox pattern.
import { searchModels } from '../core/model-search.js';
import { onLanguageChange, t } from '../i18n.js';
import { announce } from './announce.js';
import { $, el } from './dom.js';

/** Returns show(id, autoText): id is '' while the text decides. */
export function setupModelPicker(onChoose) {
  const field = $('model');
  const list = $('model-list');
  let chosen = '';
  let autoText = '';
  let options = [];
  let active = -1;

  const isOpen = () => !list.hidden;
  const label = (id) => id || autoText;

  function mark(index) {
    options[active]?.classList.remove('is-active');
    active = index;
    const option = options[active];
    if (!option) return field.removeAttribute('aria-activedescendant');
    option.classList.add('is-active');
    field.setAttribute('aria-activedescendant', option.id);
    // Only the list scrolls, never the page.
    const top = option.offsetTop;
    if (top < list.scrollTop + 32) list.scrollTop = top - 32;
    else if (top + option.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + option.offsetHeight - list.clientHeight;
  }

  function fill(query) {
    options = [];
    active = -1;
    const option = (id) => {
      const node = el('li', { role: 'option', id: `model-option-${options.length}`, 'data-model': id, 'aria-selected': String(id === chosen) }, label(id));
      options.push(node);
      return node;
    };
    const models = searchModels(query);
    const families = new Map();
    for (const model of models) families.set(model.family, [...(families.get(model.family) ?? []), model]);
    list.replaceChildren(
      ...(query ? [] : [option('')]),
      ...[...families].map(([family, members], i) => el('ul', { role: 'group', 'aria-labelledby': `model-family-${i}` },
        el('li', { role: 'presentation', class: 'family', id: `model-family-${i}` }, family), members.map((m) => option(m.id)))),
      ...(models.length ? [] : [el('li', { role: 'presentation', class: 'none' }, t('model.noMatch'))]));
    list.scrollTop = 0;
    if (query) {
      if (options.length) mark(0);
      announce(models.length ? t('model.matches', { n: models.length }) : t('model.noMatch'));
    } else mark(options.findIndex((node) => node.dataset.model === chosen));
  }

  function open(query = '') {
    // An empty field shows the placeholder, which says that one can search.
    if (!query) field.value = '';
    list.hidden = false;
    field.setAttribute('aria-expanded', 'true');
    fill(query);
  }

  function close() {
    list.hidden = true;
    field.setAttribute('aria-expanded', 'false');
    field.removeAttribute('aria-activedescendant');
    field.value = label(chosen);
  }

  function choose(option) {
    const { model } = option.dataset;
    const changed = model !== chosen;
    chosen = model;
    close();
    if (changed) onChoose(model);
  }

  field.addEventListener('click', () => {
    if (!isOpen()) open();
  });
  field.addEventListener('focus', () => field.select());
  field.addEventListener('input', () => open(field.value.trim()));
  field.addEventListener('blur', close);
  field.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    const last = options.length - 1;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen()) open();
      else if (event.key === 'ArrowDown') mark(active >= last ? 0 : active + 1);
      else mark(active <= 0 ? last : active - 1);
    } else if (event.key === 'Enter' && isOpen()) {
      event.preventDefault();
      if (options[active]) choose(options[active]);
    } else if (event.key === 'Escape' && isOpen()) {
      event.preventDefault();
      close();
      field.select();
    }
  });
  // Keeps the focus in the field, so that it is not closed before the click.
  list.addEventListener('mousedown', (event) => event.preventDefault());
  list.addEventListener('click', (event) => {
    const option = event.target.closest('[role=option]');
    if (option) choose(option);
  });
  onLanguageChange(() => { if (isOpen()) close(); });

  return function show(id, text) {
    chosen = id;
    autoText = text;
    if (!isOpen()) field.value = label(id);
  };
}
