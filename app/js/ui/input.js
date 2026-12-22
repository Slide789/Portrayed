// The text field: pasting, opening files, dropping files, examples. Secrets
// are replaced before the text reaches the field.
import { t } from '../i18n.js';
import { redactText } from '../core/model.js';
import { announce, toast } from './announce.js';
import { $ } from './dom.js';

const MAX_BYTES = 5 * 1024 * 1024;
const COMMANDS = ['show running-config', 'show interfaces status', 'show vlan brief', 'show version'];

const countRedacted = (text) => text.split('<redacted').length - 1;

/**
 * A field for switch output with its form, file button and error line, all
 * given by ID. onText(text) returns false if the text contains no ports.
 */
export function textField({ field: fieldId, form, file, openFile, error, onText }) {
  const field = $(fieldId);
  const showError = (message) => {
    $(error).textContent = message;
    $(error).hidden = !message;
    if (message) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
  };

  const reportSecrets = (before, after) => {
    if (countRedacted(after) > countRedacted(before)) toast(t('input.secretsRemoved'));
  };

  const submit = () => {
    const before = field.value;
    // Covers text that was typed, or a secret that was pasted in two pieces.
    field.value = redactText(before);
    reportSecrets(before, field.value);
    if (!field.value.trim()) {
      showError(t('input.empty'));
      return;
    }
    if (onText(field.value)) showError('');
    else showError(t('input.nothing'));
  };

  field.addEventListener('paste', (event) => {
    const pasted = event.clipboardData?.getData('text/plain');
    if (!pasted) return;
    event.preventDefault();
    if (pasted.length > MAX_BYTES) {
      showError(t('input.tooBig'));
      return;
    }
    const clean = redactText(pasted);
    field.setRangeText(clean, field.selectionStart, field.selectionEnd, 'end');
    reportSecrets(pasted, clean);
    submit();
  });
  field.addEventListener('input', () => showError(''));
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) submit();
  });
  $(form).addEventListener('submit', (event) => {
    event.preventDefault();
    submit();
  });

  const load = (text) => {
    field.value = redactText(text);
    reportSecrets(text, field.value);
    submit();
  };

  const readFiles = async (files) => {
    if (!files.length) return;
    if (files.reduce((sum, f) => sum + f.size, 0) > MAX_BYTES) {
      showError(t('input.tooBig'));
      return;
    }
    try {
      load((await Promise.all(files.map(readFile))).join('\n'));
    } catch {
      showError(t('input.unreadable'));
    }
  };
  $(file).addEventListener('change', (event) => {
    readFiles([...event.target.files]);
    event.target.value = '';
  });
  $(openFile).addEventListener('click', () => $(file).click());

  const example = async (name) => {
    try {
      const response = await fetch(`./examples/${name}.txt`);
      if (!response.ok) throw new Error(String(response.status));
      load(await response.text());
    } catch {
      showError(t('input.exampleFailed'));
    }
  };
  return { showError, readFiles, example };
}

/** The main field. dropTarget() names the field that gets dropped files. */
export function setupInput({ onText, dropTarget }) {
  const main = textField({ field: 'source', form: 'input-form', file: 'file', openFile: 'open-file', error: 'input-error', onText });

  // Files can be dropped anywhere on the page.
  let depth = 0;
  const hasFiles = (event) => event.dataTransfer?.types.includes('Files');
  addEventListener('dragenter', (event) => { if (hasFiles(event)) { depth++; document.body.classList.add('is-dragging'); } });
  addEventListener('dragleave', (event) => { if (hasFiles(event) && --depth <= 0) { depth = 0; document.body.classList.remove('is-dragging'); } });
  addEventListener('dragover', (event) => { if (hasFiles(event)) event.preventDefault(); });
  addEventListener('drop', (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    depth = 0;
    document.body.classList.remove('is-dragging');
    (dropTarget() ?? main).readFiles([...event.dataTransfer.files]);
  });

  for (const button of document.querySelectorAll('[data-example]')) button.addEventListener('click', () => main.example(button.dataset.example));

  $('copy-commands').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(`terminal length 0\n${COMMANDS.join('\n')}\n`);
      toast(t('input.copied'));
      announce(t('input.copied'));
    } catch { /* No permission: the commands are on the page to copy by hand. */ }
  });
}

/** Text files from Windows tools are often UTF-16 or Windows-1252. */
async function readFile(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

export function showError(message) {
  const box = $('input-error');
  box.textContent = message;
  box.hidden = !message;
  $('source').setAttribute('aria-invalid', String(!!message));
}
