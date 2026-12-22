// Compares two states of a switch port by port. Settings are compared by what
// they mean, not by their lines: the order of commands, abbreviations and a
// default that is written down in one state only make no difference.
//
// Nothing is guessed here either: a value is only compared when both states
// say something about it.
import { applyPortCommand } from './parse-config.js';
import { ALL_VLANS, removeVlans } from './vlans.js';

const FLAGS = ['portfast', 'bpdufilter', 'rootguard', 'portSecurity', 'dhcpTrust', 'arpTrust', 'poeOff'];
// Settings that the comparison below puts into words completely. Lines about
// anything else are shown as they are.
const IN_WORDS = new Set([...FLAGS, 'description', 'shutdown', 'mode', 'routed', 'accessVlan', 'voiceVlan', 'nativeVlan', 'allowedVlans', 'channel', 'speed', 'duplex', 'ip', 'template', 'bpduguard', 'portSecurityMax']);

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** What the configuration of a port says. undefined = the text does not tell. */
function configured(port) {
  const s = port.settings;
  const layer2 = port.kind === 'front' || port.kind === 'port-channel';
  const byDefault = (value) => (s.template ? undefined : value);
  const mode = s.routed ? 'routed' : s.mode ?? byDefault(null);
  const isTrunk = mode === 'trunk';
  const isAccess = layer2 && !isTrunk && mode !== 'routed';
  const out = {
    description: s.description ?? null,
    enabled: !s.shutdown,
    ...(layer2 && { mode }),
    vlan: isAccess ? s.accessVlan ?? (s.accessVlanNote ? undefined : byDefault(1)) : null,
    voice: isAccess ? s.voiceVlan ?? byDefault(null) : null,
    native: isTrunk ? s.nativeVlan ?? byDefault(1) : null,
    allowed: isTrunk ? s.allowedVlans ?? byDefault(ALL_VLANS) : null,
    channel: s.channel ?? null,
    speed: s.speed ?? null,
    duplex: s.duplex ?? null,
    ip: s.ip ?? null,
    template: s.template ?? null,
    bpduguard: s.bpduguard ?? byDefault(null),
    portSecurityMax: s.portSecurityMax ?? byDefault(null),
  };
  for (const flag of FLAGS) out[flag] = s[flag] ? true : byDefault(null);
  return out;
}

/** What "show interfaces status" says, for states without a configuration. */
function observed(port) {
  const trunk = port.statusVlan === 'trunk';
  return {
    description: port.statusName || null,
    vlan: /^\d+$/.test(port.statusVlan ?? '') ? Number(port.statusVlan) : trunk || port.statusVlan === 'routed' ? null : undefined,
    mode: trunk || port.statusVlan === 'routed' ? port.statusVlan : undefined,
  };
}

/** Lines that the words above do not cover. */
function otherLines(port) {
  return port.configLines.slice(1).map((l) => l.text.trim().replace(/\s+/g, ' ')).filter((text) => {
    if (!text || text === '!') return false;
    const settings = {};
    applyPortCommand(settings, text);
    const keys = Object.keys(settings);
    return !keys.length || keys.some((key) => !IN_WORDS.has(key));
  });
}

function compareValues(before, after) {
  return Object.keys(before).filter((key) => key in after && before[key] !== undefined && after[key] !== undefined && !same(before[key], after[key]))
    .map((key) => {
      const item = { key, before: before[key], after: after[key] };
      if (key === 'allowed' && item.before && item.after && !same(item.before, ALL_VLANS) && !same(item.after, ALL_VLANS)) {
        Object.assign(item, { added: removeVlans(item.after, item.before), removed: removeVlans(item.before, item.after) });
      }
      return item;
    });
}

