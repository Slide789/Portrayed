// "show running-config": global settings, VLANs and interfaces.
//
// Every line ends up in one of three groups: used (it changes the picture or
// the details), known (a normal command that has nothing to do with ports) or
// unknown. Unknown lines are shown to the user instead of being dropped.
import { parsePortName, parsePortRange } from './ports.js';
import { ALL_VLANS, addVlans, parseVlanId, parseVlanList, removeVlans } from './vlans.js';

// First words of global commands that say nothing about a single port.
const KNOWN_GLOBAL = new Set(`aaa access-list access-session alias archive arp authentication avb banner bfd boot
  bridge buffers call-home cdp cef class-map clock config-register control-plane cpp crypto cts default
  define device-tracking dhcp diagnostic do dot1x dscp enable end epm errdisable ethernet event exception
  exit facility-alarm fallback fips flow flow-sampler hw-module identity install ip ipv6 kerberos key kron l2 l2vpn
  lacp ldap license line lldp location logging login lldp mac mac-address-table macro management memory
  memory-size mls mka module monitor multilink netconf netconf-yang network-policy nmsp ntp object-group
  parameter-map parser password performance platform policy-map port-channel power privilege process profile
  psp ptp qos queue-set radius radius-server redundancy restconf rmon route-map router sampler
  scheduler sdm security service service-template service-routing setup shell sntp snmp snmp-server
  spanning-tree ssh stackwise-virtual stack-mac stack-power standby subscriber switch system table-map tacacs
  tacacs-server telemetry template time-range transceiver tftp-server udld uplink upgrade username vrf vstack
  vtp wsma wireless zone mvrp mvr`.split(/\s+/));

// Commands that may start a line at the left edge. Needed only when a paste
// has lost its indentation and "interface" blocks have to be cut by content.
const GLOBAL_ONLY = /^(?:!|interface\s|vlan\s+\d|line\s|router\s|hostname\s|end\s*$|version\s|aaa\s|username\s|enable\s|snmp-server\s|ntp\s|logging\s+(?:host|buffered|trap|console|source)|(?:tacacs|radius)(?:-server)?\s|banner\s|control-plane|vtp\s|boot[\s-]|crypto\s|clock\s|service\s|switch\s+\d|redundancy|spanning-tree\s+(?:mode|extend|vlan\s+\S+\s+priority|portfast\s+(?:edge\s+)?(?:default|bpduguard\s+default|bpdufilter\s+default)|loopguard\s+default)|ip\s+(?:http|ssh|domain|name-server|default-gateway|route|access-list|routing|classless|forward-protocol|dhcp\s+snooping\s+vlan|tacacs|radius|sla|scp)|no\s+(?:ip\s+(?:http|domain|routing|source-route)|service|aaa|vstack|logging\s+console)|access-list\s|monitor\s+session|errdisable\s|lldp\s+run|cdp\s+run|class-map|policy-map|vstack)/i;

const ON = (key) => (port) => { port[key] = true; };

