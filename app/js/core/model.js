// Combines all recognised parts into one description of the switch. This is
// the only entry point the interface uses: raw text in, redacted data out.
//
// Rule: nothing is guessed. A value is either in the text, or it is a default
// documented by Cisco (marked with source "default"), or it is null.
import { cleanLines } from './clean.js';
import { redactLines } from './redact.js';
import { splitSections } from './split.js';
import { parseConfig } from './parse-config.js';
import { parseStatus } from './parse-status.js';
import { parseVlans } from './parse-vlans.js';
import { parseVersion } from './parse-version.js';
import { comparePorts } from './ports.js';
import { ALL_VLANS, hasVlan, parseVlanId } from './vlans.js';

/** Cleans and redacts pasted text without interpreting it. */
export function redactText(raw) {
  return redactLines(cleanLines(raw).map((l) => l.text)).join('\n');
}

function sameHost(a, b) {
  if (!a || !b) return true;
  const [x, y] = [a.toLowerCase(), b.toLowerCase()];
  // IOS cuts long host names in the prompt.
  return x === y || (Math.min(x.length, y.length) >= 19 && (x.startsWith(y) || y.startsWith(x)));
}

function sectionHost(section) {
  if (section.type === 'config') {
    const line = section.lines.find(({ text }) => /^hostname\s+\S/i.test(text));
    if (line) return line.text.split(/\s+/)[1].replaceAll('"', '');
  }
  if (section.type === 'version') return parseVersion(section.lines).hostname ?? section.host;
  return section.host;
}

/**
 * Sorts sections by switch. A section that names no host belongs to the switch
 * before it, or to the first one if it stands at the very beginning.
 */
function groupByHost(sections) {
  const groups = [];
  let current = null;
  let early = [];
  for (const section of sections) {
    const host = sectionHost(section);
    if (host) {
      current = groups.find((g) => sameHost(g.host, host));
      if (!current) groups.push(current = { host, sections: early });
      early = [];
    }
    (current?.sections ?? early).push(section);
  }
  if (early.length || !groups.length) groups.push({ host: null, sections: early });
  return groups;
}

/** Every switch in the text, in the order of their first appearance. */
export function analyzeAll(raw) {
  const cleaned = cleanLines(raw);
  const redacted = redactLines(cleaned.map((l) => l.text));
  const lines = cleaned.map((l, i) => ({ ...l, text: redacted[i] }));
  const { sections, strays } = splitSections(lines);

  const all = groupByHost(sections).map((group) => buildSwitch(group));
  const shown = all.filter((sw) => !sw.isEmpty);
  if (!shown.length) shown.push(all[0]);
  // Lines before the first command and hosts without ports belong to nobody.
  shown[0].unknown = [...strays.map(({ n, text }) => ({ n, text, context: null })), ...shown[0].unknown].sort((a, b) => a.n - b.n);
  shown[0].otherHosts = all.filter((sw) => !shown.includes(sw)).map((sw) => sw.hostname);
  return shown;
}

/** The first switch in the text. */
export function analyze(raw) {
  return analyzeAll(raw)[0];
}

function buildSwitch({ host: mainHost, sections: own }) {
  const linesOf = (type) => own.filter((s) => s.type === type).flatMap((s) => s.lines);

  const has = Object.fromEntries(['config', 'status', 'vlans', 'version']
    .map((type) => [type, own.some((s) => s.type === type && s.lines.some((l) => l.text.trim()))]));
  const config = parseConfig(linesOf('config'));
  const status = parseStatus(linesOf('status'));
  const brief = parseVlans(linesOf('vlans'));
  const version = parseVersion(linesOf('version'));

  const ports = buildPorts(config, status, brief);
  const vlans = buildVlans(config, brief, ports);

  const partNumbers = new Map(config.provisioned);
  for (const { member, model } of version.members) partNumbers.set(member, model);

  const hostname = config.hostname ?? version.hostname ?? mainHost;
  const unknown = [
    ...config.unknown, ...status.unknown, ...brief.unknown,
  ].sort((a, b) => a.n - b.n);

  return {
    hostname,
    has,
    ports,
    vlans,
    partNumbers,
    software: version.software,
    uptime: version.uptime,
    globals: config.globals,
    unknown,
    knownCount: config.knownCount,
    ignoredCommands: [...new Set(own.filter((s) => s.type === 'other' && /^(?:do\s+)?sh/i.test(s.command)).map((s) => s.command))],
    otherHosts: [],
    configComplete: config.complete,
    isEmpty: ports.length === 0,
  };
}

