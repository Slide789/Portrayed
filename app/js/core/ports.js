// Interface names: "GigabitEthernet1/0/1", "Gi1/0/1" and "gi 1/0/1" are the
// same port. Every port gets one short ID, for example "Gi1/0/1".

// [short, long]. Order matters: the first type that starts with the typed
// letters wins, so "te" is TenGigabitEthernet and "t" is ambiguous (rejected).
const PHYSICAL = [
  ['Fa', 'FastEthernet'],
  ['Gi', 'GigabitEthernet'],
  ['Tw', 'TwoGigabitEthernet'],
  ['Fi', 'FiveGigabitEthernet'],
  ['Te', 'TenGigabitEthernet'],
  ['Twe', 'TwentyFiveGigE'],
  ['Fo', 'FortyGigabitEthernet'],
  ['Fif', 'FiftyGigE'],
  ['Hu', 'HundredGigE'],
  ['Fou', 'FourHundredGigE'],
  ['Et', 'Ethernet'],
  ['Ap', 'AppGigabitEthernet'],
];
const VIRTUAL = [
  ['Po', 'Port-channel'],
  ['Vl', 'Vlan'],
  ['Lo', 'Loopback'],
  ['Tu', 'Tunnel'],
  ['Bl', 'Bluetooth'],
];
const TYPES = [...PHYSICAL, ...VIRTUAL];
// Other spellings seen in real output.
const ALIASES = { TwentyFiveGigabitEthernet: 'Twe', HundredGigabitEthernet: 'Hu', Tf: 'Twe', Eth: 'Et' };
const LONG = Object.fromEntries(TYPES);

function findType(typed) {
  const t = typed.toLowerCase();
  for (const [name, short] of Object.entries(ALIASES)) if (name.toLowerCase() === t) return short;
  const exact = TYPES.find(([short]) => short.toLowerCase() === t);
  if (exact) return exact[0];
  if (t.length < 2) return null;
  const hits = TYPES.filter(([, long]) => long.toLowerCase().startsWith(t));
  return hits.length === 1 ? hits[0][0] : null;
}

/**
 * Splits an interface name into its parts. Returns null if it is not one.
 * Numbers mean switch/module/port (Gi1/0/1) or module/port (Fa0/1).
 */
export function parsePortName(text) {
  const m = /^([A-Za-z][A-Za-z-]*?)\s*(\d+(?:\/\d+)*)(\.\d+)?$/.exec(String(text).trim());
  if (!m) return null;
  const type = findType(m[1]);
  if (!type) return null;
  const numbers = m[2].split('/').map(Number);
  const isPhysical = PHYSICAL.some(([short]) => short === type);
  if (numbers.length > (isPhysical ? 3 : 1)) return null;
  const sub = m[3] ?? '';
  const id = `${type}${numbers.join('/')}${sub}`;
  return {
    id,
    type,
    long: `${LONG[type]}${numbers.join('/')}${sub}`,
    member: numbers.length === 3 ? numbers[0] : null,
    module: numbers.length === 3 ? numbers[1] : numbers.length === 2 ? numbers[0] : null,
    port: numbers.at(-1),
    kind: portKind(type, numbers, sub),
  };
}

function portKind(type, numbers, sub) {
  if (sub) return 'other';
  if (type === 'Po') return 'port-channel';
  if (type === 'Vl') return 'vlan-interface';
  if (['Lo', 'Tu', 'Bl', 'Ap'].includes(type)) return 'other';
  // Gi0/0 and Fa0 are the management port on the back of the switch.
  if (numbers.length === 1 || (numbers.length === 2 && numbers[1] === 0)) return 'management';
  return 'front';
}

/** Expands "Gi1/0/1 - 4, Gi1/0/9" (interface range). Null if not understood. */
export function parsePortRange(text) {
  const out = [];
  for (const part of String(text).split(',')) {
    const m = /^(.*?\d)\s*-\s*(\d+)$/.exec(part.trim());
    const first = parsePortName(m ? m[1] : part);
    if (!first) return null;
    if (!m) { out.push(first); continue; }
    const last = Number(m[2]);
    if (last < first.port || last - first.port > 128) return null;
    const stem = first.id.slice(0, first.id.length - String(first.port).length);
    for (let n = first.port; n <= last; n++) out.push(parsePortName(`${stem}${n}`));
  }
  return out;
}

const RANK = Object.fromEntries(TYPES.map(([short], i) => [short, i]));

/** Sort order: switch, module, port number, then type. */
export function comparePorts(a, b) {
  return (a.member ?? 0) - (b.member ?? 0) || (a.module ?? 0) - (b.module ?? 0)
    || a.port - b.port || RANK[a.type] - RANK[b.type];
}