/** Interface commands: [pattern, handler(port, match)]. false means "not understood". */
const PORT_RULES = [
  [/^description\s+(.*)$/i, (p, m) => { p.description = m[1].trim(); }],
  [/^shutdown$/i, ON('shutdown')],
  [/^switchport$/i, (p) => { p.routed = false; }],
  [/^no switchport$/i, (p) => { p.routed = true; }],
  [/^switchport mode (access|trunk|dynamic auto|dynamic desirable|dot1q-tunnel|private-vlan .+)$/i, (p, m) => { p.mode = m[1].toLowerCase(); }],
  [/^switchport access vlan (\d+)$/i, (p, m) => { const id = parseVlanId(m[1]); if (!id) return false; p.accessVlan = id; return true; }],
  [/^switchport access vlan (dynamic|name .+)$/i, (p, m) => { p.accessVlanNote = m[1]; }],
  [/^switchport voice vlan (\d+)$/i, (p, m) => { const id = parseVlanId(m[1]); if (!id) return false; p.voiceVlan = id; return true; }],
  [/^switchport voice vlan (dot1p|none|untagged|name .+)$/i, (p, m) => { p.voiceVlanNote = m[1]; }],
  [/^switchport trunk native vlan (\d+)$/i, (p, m) => { const id = parseVlanId(m[1]); if (!id) return false; p.nativeVlan = id; return true; }],
  [/^switchport trunk native vlan tag$/i, () => {}],
  [/^switchport trunk allowed vlan (?:(add|remove|except)\s+)?(.+)$/i, allowedVlans],
  [/^switchport trunk encapsulation \S+$/i, () => {}],
  [/^switchport trunk pruning vlan .+$/i, () => {}],
  [/^switchport nonegotiate$/i, ON('nonegotiate')],
  [/^switchport port-security$/i, ON('portSecurity')],
  [/^switchport port-security maximum (\d+)(?:\s.*)?$/i, (p, m) => { p.portSecurityMax = Number(m[1]); }],
  [/^switchport port-security .+$/i, () => {}],
  [/^switchport (?:protected|block|host|priority|private-vlan)\b.*$/i, () => {}],
  [/^channel-group (\d+)(?: mode (active|passive|on|auto|desirable)(?: non-silent)?)?$/i, (p, m) => { p.channel = { id: Number(m[1]), mode: m[2]?.toLowerCase() ?? null }; }],
  [/^channel-protocol \S+$/i, () => {}],
  [/^spanning-tree portfast(?: edge)?(?: trunk)?$/i, ON('portfast')],
  [/^spanning-tree portfast (?:disable|network)$/i, () => {}],
  [/^spanning-tree bpduguard enable$/i, ON('bpduguard')],
  [/^spanning-tree bpduguard disable$/i, (p) => { p.bpduguard = false; }],
  [/^spanning-tree bpdufilter enable$/i, ON('bpdufilter')],
  [/^spanning-tree guard root$/i, ON('rootguard')],
  [/^spanning-tree .+$/i, () => {}],
  [/^storm-control .+$/i, ON('stormControl')],
  [/^ip dhcp snooping trust$/i, ON('dhcpTrust')],
  [/^ip arp inspection trust$/i, ON('arpTrust')],
  [/^(?:authentication port-control auto|dot1x port-control auto|access-session port-control auto)$/i, ON('dot1x')],
  [/^speed (.+)$/i, (p, m) => { p.speed = m[1]; }],
  [/^duplex (.+)$/i, (p, m) => { p.duplex = m[1]; }],
  [/^power inline never$/i, ON('poeOff')],
  [/^power inline .+$/i, () => {}],
  [/^ip address (\d+(?:\.\d+){3}) (\d+(?:\.\d+){3})( secondary)?$/i, (p, m) => { if (!m[3]) p.ip = `${m[1]} ${m[2]}`; }],
  [/^ip address dhcp(?:\s.*)?$/i, (p) => { p.ip = 'dhcp'; }],
  [/^source template (\S+)$/i, (p, m) => { p.template = m[1]; }],
  [/^no shutdown$/i, (p) => { p.shutdown = false; }],
];

// Interface commands that are normal but do not appear in the details.
const KNOWN_PORT = /^(?:no\s+)?(?:access-session|arp|authentication|auto|bandwidth|carrier-delay|cdp|cts|delay|device-tracking|dot1x|energywise|flowcontrol|hold-queue|ip|ipv6|keepalive|lacp|link|lldp|load-interval|logging|mab|mac|macro|macsec|mdix|media-type|mka|mls|mtu|mvr|negotiation|network-policy|nmsp|ntp|pagp|platform|power|priority-queue|ptp|qos|queue-set|service-policy|snmp|source|srr-queue|standby|storm-control|subscriber|switchport|trust|tx-ring-limit|udld|vrf|vtp|vrrp|glbp|wrr-queue|hsrp|encapsulation|stackwise-virtual|dual-active|port-type|duplex|speed|channel-group|description|spanning-tree|shutdown)\b/i;

function allowedVlans(port, [, action, list]) {
  const word = list.trim().toLowerCase();
  if (!action && word === 'all') { port.allowedVlans = ALL_VLANS; return true; }
  if (!action && word === 'none') { port.allowedVlans = []; return true; }
  const ranges = parseVlanList(list);
  if (!ranges) return false;
  // IOS writes long lists over several lines, the later ones with "add".
  if (!action) port.allowedVlans = ranges;
  else if (action.toLowerCase() === 'add') port.allowedVlans = addVlans(port.allowedVlans ?? [], ranges);
  else port.allowedVlans = removeVlans(action.toLowerCase() === 'except' ? ALL_VLANS : (port.allowedVlans ?? ALL_VLANS), ranges);
  return true;
}

/** Applies one interface command. Returns "used", "known" or "unknown". */
export function applyPortCommand(settings, command) {
  const text = command.trim().replace(/\s+/g, ' ');
  for (const [pattern, handler] of PORT_RULES) {
    const m = pattern.exec(text);
    if (m) return handler(settings, m) === false ? 'unknown' : 'used';
  }
  // "switchport foo" or "switchport mode foo" with a typo must not pass as known.
  if (/^switchport\s+(?:mode|access|voice|trunk)\b/i.test(text)) return 'unknown';
  return KNOWN_PORT.test(text) ? 'known' : 'unknown';
}

