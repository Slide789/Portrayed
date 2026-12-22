// Explains a port in plain language. Returns translation keys and values, not
// finished sentences, so the wording lives in the language files.

const CHANNEL_PROTOCOL = { active: 'lacp', passive: 'lacp', auto: 'pagp', desirable: 'pagp', on: 'static' };
const KNOWN_LINKS = new Set(['connected', 'notconnect', 'disabled', 'err-disabled', 'inactive', 'suspended', 'monitoring', 'unknown']);
const KNOWN_MODES = new Set(['access', 'trunk', 'routed', 'dynamic auto', 'dynamic desirable', 'dot1q-tunnel']);

/** "a-1000" means negotiated, "10G" is 10 Gbit/s. */
export function readSpeed(speed) {
  const m = /^(a-)?(\d+(?:\.\d+)?)(G)?$/i.exec(speed ?? '');
  if (!m) return null;
  return { value: m[2], unit: m[3] ? 'Gbit/s' : 'Mbit/s', negotiated: !!m[1] };
}

/**
 * Returns [{ term, lines: [{ key, vars }] }]. vlans is a Map of ID to name.
 */
export function describePort(port, sw) {
  const names = new Map(sw.vlans.map((v) => [v.id, v.name]));
  const vlan = (id) => ({ id, name: names.get(id) ?? null });
  const facts = [];
  const add = (term, ...lines) => facts.push({ term, lines: lines.filter(Boolean) });
  const from = (source) => (source === 'status' || source === 'brief' || source === 'default') && { key: `source.${source}` };
  const layer2 = port.kind === 'front' || port.kind === 'port-channel';

  // Link
  const link = KNOWN_LINKS.has(port.link) ? port.link : 'raw';
  add('link', { key: `link.${link}`, vars: { state: port.link } }, port.reason && { key: 'link.reason', vars: { reason: port.reason } });
  add('admin', { key: port.shutdown === null ? 'admin.unknown' : port.shutdown ? 'admin.off' : 'admin.on' });

  if (layer2) {
    add('mode', { key: port.mode === null ? 'mode.unset' : KNOWN_MODES.has(port.mode) ? `mode.${port.mode}` : 'mode.raw', vars: { mode: port.mode } },
      port.modeSource !== 'config' && port.mode && from(port.modeSource));

    if (port.mode !== 'trunk' && port.mode !== 'routed') {
      if (port.vlan) add('vlan', { key: 'vlan.one', vars: { vlan: vlan(port.vlan.id) } }, from(port.vlan.source));
      else add('vlan', { key: port.template ? 'vlan.template' : 'vlan.unknown', vars: { template: port.template } });
      if (port.voiceVlan) add('voice', { key: 'vlan.one', vars: { vlan: vlan(port.voiceVlan) } });
    }
    if (port.mode === 'trunk') {
      if (!port.allowedVlans) add('allowed', { key: 'vlan.noConfig' });
      else if (port.allowedSource === 'default') add('allowed', { key: 'allowed.all' }, from('default'));
      else if (!port.allowedVlans.length) add('allowed', { key: 'allowed.none' });
      else add('allowed', { key: 'allowed.list', vars: { list: port.allowedVlans } });
      add('native', port.nativeVlan ? { key: 'vlan.one', vars: { vlan: vlan(port.nativeVlan.id) } } : { key: 'vlan.noConfig' }, from(port.nativeVlan?.source));
    }
  }

  if (port.channel) {
    const { id, mode } = port.channel;
    add('channel', { key: mode ? `channel.${CHANNEL_PROTOCOL[mode]}` : 'channel.plain', vars: { id, mode } });
  }
  if (port.kind === 'port-channel') {
    const members = sw.ports.filter((p) => p.channel?.id === port.port).map((p) => p.id);
    add('members', members.length ? { key: 'members.list', vars: { list: members.join(', ') } } : { key: 'members.unknown' });
  }

  const speed = readSpeed(port.speed);
  if (speed) {
    const duplex = /half/.test(port.duplex ?? '') ? 'half' : /full/.test(port.duplex ?? '') ? 'full' : null;
    add('speed', { key: speed.negotiated ? 'speed.negotiated' : 'speed.plain', vars: { value: speed.value, unit: speed.unit } }, duplex && { key: `duplex.${duplex}` });
  }
  if (port.media) add('media', { key: 'plain', vars: { text: port.media } });
  if (port.ip) add('ip', port.ip === 'dhcp' ? { key: 'ip.dhcp' } : { key: 'plain', vars: { text: port.ip } });

  const p = port.protection;
  const active = ['portfast', 'bpdufilter', 'rootguard', 'stormControl', 'dhcpTrust', 'arpTrust', 'dot1x'].filter((k) => p[k]).map((k) => ({ key: `protect.${k}` }));
  if (p.bpduguard) active.push({ key: 'protect.bpduguard' });
  if (p.portSecurity) active.push(p.portSecurityMax ? { key: 'protect.portSecurityMax', vars: { n: p.portSecurityMax } } : { key: 'protect.portSecurity' });
  if (port.poeOff) active.push({ key: 'protect.poeOff' });
  if (active.length) add('protect', ...active);

  if (port.notes.length) add('notes', ...port.notes.map((n) => ({ key: `note.${n.key}`, vars: n })));
  return facts;
}
