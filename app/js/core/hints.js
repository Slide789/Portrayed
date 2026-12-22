// Looks for settings that deserve a second look. Every rule was checked
// against Cisco's documentation. The wording is careful on purpose: a hint is
// a reason to look, not a verdict, and nothing is reported that the text does
// not show.
//
// Sources: "Harden IOS Devices" (doc 13608), "Understand Spanning Tree
// PortFast and BPDU Guard Features" (doc 10586), "Recover Errdisable Port
// State" (doc 69980), VLAN configuration guides of the Catalyst 9300 and 2960.
import { REDACTED_DEFAULT } from './redact.js';

export const LEVELS = ['important', 'check', 'info'];

/** "interface range" lines for many ports. IOS takes up to five parts each. */
export function interfaceLines(ports) {
  if (ports.length === 1) return [`interface ${ports[0].long}`];
  const runs = [];
  for (const port of ports) {
    const base = port.long.slice(0, port.long.length - String(port.port).length);
    const last = runs.at(-1);
    if (last && last.base === base && last.to === port.port - 1) last.to = port.port;
    else runs.push({ base, from: port.port, to: port.port });
  }
  if (runs.length === 1 || ports.every((p) => p.kind === 'front')) {
    const parts = runs.map((r) => (r.from === r.to ? `${r.base}${r.from}` : `${r.base}${r.from} - ${r.to}`));
    return Array.from({ length: Math.ceil(parts.length / 5) }, (_, i) => `interface range ${parts.slice(i * 5, i * 5 + 5).join(' , ')}`);
  }
  return ports.map((p) => `interface ${p.long}`);
}

/** The same commands for all ports, repeated for every interface line. */
const forPorts = (ports, commands) => interfaceLines(ports).flatMap((line) => [line, ...commands.map((c) => ` ${c}`)]);

/** The interface line of each port and the lines that match. */
function evidence(ports, pattern) {
  return ports.flatMap((p) => p.configLines.filter((l, i) => i === 0 || pattern?.test(l.text)));
}

const LINE_CHILD = /^\s|^(?:access-class|exec|exec-timeout|history|ipv6|length|location|logging|login|logout-warning|monitor|motd-banner|no|notify|password|privilege|rotary|session-limit|session-timeout|speed|stopbits|terminal-type|transport|vacant-message|width)\b/i;

/** "line vty 0 4" with the lines below it. */
function lineBlocks(globals) {
  const blocks = [];
  let block = null;
  for (const line of globals) {
    if (/^line\s/i.test(line.text)) blocks.push(block = { head: line, lines: [] });
    else if (block && LINE_CHILD.test(line.text)) block.lines.push(line);
    else block = null;
  }
  return blocks;
}

/* ------------------------------------------------------------ whole switch */