function buildPorts(config, status, brief) {
  const byId = new Map();
  const get = (info) => {
    if (!byId.has(info.id)) byId.set(info.id, { info, entry: null, row: null, brief: null });
    return byId.get(info.id);
  };
  for (const entry of config.interfaces.values()) get(entry.port).entry = entry;
  for (const row of status.rows) {
    const known = get(row.port);
    // "show interfaces status err-disabled" adds the reason to a normal row.
    known.row = known.row ? { ...known.row, reason: row.reason ?? known.row.reason, vlan: row.vlan ?? known.row.vlan } : row;
  }
  for (const vlan of brief.rows) for (const { port, n, text } of vlan.ports) get(port).brief = { vlan: vlan.id, n, text };
  return [...byId.values()].map(buildPort).sort(comparePorts);
}

const isLayer2 = (kind) => kind === 'front' || kind === 'port-channel';

function buildPort({ info, entry, row, brief }) {
  const s = entry?.settings ?? {};
  const layer2 = isLayer2(info.kind);
  const notes = [];

  const link = row?.state ?? 'unknown';
  const statusVlan = parseVlanId(row?.vlan);

  // --- access, trunk or routed
  let mode = null;
  let modeSource = null;
  const configMode = s.routed ? 'routed' : s.mode ?? null;
  const statusMode = row?.vlan === 'trunk' || row?.vlan === 'routed' ? row.vlan : statusVlan ? 'access' : null;
  if (link === 'connected' && statusMode) {
    [mode, modeSource] = [statusMode, 'status'];
    const fixed = configMode === 'access' || configMode === 'trunk' || configMode === 'routed';
    if (fixed && configMode !== statusMode) notes.push({ key: 'modeDiffers', config: configMode, status: statusMode });
  } else if (configMode) [mode, modeSource] = [configMode, 'config'];
  else if (statusMode) [mode, modeSource] = [statusMode, 'status'];
  else if (brief) [mode, modeSource] = ['access', 'brief'];

  // --- access VLAN
  let vlan = null;
  if (layer2 && mode !== 'trunk' && mode !== 'routed') {
    if (link === 'connected' && statusVlan) vlan = { id: statusVlan, source: 'status' };
    else if (s.accessVlan) vlan = { id: s.accessVlan, source: 'config' };
    else if (statusVlan) vlan = { id: statusVlan, source: 'status' };
    else if (brief) vlan = { id: brief.vlan, source: 'brief' };
    // An interface block without a VLAN line means the default, VLAN 1: IOS
    // leaves defaults out of the running-config.
    else if (entry && !s.accessVlanNote && !s.template) vlan = { id: 1, source: 'default' };
    if (s.accessVlan && vlan && vlan.id !== s.accessVlan) notes.push({ key: 'vlanDiffers', config: s.accessVlan, status: vlan.id });
  }

  // --- trunk
  let nativeVlan = null;
  let allowedVlans = null;
  let allowedSource = null;
  if (mode === 'trunk') {
    if (s.nativeVlan) nativeVlan = { id: s.nativeVlan, source: 'config' };
    else if (entry && !s.template) nativeVlan = { id: 1, source: 'default' };
    if (s.allowedVlans) [allowedVlans, allowedSource] = [s.allowedVlans, 'config'];
    else if (entry && !s.template) [allowedVlans, allowedSource] = [ALL_VLANS, 'default'];
  }

  const shutdown = entry ? !!s.shutdown : null;
  if (shutdown && row && link !== 'disabled') notes.push({ key: 'shutdownDiffers', status: link });
  if (entry && !shutdown && link === 'disabled') notes.push({ key: 'disabledDiffers' });

  const lines = [...(entry?.lines ?? [])];
  return {
    ...info,
    description: s.description ?? (row?.name || null),
    // The status table cuts names after 18 characters.
    descriptionCut: !s.description && (row?.name.length ?? 0) >= 18,
    link,
    reason: row?.reason ?? null,
    shutdown,
    state: drawState(link, shutdown),
    mode,
    modeSource,
    vlan,
    vlanNote: s.accessVlanNote ?? null,
    voiceVlan: s.voiceVlan ?? null,
    nativeVlan,
    allowedVlans,
    allowedSource,
    channel: s.channel ?? null,
    duplex: row?.duplex ?? s.duplex ?? null,
    speed: row?.speed ?? s.speed ?? null,
    media: row?.media ?? null,
    ip: s.ip ?? null,
    template: s.template ?? null,
    protection: {
      portfast: !!s.portfast,
      bpduguard: s.bpduguard ?? null,
      bpdufilter: !!s.bpdufilter,
      rootguard: !!s.rootguard,
      portSecurity: !!s.portSecurity,
      portSecurityMax: s.portSecurityMax ?? null,
      stormControl: !!s.stormControl,
      dhcpTrust: !!s.dhcpTrust,
      arpTrust: !!s.arpTrust,
      dot1x: !!s.dot1x,
    },
    poeOff: !!s.poeOff,
    inConfig: !!entry,
    inStatus: !!row,
    notes,
    // For comparing: what each source says on its own.
    settings: entry ? s : null,
    statusVlan: row?.vlan ?? null,
    statusName: row?.name ?? null,
    configLines: lines,
    statusLine: row ? { n: row.n, text: row.text } : null,
    briefLine: brief ? { n: brief.n, text: brief.text } : null,
    unknownLines: entry?.unknown ?? [],
  };
}

