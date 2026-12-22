// The port list as CSV.
import { formatVlanList } from './vlans.js';
import { readSpeed } from './describe.js';

/**
 * One quoted cell. Spreadsheets run cells that start with = + - or @ as a
 * formula, and a port description is free text, so an apostrophe goes first.
 */
export function csvCell(value) {
  let text = String(value ?? '').replace(/[\u0000-\u0008\u000A-\u001F\u007F]+/g, ' ');
  if (/^[\s\u00A0]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/.test(text) || text.startsWith('\t')) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export const CSV_COLUMNS = ['switch', 'port', 'long', 'description', 'link', 'enabled', 'mode', 'vlan', 'vlanName', 'voice', 'allowed', 'native', 'channel', 'speed', 'duplex', 'ip'];

/**
 * words: { column(key), state(key), mode(port), yes, no, unknown, name }.
 * Values that are not in the text are written as "unknown", never left out
 * silently. Columns that make no sense for a port stay empty.
 */
export function portsCsv(switches, words, { separator = ',' } = {}) {
  const rows = [switches].flat().flatMap((sw) => portRows(sw, words));
  const lines = [CSV_COLUMNS.map((c) => csvCell(words.column(c))), ...rows.map((row) => CSV_COLUMNS.map((c) => csvCell(row[c])))];
  // The mark at the start tells Excel that the file is UTF-8.
  return `\uFEFF${lines.map((cells) => cells.join(separator)).join('\r\n')}\r\n`;
}

function portRows(sw, words) {
  const names = new Map(sw.vlans.map((v) => [v.id, v.name]));
  // The sockets on the front first, like on the page.
  const ports = [...sw.ports.filter((p) => p.kind === 'front'), ...sw.ports.filter((p) => p.kind !== 'front')];
  return ports.map((port) => {
    const layer2 = port.kind === 'front' || port.kind === 'port-channel';
    const trunk = port.mode === 'trunk';
    const access = layer2 && !trunk && port.mode !== 'routed';
    const speed = readSpeed(port.speed);
    return {
      switch: sw.hostname ?? words.name,
      port: port.id,
      long: port.long,
      description: port.description,
      link: words.state(port.state),
      enabled: port.shutdown === null ? words.unknown : port.shutdown ? words.no : words.yes,
      mode: layer2 ? words.mode(port) : '',
      vlan: access ? port.vlan?.id ?? words.unknown : '',
      vlanName: access && port.vlan ? names.get(port.vlan.id) : '',
      voice: access ? port.voiceVlan : '',
      // "1-12" alone would be turned into a date.
      allowed: trunk ? (port.allowedVlans ? `VLAN ${formatVlanList(port.allowedVlans) || '–'}` : words.unknown) : '',
      native: trunk ? port.nativeVlan?.id ?? words.unknown : '',
      channel: port.channel ? `Po${port.channel.id}` : '',
      speed: speed ? `${speed.value} ${speed.unit}` : '',
      duplex: /half|full/.exec(port.duplex ?? '')?.[0],
      ip: port.ip,
    };
  });
}

/** A file name that every system accepts. */
export function fileName(name, suffix) {
  const safe = String(name ?? '').normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/^[.-]+|[.-]+$/g, '').slice(0, 60);
  return `${safe || 'switch'}-${suffix}`;
}
