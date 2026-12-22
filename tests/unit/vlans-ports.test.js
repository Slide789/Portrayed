import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_VLANS, addVlans, countVlans, formatVlanList, hasVlan, parseVlanId, parseVlanList, removeVlans } from '../../app/js/core/vlans.js';
import { comparePorts, parsePortName, parsePortRange } from '../../app/js/core/ports.js';

test('parses VLAN lists and merges ranges', () => {
  assert.deepEqual(parseVlanList('10,20-30'), [[10, 10], [20, 30]]);
  assert.deepEqual(parseVlanList('30, 10-12,13 '), [[10, 13], [30, 30]]);
  assert.deepEqual(parseVlanList('5,15,'), [[5, 5], [15, 15]]);
  assert.equal(formatVlanList([[10, 10], [20, 30]]), '10, 20-30');
});

test('rejects VLAN lists that are not valid', () => {
  for (const bad of ['', 'abc', '10,x', '30-20', '0', '4095', '10--12', '1-99999']) assert.equal(parseVlanList(bad), null, bad);
  assert.equal(parseVlanId('4095'), null);
  assert.equal(parseVlanId('4094'), 4094);
});

test('adds and removes VLANs', () => {
  assert.deepEqual(addVlans([[10, 10]], [[11, 12], [40, 40]]), [[10, 12], [40, 40]]);
  assert.deepEqual(removeVlans(ALL_VLANS, [[100, 200]]), [[1, 99], [201, 4094]]);
  assert.deepEqual(removeVlans([[10, 20]], [[1, 4094]]), []);
  assert.equal(countVlans(ALL_VLANS), 4094);
  assert.ok(hasVlan([[20, 30]], 25));
  assert.ok(!hasVlan([[20, 30]], 31));
  assert.ok(!hasVlan(null, 1));
});

test('all spellings of a port give the same ID', () => {
  for (const name of ['Gi1/0/1', 'GigabitEthernet1/0/1', 'gigabitethernet 1/0/1', 'gig1/0/1', 'GI1/0/1']) {
    assert.equal(parsePortName(name)?.id, 'Gi1/0/1', name);
  }
  const port = parsePortName('Te2/1/4');
  assert.deepEqual([port.long, port.member, port.module, port.port, port.kind], ['TenGigabitEthernet2/1/4', 2, 1, 4, 'front']);
  assert.equal(parsePortName('TwentyFiveGigE1/1/1').id, 'Twe1/1/1');
  assert.equal(parsePortName('Tw1/0/1').long, 'TwoGigabitEthernet1/0/1');
  assert.equal(parsePortName('port-channel 12').id, 'Po12');
});

test('knows which interfaces are on the front', () => {
  const kind = (name) => parsePortName(name)?.kind;
  assert.equal(kind('Fa0/1'), 'front');
  assert.equal(kind('Fa0'), 'management');
  assert.equal(kind('Gi0/0'), 'management');
  assert.equal(kind('Vlan10'), 'vlan-interface');
  assert.equal(kind('Ap1/0/1'), 'other');
  assert.equal(kind('Po1'), 'port-channel');
  assert.equal(kind('Gi1/0/1.10'), 'other');
});

test('rejects text that is not a port', () => {
  for (const bad of ['', 'Gi', 'hello', '1/0/1', 'Gi1/0/1/2', 'T1/0/1', 'Raum 12', 'Po1/2', 'vlan']) assert.equal(parsePortName(bad), null, bad);
});

test('expands interface ranges', () => {
  assert.deepEqual(parsePortRange('Gi1/0/1 - 3, Te1/1/1').map((p) => p.id), ['Gi1/0/1', 'Gi1/0/2', 'Gi1/0/3', 'Te1/1/1']);
  assert.equal(parsePortRange('Gi1/0/5 - 2'), null);
  assert.equal(parsePortRange('Gi1/0/1 - 99999'), null);
});

test('sorts ports by switch, module and number', () => {
  const ids = ['Gi2/0/1', 'Gi1/1/1', 'Gi1/0/10', 'Gi1/0/2'].map(parsePortName).sort(comparePorts).map((p) => p.id);
  assert.deepEqual(ids, ['Gi1/0/2', 'Gi1/0/10', 'Gi1/1/1', 'Gi2/0/1']);
});
