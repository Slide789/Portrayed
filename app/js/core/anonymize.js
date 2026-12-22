// Replaces names that say something about a network before anything is
// exported. Works on the analysed switch, so the picture and the port list
// are always made from the same, already cleaned data.

export const NEUTRAL_NAME = 'switch';

const IPV4 = String.raw`(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?![\w.]*\d)`;
const IPV6_OR_MAC = String.raw`(?<![\w:])(?=[\da-f:]*:[\da-f]*:)[\da-f:]{3,}(?![\w:])`;
const CISCO_MAC = String.raw`(?<![\w.])[\da-f]{4}\.[\da-f]{4}\.[\da-f]{4}(?![\w.]*\w)`;
const ADDRESS = new RegExp(`${IPV4}|${IPV6_OR_MAC}|${CISCO_MAC}`, 'gi');
const isMask = (address) => /^255\./.test(address);

/** A function that replaces addresses, the same one always by the same name. */
function addressReplacer() {
  const seen = new Map();
  return (text) => text.replace(ADDRESS, (address) => {
    if (isMask(address)) return address;
    const key = address.toLowerCase();
    if (!seen.has(key)) seen.set(key, `address-${seen.size + 1}`);
    return seen.get(key);
  });
}

/**
 * Returns a copy of the switch without the chosen details. The original lines
 * are always left out: exports never contain them.
 * options: { hostname, addresses, descriptions, vlanNames }, true = remove.
 */
export function anonymize(sw, options) {
  return anonymizeAll([sw], options)[0];
}

/** The same for several switches, which often name each other. */
export function anonymizeAll(switches, { hostname = false, addresses = false, descriptions = false, vlanNames = false } = {}) {
  const steps = [];
  const newNames = switches.map((_, i) => (switches.length > 1 ? `${NEUTRAL_NAME}-${i + 1}` : NEUTRAL_NAME));
  if (hostname) {
    switches.forEach((sw, i) => {
      if (!sw.hostname) return;
      const name = sw.hostname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp(`(?<![\\p{L}\\p{N}_-])${name}(?![\\p{L}\\p{N}_-])`, 'giu');
      steps.push((text) => text.replace(pattern, newNames[i]));
    });
  }
  if (addresses) steps.push(addressReplacer());
  const clean = (text) => (text ? steps.reduce((out, step) => step(out), text) : text);
  return switches.map((sw, i) => ({
    ...sw,
    hostname: hostname ? (sw.hostname && newNames[i]) : clean(sw.hostname),
    globals: [],
    unknown: [],
    otherHosts: [],
    ports: sw.ports.map((port) => ({
      ...port,
      description: descriptions ? null : clean(port.description),
      ip: clean(port.ip),
      settings: null, statusName: null,
      configLines: [], statusLine: null, briefLine: null, unknownLines: [],
    })),
    vlans: sw.vlans.map((vlan) => ({ ...vlan, name: vlanNames ? null : clean(vlan.name) })),
  }));
}