/** The five states the picture can show, plus "other" for rare ones. */
function drawState(link, shutdown) {
  if (link === 'connected' || link === 'notconnect' || link === 'err-disabled' || link === 'disabled') return link;
  if (link === 'unknown') return shutdown ? 'disabled' : 'unknown';
  return 'other';
}

function buildVlans(config, brief, ports) {
  const vlans = new Map();
  const get = (id) => {
    if (!vlans.has(id)) vlans.set(id, { id, name: null, state: null, defined: false, access: [], voice: [], trunks: [], native: [] });
    return vlans.get(id);
  };
  for (const { id, name } of config.vlans.values()) Object.assign(get(id), { name, defined: true });
  for (const { id, name, state } of brief.rows) {
    const vlan = get(id);
    Object.assign(vlan, { name: vlan.name ?? name, state, defined: true });
  }
  const shown = ports.filter((p) => isLayer2(p.kind));
  for (const port of shown) {
    if (port.vlan) get(port.vlan.id).access.push(port.id);
    if (port.voiceVlan && port.mode !== 'trunk' && port.mode !== 'routed') get(port.voiceVlan).voice.push(port.id);
    if (port.nativeVlan) get(port.nativeVlan.id).native.push(port.id);
    // Single VLANs named on a trunk exist for this switch; ranges are only
    // counted for VLANs known from somewhere else.
    for (const [from, to] of port.allowedVlans ?? []) if (from === to) get(from);
  }
  for (const vlan of vlans.values()) {
    vlan.trunks = shown.filter((p) => p.mode === 'trunk' && hasVlan(p.allowedVlans, vlan.id)).map((p) => p.id);
  }
  // VLANs 1002 to 1005 exist on every Catalyst for Token Ring and FDDI.
  return [...vlans.values()]
    .filter((v) => v.id < 1002 || v.id > 1005 || v.access.length || v.voice.length)
    .sort((a, b) => a.id - b.id);
}

/** Ports that belong to a VLAN: { access, voice, trunks } as sets of IDs. */
export function portsOfVlan(vlan) {
  return { access: new Set(vlan.access), voice: new Set(vlan.voice), trunks: new Set(vlan.trunks) };
}

/** Finds ports by description, port name, VLAN number or VLAN name. */
export function searchPorts(sw, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const names = new Map(sw.vlans.map((v) => [v.id, v.name ?? '']));
  return sw.ports.filter((p) => {
    const vlanIds = [p.vlan?.id, p.voiceVlan].filter(Boolean);
    const text = [p.id, p.long, p.description, p.channel && `po${p.channel.id}`, p.mode,
      ...vlanIds.flatMap((id) => [`vlan${id}`, `vlan ${id}`, names.get(id)])].filter(Boolean).join(' ').toLowerCase();
    return words.every((w) => text.includes(w));
  });
}
