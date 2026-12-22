import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze } from '../../app/js/core/model.js';
import { layoutFronts } from '../../app/js/core/layout.js';
import { chipLabel, drawFront } from '../../app/js/core/draw.js';
import { DEFAULT_VLAN, PALETTE, VLAN_TEXT, vlanColors } from '../../app/js/core/colors.js';
import { describePort, readSpeed } from '../../app/js/core/describe.js';
import { MODELS } from '../../app/js/core/models.js';
import en from '../../app/js/locales/en.js';
import de from '../../app/js/locales/de.js';

const example = (name) => analyze(readFileSync(new URL(`../../app/examples/${name}.txt`, import.meta.url), 'utf8'));
const all = (node) => (typeof node === 'string' ? [] : [node, ...node.children.flatMap(all)]);
const texts = (node) => all(node).filter((n) => n.tag === 'text').map((n) => n.children[0]);

function draw(sw, model) {
  return drawFront(layoutFronts(sw, { model })[0], { colors: vlanColors(sw.vlans), label: sw.hostname ?? '', describe: (p) => p.id });
}

test('every port is drawn once, with its number and VLAN', () => {
  const sw = example('office');
  const groups = all(draw(sw)).filter((n) => n.attrs['data-port']);
  assert.equal(groups.length, 52);
  const p25 = groups.find((g) => g.attrs['data-port'] === 'Gi1/0/25');
  assert.deepEqual(texts(p25), ['25', '30']);
  assert.ok(texts(groups.find((g) => g.attrs['data-port'] === 'Te1/1/1')).includes('Po1'));
});

test('sockets do not overlap, for any model', () => {
  const sw = analyze('interface GigabitEthernet1/0/1');
  for (const { id } of MODELS) {
    const tree = draw(sw, id);
    const rings = all(tree).filter((n) => n.attrs.class === 'port-hit').map((n) => n.attrs);
    const spots = new Set(rings.map((r) => `${r.x},${r.y}`));
    assert.equal(spots.size, rings.length, id);
    for (const r of rings) assert.ok(r.x > 28 && r.x + r.width < tree.attrs.width - 28, id);
    const row = rings.filter((r) => r.y === rings[0].y).sort((a, b) => a.x - b.x);
    row.slice(1).forEach((r, i) => assert.ok(r.x >= row[i].x + row[i].width, `${id}: ${r.x}`));
  }
});

test('the label strip names the VLAN, a trunk, a routed port or nothing', () => {
  assert.equal(chipLabel({ mode: 'access', vlan: { id: 4094 } }).text, '4094');
  assert.equal(chipLabel({ mode: 'trunk' }).text, 'Trunk');
  assert.equal(chipLabel({ mode: 'routed' }).text, 'L3');
  assert.equal(chipLabel({ mode: null, vlan: null }).text, '?');
  assert.equal(chipLabel(null).text, '?');
});

test('text from the switch stays text', () => {
  const sw = analyze('hostname <img/src=x>\ninterface Gi1/0/1\n description <b>x</b>');
  const tree = draw(sw);
  assert.ok(texts(tree).includes('<img/src=x>'));
  assert.ok(!all(tree).some((n) => ['img', 'b'].includes(n.tag)));
});

test('VLAN numbers are readable on every VLAN colour', () => {
  const channel = (hex, i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const light = (hex) => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
  for (const color of [...PALETTE, DEFAULT_VLAN]) assert.ok((light(color) + 0.05) / (light(VLAN_TEXT) + 0.05) >= 7, color);
  assert.equal(new Set(PALETTE).size, PALETTE.length);
});

test('speeds are read correctly', () => {
  assert.deepEqual(readSpeed('a-1000'), { value: '1000', unit: 'Mbit/s', negotiated: true });
  assert.deepEqual(readSpeed('10G'), { value: '10', unit: 'Gbit/s', negotiated: false });
  assert.deepEqual(readSpeed('a-2.5G').value, '2.5');
  assert.equal(readSpeed('auto'), null);
});

test('both languages have the same texts, and every fact has one', () => {
  assert.deepEqual(Object.keys(de).sort(), Object.keys(en).sort());
  for (const key of Object.keys(en)) assert.equal(typeof de[key] === 'function' || typeof en[key] === 'function' ? 'x' : (de[key].match(/\{\w+\}/g) ?? []).sort().join(), typeof de[key] === 'function' || typeof en[key] === 'function' ? 'x' : (en[key].match(/\{\w+\}/g) ?? []).sort().join(), key);
  const missing = new Set();
  for (const sw of ['office', 'lab', 'capture'].map(example)) {
    for (const port of sw.ports) {
      for (const { term, lines } of describePort(port, sw)) {
        for (const key of [`term.${term}`, ...lines.map((l) => l.key)]) if (!(key in en)) missing.add(key);
      }
    }
  }
  assert.deepEqual([...missing], []);
});

test('an unknown link is explained, a missing link is worded carefully', () => {
  const lab = example('lab');
  const link = (sw, id) => describePort(sw.ports.find((p) => p.id === id), sw).find((f) => f.term === 'link').lines[0].key;
  assert.equal(link(lab, 'Fa0/1'), 'link.unknown');
  assert.equal(link(example('office'), 'Gi1/0/5'), 'link.notconnect');
});
