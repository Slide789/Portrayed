import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { analyze, analyzeAll } from '../../app/js/core/model.js';
import { changedIds, compareSwitch, groupChanges, pairSwitches } from '../../app/js/core/compare.js';

const G = 'GigabitEthernet1/0/';
const iface = (n, ...lines) => [`interface ${G}${n}`, ...lines.map((l) => ` ${l}`), '!'].join('\n');
const config = (...parts) => `hostname SW1\n!\n${parts.join('\n')}\nend\n`;
const status = (state, vlan = 10) => `SW1#show interfaces status\nPort      Name               Status       Vlan       Duplex  Speed Type\nGi1/0/1   Platz              ${state.padEnd(13)}${String(vlan).padEnd(11)}  auto   auto 10/100/1000BaseTX\n`;
const diff = (a, b) => compareSwitch(analyze(a), analyze(b));
const items = (a, b, id = 'Gi1/0/1') => (diff(a, b).ports.find((p) => p.id === id)?.items ?? []).map(({ key, before, after }) => [key, before, after]);

test('order, spelling and defaults that are written down are no change', () => {
  const a = config(iface(1, 'switchport mode access', 'switchport access vlan 10', 'spanning-tree portfast'), iface(2, 'switchport mode trunk'), iface(3));
  const b = config(iface(1, 'spanning-tree portfast edge', 'switchport  access vlan 10', 'switchport mode access', 'no shutdown'),
    iface(2, 'switchport mode trunk', 'switchport trunk native vlan 1', 'switchport trunk allowed vlan 1-4094'), iface(3, 'switchport access vlan 1'));
  assert.deepEqual(diff(a, b).ports, []);
  const long = config(iface(1, 'switchport trunk allowed vlan 10,20', 'switchport trunk allowed vlan add 30', 'switchport mode trunk'));
  assert.deepEqual(items(long, config(iface(1, 'switchport trunk allowed vlan 30,20,10', 'switchport mode trunk'))), []);
});

test('changed settings are named with both values', () => {
  const a = config(iface(1, 'description Alt', 'switchport access vlan 10', 'switchport mode access', 'spanning-tree bpduguard enable'));
  const b = config(iface(1, 'description Neu', 'switchport access vlan 20', 'switchport mode access', 'switchport voice vlan 40', 'shutdown'));
  assert.deepEqual(items(a, b), [['description', 'Alt', 'Neu'], ['enabled', true, false], ['vlan', 10, 20], ['voice', null, 40], ['bpduguard', true, null]]);
});

test('from access port to trunk', () => {
  const a = config(iface(1, 'switchport access vlan 10', 'switchport mode access'));
  const b = config(iface(1, 'switchport trunk allowed vlan 10,20', 'switchport mode trunk'));
  assert.deepEqual(items(a, b), [['mode', 'access', 'trunk'], ['vlan', 10, null], ['native', null, 1], ['allowed', null, [[10, 10], [20, 20]]]].sort((x, y) => ['mode', 'vlan', 'native', 'allowed'].indexOf(x[0]) - ['mode', 'vlan', 'native', 'allowed'].indexOf(y[0])));
});

test('VLAN lists are compared as sets', () => {
  const trunk = (list) => config(iface(1, `switchport trunk allowed vlan ${list}`, 'switchport mode trunk'));
  const [item] = diff(trunk('10,20-25'), trunk('10,22-30')).ports[0].items;
  assert.deepEqual([item.added, item.removed], [[[26, 30]], [[20, 21]]]);
});

test('lines without words of their own are shown as they are', () => {
  const a = config(iface(1, 'storm-control broadcast level 5', 'service-policy input A'));
  const b = config(iface(1, 'service-policy input A', 'storm-control broadcast level 8'));
  assert.deepEqual(items(a, b), [['lines', ['storm-control broadcast level 5'], ['storm-control broadcast level 8']]]);
});

test('a link that comes or goes is kept apart, err-disabled is not', () => {
  const base = config(iface(1, 'switchport access vlan 10'));
  const off = diff(base + status('connected'), base + status('notconnect'));
  assert.equal(off.ports[0].kind, 'link');
  assert.equal(changedIds(off).size, 0);
  assert.equal(diff(base + status('connected'), base + status('err-disabled')).ports[0].kind, 'changed');
});

