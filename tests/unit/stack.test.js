import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { analyzeAll, redactText } from '../../app/js/core/model.js';
import { layoutFronts } from '../../app/js/core/layout.js';
import { anonymizeAll } from '../../app/js/core/anonymize.js';
import { portsCsv } from '../../app/js/core/export-csv.js';
import { mergeVlans } from '../../app/js/core/vlans.js';

const iface = (port, vlan) => `interface GigabitEthernet${port}\n switchport access vlan ${vlan}\n!\n`;
const status = (port, vlan) => `Port      Name               Status       Vlan       Duplex  Speed Type\n${port.padEnd(10)}${''.padEnd(19)}connected    ${String(vlan).padEnd(11)}a-full a-1000 10/100/1000BaseTX\n`;
const summary = (text) => analyzeAll(text).map((sw) => [sw.hostname, sw.ports.map((p) => `${p.id}:${p.vlan?.id}:${p.link}`).join(' ')]);

test('stack members become fronts of their own, each with its model', async () => {
  const [stack, single] = analyzeAll(await readFile(new URL('../../app/examples/stack.txt', import.meta.url), 'utf8'));
  assert.deepEqual(layoutFronts(stack).map((f) => [f.member, f.model.id, f.down.length, f.up.length]), [[1, 'C9200L-48P-4G', 48, 4], [2, 'C9200L-24P-4G', 24, 4]]);
  assert.deepEqual(layoutFronts(single).map((f) => [f.member, f.model.id]), [[1, 'C2960X-24TS-L']]);
});

test('several configurations: with prompts, with "end", and cut off without it', () => {
  const [a, b] = [`hostname A\n!\n${iface('1/0/1', 10)}`, `hostname B\n!\n${iface('1/0/1', 20)}`];
  const expected = [['A', 'Gi1/0/1:10:unknown'], ['B', 'Gi1/0/1:20:unknown']];
  assert.deepEqual(summary(`A#show run\n${a}end\nB#show run\n${b}end\n`), expected);
  assert.deepEqual(summary(`${a}end\n\n${b}end\n`), expected);
  assert.deepEqual(summary(`${a}${b}`), expected);
});

test('output without a host name belongs to the switch before it', () => {
  const text = `hostname A\n${iface('1/0/1', 10)}end\n${status('Gi1/0/1', 10)}\nhostname B\n${iface('1/0/1', 20)}end\n${status('Gi1/0/1', 20)}`;
  assert.deepEqual(summary(text), [['A', 'Gi1/0/1:10:connected'], ['B', 'Gi1/0/1:20:connected']]);
  // At the very beginning there is only the first switch it can belong to.
  assert.deepEqual(summary(`${status('Gi1/0/1', 10)}\nhostname A\n${iface('1/0/1', 10)}end\n`), [['A', 'Gi1/0/1:10:connected']]);
});

test('outputs of the same switch come together, even far apart', () => {
  const text = `A#show run\nhostname A\n${iface('1/0/1', 10)}end\nB#show run\nhostname B\n${iface('1/0/1', 20)}end\nA#show interfaces status\n${status('Gi1/0/1', 10)}`;
  assert.deepEqual(summary(text), [['A', 'Gi1/0/1:10:connected'], ['B', 'Gi1/0/1:20:unknown']]);
});

test('a host without any ports is named, not drawn', () => {
  const list = analyzeAll(`A#show run\nhostname A\n${iface('1/0/1', 10)}end\nB#show version\nB uptime is 2 days\n`);
  assert.deepEqual(list.map((sw) => sw.hostname), ['A']);
  assert.deepEqual(list[0].otherHosts, ['B']);
});

test('redacted text gives the same switches', async () => {
  const raw = await readFile(new URL('../../app/examples/stack.txt', import.meta.url), 'utf8');
  assert.deepEqual(summary(redactText(raw)), summary(raw));
});

test('VLANs of all switches in one list, with every name', () => {
  const sw = (...vlans) => ({ vlans: vlans.map(([id, name]) => ({ id, name })) });
  assert.deepEqual(mergeVlans([sw([20, 'A'], [30, null]), sw([10, 'X'], [20, 'B'], [30, null])]), [{ id: 10, name: 'X' }, { id: 20, name: 'A / B' }, { id: 30, name: null }]);
});

test('switches that name each other are anonymised alike, in one port list', async () => {
  const list = anonymizeAll(analyzeAll(await readFile(new URL('../../app/examples/stack.txt', import.meta.url), 'utf8')), { hostname: true });
  assert.deepEqual(list.map((sw) => sw.hostname), ['switch-1', 'switch-2']);
  assert.equal(list[0].ports.find((p) => p.id === 'Gi2/1/2').description, 'Zu switch-2');
  const csv = portsCsv(list, { column: (k) => k, state: (k) => k, mode: () => '', yes: 'y', no: 'n', unknown: '?', name: '' });
  assert.ok(!/SW-(?:Keller|Halle)/.test(csv));
  assert.match(csv, /"switch-1","Gi1\/0\/1"/);
  assert.match(csv, /"switch-2","Gi1\/0\/1"/);
});