function comparePort(before, after) {
  const items = [];
  if (before.settings && after.settings) {
    items.push(...compareValues(configured(before), configured(after)));
    const [old, now] = [otherLines(before), otherLines(after)];
    const [gone, added] = [old.filter((l) => !now.includes(l)), now.filter((l) => !old.includes(l))];
    if (gone.length || added.length) items.push({ key: 'lines', before: gone, after: added });
  } else if (before.inStatus && after.inStatus) items.push(...compareValues(observed(before), observed(after)));
  if (before.inStatus && after.inStatus && before.link !== after.link) items.push({ key: 'link', before: before.link, after: after.link });
  return items;
}

/** A link that comes or goes is everyday life, a port shut down by the switch is not. */
const isMomentary = (item) => item.key === 'link' && item.before !== 'err-disabled' && item.after !== 'err-disabled';

/**
 * Compares two states of one switch. Returns { hostname, ports, vlans,
 * incomplete }. ports: [{ id, kind, items }] with kind "changed", "link" (only
 * the link differs), "added" or "removed". vlans: [{ id, kind, before, after }].
 */
export function compareSwitch(before, after) {
  const old = new Map(before.ports.map((p) => [p.id, p]));
  const now = new Map(after.ports.map((p) => [p.id, p]));
  // A missing port only means something if both states list ports the same way
  // and the other text was not cut off.
  const listed = (sw) => ({ config: sw.has.config, status: sw.has.status });
  const alike = same(listed(before), listed(after));
  const complete = (sw) => !sw.has.config || sw.configComplete;
  const ports = [];
  for (const port of after.ports) {
    const other = old.get(port.id);
    if (!other) {
      if (alike && complete(before)) ports.push({ id: port.id, kind: 'added', items: [] });
      continue;
    }
    const items = comparePort(other, port);
    if (items.length) ports.push({ id: port.id, kind: items.every(isMomentary) ? 'link' : 'changed', items });
  }
  if (alike && complete(after)) for (const port of before.ports) if (!now.has(port.id)) ports.push({ id: port.id, kind: 'removed', items: [] });

  const vlans = [];
  if (before.has.config === after.has.config && before.has.vlans === after.has.vlans) {
    const defined = (sw) => new Map(sw.vlans.filter((v) => v.defined).map((v) => [v.id, v.name]));
    const [a, b] = [defined(before), defined(after)];
    for (const id of [...new Set([...a.keys(), ...b.keys()])].sort((x, y) => x - y)) {
      if (!a.has(id)) { if (complete(before)) vlans.push({ id, kind: 'added', after: b.get(id) }); }
      else if (!b.has(id)) { if (complete(after)) vlans.push({ id, kind: 'removed', before: a.get(id) }); }
      else if (a.get(id) && b.get(id) && a.get(id) !== b.get(id)) vlans.push({ id, kind: 'renamed', before: a.get(id), after: b.get(id) });
    }
  }
  return {
    hostname: before.hostname && after.hostname && before.hostname !== after.hostname ? { before: before.hostname, after: after.hostname } : null,
    ports,
    vlans,
    incomplete: !complete(before) || !complete(after) || !alike,
    noConfig: !before.has.config || !after.has.config,
  };
}

/** Which old state belongs to which new one: by name, or the only two. */
export function pairSwitches(before, after) {
  if (before.length === 1 && after.length === 1) return [{ before: before[0], after: after[0] }];
  const key = (sw) => sw.hostname?.toLowerCase();
  const left = [...before];
  const pairs = after.map((sw) => {
    const i = left.findIndex((b) => key(b) && key(b) === key(sw));
    return { before: i < 0 ? null : left.splice(i, 1)[0], after: sw };
  });
  return [...pairs, ...left.map((sw) => ({ before: sw, after: null }))];
}

/** Ports with exactly the same change belong together: [{ kind, items, ids }]. */
export function groupChanges(ports) {
  const groups = new Map();
  for (const { id, kind, items } of ports) {
    const key = JSON.stringify([kind, items]);
    if (!groups.has(key)) groups.set(key, { kind, items, ids: [] });
    groups.get(key).ids.push(id);
  }
  return [...groups.values()];
}

/** The ports to mark in the picture. */
export function changedIds(result) {
  return new Set(result.ports.filter((p) => p.kind !== 'link').map((p) => p.id));
}

