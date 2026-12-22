import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../../app/js/core/model.js';
import { layoutFronts } from '../../app/js/core/layout.js';
import { MODELS, findModel, getModel } from '../../app/js/core/models.js';

const range = (type, from, to) => Array.from({ length: to - from + 1 }, (_, i) => `${type}${from + i}`);
const switchWith = (...names) => analyze(names.flat().map((n) => `interface ${n}\n!`).join('\n'));
const shape = (front) => [front.down.length, front.up.length];

test('separates uplinks without knowing the model', () => {
  const cases = [
    [[range('Gi1/0/', 1, 28)], [24, 4]],
    [[range('Gi1/0/', 1, 52)], [48, 4]],
    [[range('Fa0/', 1, 24), range('Gi0/', 1, 2)], [24, 2]],
    [[range('Gi1/0/', 1, 48), range('Te1/1/', 1, 4)], [48, 4]],
    [[range('Gi1/0/', 1, 50), range('Te1/0/', 1, 2)], [48, 2]],
    [[range('Tw1/0/', 1, 36), range('Te1/0/', 37, 48)], [48, 0]],
  ];
  for (const [names, expected] of cases) assert.deepEqual(shape(layoutFronts(switchWith(...names))[0]), expected, names[0][0]);
});

test('ports that are missing in the text are not invented', () => {
  const [front] = layoutFronts(switchWith('Gi1/0/1', 'Gi1/0/5'));
  assert.deepEqual(front.down.map((s) => s.n), [1, 5]);
});

test('a chosen model adds its other sockets as unknown', () => {
  const [front] = layoutFronts(switchWith('Gi1/0/1', 'Gi1/0/5'), { model: 'C9200L-24T-4G' });
  assert.deepEqual(shape(front), [24, 4]);
  assert.equal(front.down[0].port.id, 'Gi1/0/1');
  assert.equal(front.down[1].port, null);
});

test('a model that is too small for the text is not forced on it', () => {
  const [front] = layoutFronts(switchWith(range('Gi1/0/', 1, 52)), { model: 'C2960X-24TS-L' });
  assert.equal(front.modelFits, false);
  assert.deepEqual(shape(front), [48, 4]);
});

test('interfaces of one uplink cage share a slot, the one in use is on top', () => {
  const sw = analyze(`interface GigabitEthernet1/0/1
interface GigabitEthernet1/1/1
interface TenGigabitEthernet1/1/1
Port      Name               Status       Vlan       Duplex  Speed Type
Te1/1/1                      connected    trunk        full    10G SFP-10GBase-SR`);
  const [front] = layoutFronts(sw);
  assert.equal(front.up.length, 1);
  assert.equal(front.up[0].port.id, 'Te1/1/1');
  assert.deepEqual(front.up[0].others.map((p) => p.id), ['Gi1/1/1']);
});

test('two uplinks in use are never hidden behind each other', () => {
  const sw = analyze(`Port      Name               Status       Vlan       Duplex  Speed Type
Gi1/1/1                      connected    trunk        full   1000 1000BaseSX
Te1/1/1                      connected    trunk        full    10G SFP-10GBase-SR`);
  assert.deepEqual(layoutFronts(sw)[0].up.map((s) => s.port.id).sort(), ['Gi1/1/1', 'Te1/1/1']);
});

test('every front port of the text is in the picture', () => {
  const names = [range('Gi1/0/', 1, 52), range('Te1/0/', 1, 2), range('Gi2/0/', 1, 28), range('Te2/1/', 1, 8)];
  const drawn = layoutFronts(switchWith(...names)).flatMap((f) => [...f.down, ...f.up]).flatMap((s) => [s.port, ...s.others]).map((p) => p.id);
  assert.deepEqual(drawn.sort(), names.flat().sort());
});