/**
 * Parses the (already redacted) lines of a running-config.
 * Returns { hostname, vlans, interfaces, provisioned, globals, unknown, knownCount, complete }.
 */
export function parseConfig(lines) {
  const out = {
    hostname: null, vlans: new Map(), interfaces: new Map(), provisioned: new Map(),
    globals: [], unknown: [], knownCount: 0, complete: false,
  };
  const looseEverywhere = !lines.some(({ text }) => /^\s+\S/.test(text));
  let block = null; // { type: 'interface' | 'vlan' | 'other', ... }
  let banner = null;

  const unknown = (line, context = null) => out.unknown.push({ n: line.n, text: line.text, context });

  for (const line of lines) {
    const { text } = line;
    if (banner) {
      if (text.includes(banner)) banner = null;
      continue;
    }
    const trimmed = text.trim();
    if (!trimmed) continue;
    if (/^!/.test(trimmed)) { if (!/^\s/.test(text)) block = null; continue; }
    if (/^(?:Building configuration|Current configuration|Using \d+ out of)/i.test(trimmed)) continue;

    const loose = line.looseIndent || looseEverywhere;
    const isChild = block && (/^\s/.test(text) || (loose && !GLOBAL_ONLY.test(trimmed)));

    if (isChild) {
      if (block.type === 'interface') {
        for (const entry of block.entries) entry.lines.push({ n: line.n, text });
        const results = block.entries.map((entry) => applyPortCommand(entry.settings, trimmed));
        if (results.includes('unknown')) {
          unknown(line, block.entries[0].port.id);
          for (const entry of block.entries) entry.unknown.push({ n: line.n, text });
        } else if (results.includes('known')) out.knownCount++;
      } else if (block.type === 'vlan') {
        const m = /^name\s+(.+)$/i.exec(trimmed);
        if (m) for (const id of block.ids) out.vlans.get(id).name = m[1].replace(/^"(.*)"$/, '$1');
        else if (/^(?:no\s+)?shutdown$|^state\s/i.test(trimmed)) out.knownCount++;
        else if (/^(?:private-vlan|remote-span|mtu|media|exit|vn-segment|member)\b/i.test(trimmed)) out.knownCount++;
        else unknown(line, `vlan ${block.label}`);
      } else {
        out.globals.push({ n: line.n, text });
        out.knownCount++;
      }
      continue;
    }

    block = null;
    let m;
    if ((m = /^interface\s+(?:range\s+)?(.+)$/i.exec(trimmed))) {
      const ports = /^interface\s+range/i.test(trimmed) ? parsePortRange(m[1]) : [parsePortName(m[1])];
      if (!ports || ports.includes(null)) {
        unknown(line);
        // Keep the lines below together with the interface nobody understood.
        block = { type: 'other' };
        continue;
      }
      block = {
        type: 'interface',
        entries: ports.map((port) => {
          let entry = out.interfaces.get(port.id);
          if (!entry) {
            entry = { port, settings: {}, lines: [], unknown: [] };
            out.interfaces.set(port.id, entry);
          }
          entry.lines.push({ n: line.n, text });
          return entry;
        }),
      };
    } else if ((m = /^vlan\s+(\d[\d,\s-]*)$/i.exec(trimmed))) {
      const ranges = parseVlanList(m[1]);
      if (!ranges) { unknown(line); continue; }
      const ids = ranges.flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => from + i));
      for (const id of ids) if (!out.vlans.has(id)) out.vlans.set(id, { id, name: null, n: line.n });
      block = { type: 'vlan', ids, label: m[1].trim() };
    } else if ((m = /^hostname\s+(\S+)$/i.exec(trimmed))) {
      out.hostname = m[1].replace(/^"(.*)"$/, '$1');
    } else if ((m = /^switch\s+(\d+)\s+provision\s+(\S+)$/i.exec(trimmed))) {
      out.provisioned.set(Number(m[1]), m[2]);
    } else if (/^end$/i.test(trimmed)) {
      out.complete = true;
    } else if ((m = /^banner\s+\S+\s+(\^C|\S)(.*)$/i.exec(trimmed))) {
      out.knownCount++;
      const rest = lines.slice(lines.indexOf(line) + 1);
      if (!m[2].includes(m[1]) && rest.some((l) => l.text.includes(m[1]))) banner = m[1];
    } else {
      const word = trimmed.replace(/^(?:no|default)\s+/i, '').split(/\s/)[0].toLowerCase();
      out.globals.push({ n: line.n, text });
      if (word === 'version' || word === 'vlan' || KNOWN_GLOBAL.has(word)) {
        out.knownCount++;
        block = { type: 'other' };
      } else unknown(line);
    }
  }
  return out;
}
