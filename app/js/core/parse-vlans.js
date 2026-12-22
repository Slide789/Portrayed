// "show vlan brief": VLAN numbers, names and the access ports in them.
// Trunks do not appear in this table.
import { parsePortName } from './ports.js';
import { parseVlanId } from './vlans.js';

const ROW = /^(\d{1,4})\s+(\S.*?)\s+(active|suspended|act\/\w+|sus\/\w+)(?:\s+(.*))?$/;

function parsePorts(text) {
  const ports = [];
  for (const part of text.split(/[,\s]+/).filter(Boolean)) {
    const port = parsePortName(part);
    if (!port) return null;
    ports.push(port);
  }
  return ports;
}

export function parseVlans(lines) {
  const rows = [];
  const unknown = [];
  let current = null;
  for (const { n, text } of lines) {
    if (!text.trim() || /^[-\s]+$/.test(text) || /^VLAN\s+Name\s+Status/i.test(text)) continue;
    // "show vlan" without "brief" continues with other tables.
    if (/^(?:VLAN\s+Type\s+SAID|Remote SPAN|Primary\s+Secondary)/i.test(text)) break;
    const m = ROW.exec(text);
    const id = m && parseVlanId(m[1]);
    if (id) {
      const ports = parsePorts(m[4] ?? '');
      if (!ports) unknown.push({ n, text });
      current = { n, text, id, name: m[2], state: m[3], ports: (ports ?? []).map((port) => ({ port, n, text })) };
      rows.push(current);
      continue;
    }
    // Further ports of the VLAN above.
    const more = current && /^\s/.test(text) && parsePorts(text.trim());
    if (more) current.ports.push(...more.map((port) => ({ port, n, text })));
    else unknown.push({ n, text });
  }
  return { rows, unknown };
}
