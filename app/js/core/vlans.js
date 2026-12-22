// VLAN lists as sorted, merged ranges: "10,20-30" <-> [[10, 10], [20, 30]].
// Ranges instead of sets, because "all VLANs" would be 4094 entries per port.
export const VLAN_MIN = 1;
export const VLAN_MAX = 4094;
export const ALL_VLANS = [[VLAN_MIN, VLAN_MAX]];

/** Parses a VLAN ID. Returns null for anything that is not 1 to 4094. */
export function parseVlanId(text) {
  if (!/^\d{1,4}$/.test(text ?? '')) return null;
  const id = Number(text);
  return id >= VLAN_MIN && id <= VLAN_MAX ? id : null;
}

function normalize(ranges) {
  const out = [];
  for (const [from, to] of [...ranges].sort((a, b) => a[0] - b[0])) {
    const last = out.at(-1);
    if (last && from <= last[1] + 1) last[1] = Math.max(last[1], to);
    else out.push([from, to]);
  }
  return out;
}

/** Parses "10,20-30". Returns null if any part is not a valid VLAN or range. */
export function parseVlanList(text) {
  const parts = String(text).trim().split(/\s*,\s*/);
  if (parts.at(-1) === '') parts.pop(); // A trailing comma: the list continues on the next line.
  if (!parts.length) return null;
  const ranges = [];
  for (const part of parts) {
    const m = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part);
    if (!m) return null;
    const from = parseVlanId(m[1]);
    const to = parseVlanId(m[2] ?? m[1]);
    if (from === null || to === null || to < from) return null;
    ranges.push([from, to]);
  }
  return normalize(ranges);
}

export function addVlans(a, b) {
  return normalize([...a, ...b]);
}

export function removeVlans(a, b) {
  let out = a.map((r) => [...r]);
  for (const [from, to] of b) {
    out = out.flatMap(([x, y]) => {
      if (to < x || from > y) return [[x, y]];
      const rest = [];
      if (x < from) rest.push([x, from - 1]);
      if (y > to) rest.push([to + 1, y]);
      return rest;
    });
  }
  return out;
}

export function hasVlan(ranges, id) {
  return !!ranges && ranges.some(([from, to]) => id >= from && id <= to);
}

export function countVlans(ranges) {
  return ranges.reduce((sum, [from, to]) => sum + to - from + 1, 0);
}

export function isAllVlans(ranges) {
  return ranges.length === 1 && ranges[0][0] === VLAN_MIN && ranges[0][1] === VLAN_MAX;
}

export function formatVlanList(ranges) {
  return ranges.map(([from, to]) => (from === to ? `${from}` : `${from}-${to}`)).join(', ');
}

/** The VLANs of several switches as one list: [{ id, name }]. */
export function mergeVlans(switches) {
  const names = new Map();
  for (const { id, name } of switches.flatMap((sw) => sw.vlans)) {
    if (!names.has(id)) names.set(id, new Set());
    if (name) names.get(id).add(name);
  }
  // The same number can have another name elsewhere. Then both are shown.
  return [...names].sort((a, b) => a[0] - b[0]).map(([id, all]) => ({ id, name: [...all].join(' / ') || null }));
}
