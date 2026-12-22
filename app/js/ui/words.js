// Short phrases about ports that several parts of the page need.
import { t } from '../i18n.js';
import { formatVlanList } from '../core/vlans.js';

export function vlanLabel(id, sw) {
  const name = sw.vlans.find((v) => v.id === id)?.name;
  return name ? `VLAN ${id} (${name})` : `VLAN ${id}`;
}

export function modeText(port) {
  if (port.mode === null) return t('short.unset');
  return ['access', 'trunk', 'routed'].includes(port.mode) ? t(`short.${port.mode}`) : port.mode;
}

export function vlanText(port) {
  if (port.mode === 'trunk') return port.allowedVlans ? formatVlanList(port.allowedVlans) || '–' : t('short.unknown');
  if (port.mode === 'routed') return '–';
  return port.vlan ? String(port.vlan.id) : t('short.unknown');
}

/** One sentence for screen readers. */
export function portSummary(port, sw) {
  const parts = [port.id];
  if (port.mode === 'trunk' || port.mode === 'routed') parts.push(modeText(port));
  else parts.push(port.vlan ? vlanLabel(port.vlan.id, sw) : `VLAN ${t('short.unknown')}`);
  parts.push(t(`state.${port.state}`));
  if (port.channel) parts.push(`Port-channel ${port.channel.id}`);
  if (port.description) parts.push(port.description);
  return parts.join(', ');
}

/** What stands on the name plate, with the number of a stack member. */
export function frontLabel(sw, front) {
  const inStack = new Set(sw.ports.filter((p) => p.kind === 'front').map((p) => p.member)).size > 1;
  return [sw.hostname, inStack && t('result.member', { n: front.member })].filter(Boolean).join('  ');
}