test('finds the model in part numbers from the text', () => {
  const id = (text) => findModel(text)?.id ?? null;
  assert.equal(id('WS-C2960X-48TS-L'), 'C2960X-48TS-L');
  assert.equal(id('WS-C2960X-48TS-LL'), 'C2960X-48TS-LL');
  assert.equal(id('ws-c3650-48pq-e'), 'C3650-48PQ');
  assert.equal(id('c9300l-48t-4x'), 'C9300L-48T-4X');
  assert.equal(id('C9200-24T-A'), 'C9200-24T');
  assert.equal(id('WS-C4500X-32'), 'C4500X-32SFP+');
  assert.equal(id('WS-C2924-XL-EN'), 'C2924-XL');
  assert.equal(id('ME-3400E-24TS-M'), 'ME-3400E-24TS');
  assert.equal(id('N9K-C9336C'), null);
  assert.equal(id(undefined), null);
});

test('the faster name of an uplink cage stays with its cage', () => {
  const sw = switchWith(range('Gi1/0/', 1, 16), range('Te1/0/', 1, 2));
  const [front] = layoutFronts(sw, { model: 'C3560CX-12PD' });
  assert.ok(front.modelFits);
  assert.deepEqual(front.up.map((s) => [s.port, ...s.others].map((p) => p.id).sort()), [['Gi1/0/13'], ['Gi1/0/14'], ['Gi1/0/15', 'Te1/0/1'], ['Gi1/0/16', 'Te1/0/2']]);
});

test('an X2 slot shows two cages only while a converter is in use', () => {
  const names = [...range('Gi0/', 1, 28), ...range('Te0/', 1, 2)];
  const lines = (live) => names.map((n) => `${n.padEnd(10)}${''.padEnd(19)}${(live.includes(n) ? 'connected' : 'notconnect').padEnd(13)}1          a-full a-1000 1000BaseSX SFP`).join('\n');
  const up = (...live) => layoutFronts(analyze(`Port      Name               Status       Vlan       Duplex  Speed Type\n${lines(live)}`), { model: 'C3560E-24TD' })[0].up;
  assert.deepEqual(up('Te0/1').map((s) => s.port.id), ['Te0/1', 'Te0/2']);
  assert.deepEqual(up('Te0/1', 'Gi0/27').map((s) => [s.n, s.port.id]), [[5, 'Te0/1'], [3, 'Gi0/27'], [4, 'Gi0/28']]);
  const all = up('Gi0/26').flatMap((s) => [s.port, ...s.others]).map((p) => p.id);
  assert.deepEqual(all.sort(), [...range('Gi0/', 25, 28), 'Te0/1', 'Te0/2']);
});

test('the model list is consistent', () => {
  assert.equal(new Set(MODELS.map((m) => m.id)).size, MODELS.length);
  for (const m of MODELS) {
    assert.ok(m.down >= (m.id === 'ME-3400EG-2CS' ? 2 : 7) && m.down <= 48, m.id);
    // The port count is part of the name of nearly every model. Some counts
    // include the uplinks or the module, and some names add up several kinds of ports.
    const sums = { 'C4500X-24X': 16, 'C4500X-40X': 32, 'C9500X-28C8D': 36, 'IE-4010-16S12P': 28, 'IE-4010-4S24P': 28, 'IE-5000-12S12P-10G': 28, 'IE-5000-16S12P': 28 };
    const whole = /^(C2960G|C4928|C4948$|C2924C|C3550-12T|IE-)/.test(m.id);
    const count = /^C\d\d(\d\d)(?:[CG]?-XL|-10GE|$)/.exec(m.id) ?? /-(?:SM-|F-?)?(?:\d+X(?=\d))?(\d+)|\+(\d+)/.exec(m.id.replace(/^[MI]E-/, ''));
    assert.equal(sums[m.id] ?? Number(count[1] ?? count[2]), (whole ? m.down + m.up : m.down) - (m.id === 'C4928-10GE' ? 2 : 0), m.id);
    const uplinks = /-(\d)[GXYQ]$/.exec(m.id);
    if (uplinks) assert.equal(Number(uplinks[1]), m.up, m.id);
    assert.equal(getModel(m.id), m);
  }
});