function* deviceRules(sw) {
  const { globals } = sw;
  const find = (pattern) => globals.filter((l) => pattern.test(l.text));
  const blocks = lineBlocks(globals);

  const telnet = blocks.filter((b) => /^line\s+vty/i.test(b.head.text))
    .map((b) => ({ ...b, found: b.lines.filter((l) => /^\s*transport input\b.*\b(?:telnet|all)\b/i.test(l.text)) })).filter((b) => b.found.length);
  if (telnet.length) {
    yield {
      id: 'telnet', level: 'important', lines: telnet.flatMap((b) => [b.head, ...b.found]),
      commands: telnet.flatMap((b) => [b.head.text.trim(), ' transport input ssh']),
    };
  }

  const community = find(/^\s*snmp-server community\s/i).filter((l) => l.text.includes(REDACTED_DEFAULT));
  if (community.length) yield { id: 'snmpDefault', level: 'important', lines: community, commands: ['no snmp-server community <old-name>', 'snmp-server community <new-name> RO <access-list>'] };

  const enable = find(/^enable password\b/i);
  if (enable.length) {
    const hasSecret = find(/^enable secret\b/i).length > 0;
    yield {
      id: hasSecret ? 'enableBoth' : 'enablePassword', level: hasSecret ? 'check' : 'important', lines: enable,
      commands: hasSecret ? ['no enable password'] : ['enable secret <new-password>', 'no enable password'],
    };
  }

  // Passwords that can be read, or turned back into plain text.
  const inBlock = new Map(blocks.flatMap((b) => b.lines.map((l) => [l, b.head])));
  const secrets = [...globals, ...sw.ports.flatMap((p) => p.configLines)];
  const plain = globals.filter((l) => /^username\s.*\spassword\s+(?:0\s+)?<redacted>/i.test(l.text) || (inBlock.has(l) && /^\s*password\s+(?:0\s+)?<redacted>/i.test(l.text)));
  const weak = secrets.filter((l) => /\b(?:password|key|key-string|secret|community)\s+7\s+<redacted>/i.test(l.text) && !/^enable password\b/i.test(l.text));
  for (const [id, level, lines] of [['plainPassword', 'important', plain], ['type7', 'check', weak]]) {
    if (!lines.length) continue;
    const commands = [];
    const users = [...new Set(lines.map((l) => /^username\s+(\S+).*\spassword\s/i.exec(l.text)?.[1]).filter(Boolean))];
    for (const user of users) commands.push(`username ${user} secret <new-password>`);
    const heads = [...new Set(lines.map((l) => inBlock.get(l)).filter(Boolean))];
    for (const head of heads) commands.push(head.text.trim(), ' login local', ' no password');
    const keys = lines.some((l) => !inBlock.has(l) && !/^username\s/i.test(l.text));
    if (keys) commands.push('key config-key password-encrypt <master-key>', 'password encryption aes');
    // The line above a password says what it belongs to.
    yield { id, level, lines: lines.flatMap((l) => (inBlock.has(l) ? [inBlock.get(l), l] : [l])), commands, locks: heads.length > 0 };
  }

  const http = find(/^ip http server\s*$/i);
  if (http.length) yield { id: 'http', level: 'check', lines: http, commands: ['no ip http server'] };
}

/* ------------------------------------------------------------- single ports */