test('nothing is claimed about outputs that only one text has', () => {
  const base = config(iface(1, 'switchport access vlan 10', 'description A'));
  const result = diff(base, base + status('connected', 20));
  assert.deepEqual(result.ports, []);
  assert.ok(result.incomplete);
  // Two states that only have the status table.
  const both = diff(status('connected', 10), status('connected', 20));
  assert.deepEqual(both.ports.map((p) => p.items.map((i) => i.key)), [['vlan']]);
  assert.ok(both.noConfig);
});

test('ports with a template are only compared where the text is clear', () => {
  const a = config(iface(1, 'source template OFFICE'));
  const b = config(iface(1, 'switchport access vlan 20', 'switchport mode access'));
  assert.deepEqual(items(a, b).map(([key]) => key), ['template']);
});

test('new and missing ports, but not from a text that was cut off', () => {
  const [one, two] = [config(iface(1)), config(iface(1), iface(2))];
  assert.deepEqual(diff(one, two).ports.map((p) => [p.id, p.kind]), [['Gi1/0/2', 'added']]);
  assert.deepEqual(diff(two, one).ports.map((p) => [p.id, p.kind]), [['Gi1/0/2', 'removed']]);
  const cut = diff(two, one.replace('end\n', ''));
  assert.deepEqual(cut.ports, []);
  assert.ok(cut.incomplete);
});

test('VLANs that came, went or have a new name', () => {
  const vlan = (id, name) => `vlan ${id}\n name ${name}\n!`;
  const result = diff(config(vlan(10, 'A'), vlan(20, 'B'), iface(1)), config(vlan(10, 'C'), vlan(30, 'D'), iface(1)));
  assert.deepEqual(result.vlans.map((v) => [v.id, v.kind]), [[10, 'renamed'], [20, 'removed'], [30, 'added']]);
});

test('switches are paired by name, two single ones always', () => {
  const sw = (hostname) => ({ hostname });
  const names = (pairs) => pairs.map((p) => [p.before?.hostname, p.after?.hostname]);
  assert.deepEqual(names(pairSwitches([sw('A')], [sw('B')])), [['A', 'B']]);
  assert.deepEqual(names(pairSwitches([sw('B'), sw('a')], [sw('A'), sw('C')])), [['a', 'A'], [undefined, 'C'], ['B', undefined]]);
});

test('ports with the same change are grouped', () => {
  const a = config(iface(1), iface(2), iface(3));
  const b = config(iface(1, 'shutdown'), iface(2, 'switchport access vlan 5'), iface(3, 'shutdown'));
  assert.deepEqual(groupChanges(diff(a, b).ports).map((g) => g.ids), [['Gi1/0/1', 'Gi1/0/3'], ['Gi1/0/2']]);
});

test('the example shows what it is meant to show, and nothing differs from itself', async () => {
  const read = (name) => readFile(new URL(`../../app/examples/${name}.txt`, import.meta.url), 'utf8');
  const [before, after] = (await Promise.all([read('office-before'), read('office')])).map(analyze);
  const result = compareSwitch(before, after);
  assert.deepEqual([...changedIds(result)].sort(), ['Gi1/0/19', 'Gi1/0/20', 'Gi1/0/22', 'Gi1/0/27', 'Gi1/0/32', 'Gi1/0/36', 'Gi1/0/41', 'Gi1/0/42', 'Gi1/0/43', 'Po1', 'Te1/1/1', 'Te1/1/2']);
  assert.deepEqual(result.ports.filter((p) => p.kind === 'link').map((p) => p.id), ['Gi1/0/24']);
  assert.deepEqual(result.vlans.map((v) => [v.id, v.kind]), [[50, 'renamed']]);
  for (const sw of [...analyzeAll(await read('stack')), after, analyze(await read('lab')), analyze(await read('capture'))]) {
    const own = compareSwitch(sw, sw);
    assert.deepEqual([own.ports, own.vlans], [[], []]);
  }
});
