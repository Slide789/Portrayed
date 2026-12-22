// "show interfaces status": one line per port with its state right now.
import { parsePortName } from './ports.js';

const STATES = 'connected|notconnect|disabled|err-disabled|inactive|suspended|monitoring|faulty|down|up';
const TAIL = String.raw`\s+(trunk|routed|unassigned|\d+(?:\/\d+)?|--)\s+(\S+)\s+(\S+)(?:\s+(.*))?$`;
const AT_COLUMN = new RegExp(`^(${STATES})${TAIL}`, 'i');
// The name column may contain any words, so the last fitting state wins.
const ANYWHERE = new RegExp(`^\\S+\\s+(?:(.*)\\s)?(${STATES})${TAIL}`, 'i');
const REASON = /^\S+\s+(?:(.*)\s)?(err-disabled)\s+([a-z][\w-]*)(?:\s+[\d,-]+)?$/i;

/** Splits a row into its columns. Null if it is not a port row. */
function parseRow(text, nameColumn, statusColumn) {
  // Prefer the column positions of the header; fall back to the pattern when
  // the spaces were changed on the way (chat, mail, wiki).
  let m = statusColumn > 0 && /\s/.test(text[statusColumn - 1] ?? '') && AT_COLUMN.exec(text.slice(statusColumn));
  if (m) {
    const [, state, vlan, duplex, speed, media] = m;
    return { name: text.slice(nameColumn, statusColumn), state, vlan, duplex, speed, media };
  }
  if ((m = ANYWHERE.exec(text))) {
    const [, name, state, vlan, duplex, speed, media] = m;
    return { name, state, vlan, duplex, speed, media };
  }
  if ((m = REASON.exec(text))) return { name: m[1], state: m[2], reason: m[3] };
  return null;
}

export function parseStatus(lines) {
  const rows = [];
  const unknown = [];
  let nameColumn = -1;
  let statusColumn = -1;
  for (const { n, text } of lines) {
    if (!text.trim() || /^[-\s]+$/.test(text)) continue;
    const header = /^Port\s+Name\s+Status\s/i.exec(text);
    if (header) {
      nameColumn = text.search(/Name/i);
      statusColumn = text.search(/Status/i);
      continue;
    }
    const row = parseRow(text, nameColumn, statusColumn);
    const port = row && parsePortName(text.split(/\s/)[0]);
    if (!port) {
      unknown.push({ n, text });
      continue;
    }
    rows.push({
      n,
      text,
      port,
      name: (row.name ?? '').trim(),
      state: row.state.toLowerCase(),
      vlan: row.vlan?.toLowerCase() ?? null,
      duplex: row.duplex ?? null,
      speed: row.speed ?? null,
      media: row.media?.trim() || null,
      reason: row.reason ?? null,
    });
  }
  return { rows, unknown };
}