function* portRules(sw) {
  const layer2 = sw.ports.filter((p) => p.kind === 'front' || p.kind === 'port-channel');
  const front = layer2.filter((p) => p.kind === 'front');
  const active = (p) => p.state !== 'disabled';
  // The port-channel stands for its members, which repeat its settings.
  const channels = new Set(sw.ports.filter((p) => p.kind === 'port-channel' && p.inConfig).map((p) => p.port));
  const single = (p) => !(p.kind === 'front' && p.channel && channels.has(p.channel.id));
  const globalLine = (pattern) => sw.globals.find((l) => pattern.test(l.text));

  const failed = front.filter((p) => p.link === 'err-disabled');
  if (failed.length) {
    yield {
      id: 'errDisabled', level: 'important', ports: failed, lines: failed.map((p) => p.statusLine),
      commands: ['do show interfaces status err-disabled', ...forPorts(failed, ['shutdown', 'no shutdown'])],
    };
  }

  if (sw.has.vlans) {
    const used = new Map();
    for (const port of layer2.filter((p) => p.inConfig && p.mode !== 'trunk' && p.mode !== 'routed')) {
      // Without the assignment in the text there is nothing to compare.
      const ids = [port.vlan?.source === 'config' || port.vlan?.source === 'status' ? port.vlan.id : null, port.voiceVlan];
      for (const id of new Set(ids.filter(Boolean))) used.set(id, [...(used.get(id) ?? []), port]);
    }
    for (const [id, ports] of [...used].sort((a, b) => a[0] - b[0])) {
      if (sw.vlans.find((v) => v.id === id)?.state) continue;
      yield {
        id: 'vlanMissing', level: 'important', vars: { vlan: id }, ports,
        lines: evidence(ports, new RegExp(`^\\s*switchport (?:access|voice) vlan ${id}\\s*$`, 'i')),
        commands: [`vlan ${id}`, ' name <name>'],
      };
    }
  }

  const trunks = layer2.filter((p) => p.mode === 'trunk' && active(p) && single(p) && p.inConfig);
  const open = trunks.filter((p) => p.allowedSource === 'default' || (p.allowedVlans?.length === 1 && p.allowedVlans[0][0] === 1 && p.allowedVlans[0][1] === 4094));
  if (open.length) yield { id: 'trunkAll', level: 'check', ports: open, isDefault: open.some((p) => p.allowedSource === 'default'), lines: evidence(open, /switchport (?:mode trunk|trunk allowed)/i), commands: forPorts(open, ['switchport trunk allowed vlan <list>']) };

  const native = trunks.filter((p) => p.nativeVlan?.id === 1);
  if (native.length) yield { id: 'nativeVlan1', level: 'check', ports: native, isDefault: native.some((p) => p.nativeVlan.source === 'default'), lines: evidence(native, /switchport (?:mode trunk|trunk native)/i), commands: forPorts(native, ['switchport trunk native vlan <unused-vlan>']) };

  const inOne = layer2.filter((p) => p.vlan?.id === 1 && active(p) && single(p) && p.mode !== 'dot1q-tunnel');
  if (inOne.length) {
    yield {
      id: 'accessVlan1', level: 'check', ports: inOne, isDefault: inOne.some((p) => p.vlan.source === 'default'),
      lines: inOne.flatMap((p) => (p.inConfig ? evidence([p], /switchport access vlan/i) : [p.statusLine ?? p.briefLine])).filter(Boolean),
      commands: forPorts(inOne, ['switchport mode access', 'switchport access vlan <vlan>']),
    };
  }

  const dynamic = layer2.filter((p) => active(p) && p.configLines.some((l) => /switchport mode dynamic/i.test(l.text)));
  if (dynamic.length) yield { id: 'dynamic', level: 'check', ports: dynamic, lines: evidence(dynamic, /switchport mode dynamic/i), commands: forPorts(dynamic, ['switchport mode access']) };

  const guardDefault = globalLine(/^spanning-tree portfast (?:edge )?bpduguard default/i);
  const unguarded = front.filter((p) => active(p) && p.protection.portfast && (p.protection.bpduguard === false || (p.protection.bpduguard === null && !guardDefault)));
  if (unguarded.length) yield { id: 'portfastNoGuard', level: 'check', ports: unguarded, lines: evidence(unguarded, /spanning-tree (?:portfast|bpduguard)/i), commands: forPorts(unguarded, ['spanning-tree bpduguard enable']) };
  const portfastDefault = globalLine(/^spanning-tree portfast (?:edge )?default/i);
  if (portfastDefault && !guardDefault) yield { id: 'portfastDefault', level: 'check', lines: [portfastDefault], commands: ['spanning-tree portfast bpduguard default'] };

  const idle = front.filter((p) => p.link === 'notconnect');
  if (idle.length) yield { id: 'noLink', level: 'info', ports: idle, lines: idle.map((p) => p.statusLine), commands: forPorts(idle, ['shutdown']) };
}

/**
 * Returns [{ id, level, ports, lines, commands, vars, isDefault }], the
 * important ones first. ports holds port IDs and is empty when a hint is
 * about the whole switch. isDefault: the setting is not in the text, Cisco's
 * default applies.
 */
export function findHints(sw) {
  return [...deviceRules(sw), ...portRules(sw)]
    .map((hint) => ({
      vars: {}, isDefault: false, locks: false, ...hint,
      ports: (hint.ports ?? []).map((p) => p.id),
      lines: hint.lines.filter((l, i, all) => l && all.findIndex((o) => o.n === l.n) === i),
    }))
    .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));
}

/** Outputs that are missing for some of the rules. */
export function missingForHints(sw) {
  return [!sw.has.config && 'config', !sw.has.status && 'status', !sw.has.vlans && 'vlans'].filter(Boolean);
}
