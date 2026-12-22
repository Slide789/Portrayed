import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../../app/js/core/model.js';
import { layoutFronts } from '../../app/js/core/layout.js';
import { drawFront } from '../../app/js/core/draw.js';
import { isDocumented, socketInUse } from '../../app/js/core/fronts.js';
import { MODELS } from '../../app/js/core/models.js';

const all = (node) => (typeof node === 'string' ? [] : [node, ...node.children.flatMap(all)]);
const range = (type, count) => Array.from({ length: count }, (_, i) => `${type}${i + 1}`);

/** Draws a model with every port named and returns the socket positions. */
function socketsOf(model, names) {
  const sw = analyze(names.map((n) => `interface ${n}\n!`).join('\n'));
  const front = layoutFronts(sw, { model })[0];
  assert.ok(front.modelFits, model);
  const tree = drawFront(front, { describe: (p) => p.id });
  const at = (id) => all(all(tree).find((n) => n.attrs['data-port'] === id)).filter((n) => n.attrs.class === 'port-hit').map((n) => n.attrs);
  return { at, width: tree.attrs.width };
}

test('every model that has no source for its front is known by name', () => {
  assert.deepEqual(MODELS.filter((m) => !isDocumented(m)).map((m) => m.id).sort(), [
    'C2960L-16PS', 'C2960L-16TS', 'C2960L-8PS', 'C2960L-8TS', 'C2960L-SM-16PS', 'C2960L-SM-16TS', 'C2960L-SM-8PS', 'C2960L-SM-8TS',
    'C2960X-24PSQ', 'C2960X-24TS-LL', 'C2960X-48TS-LL',
    'C3650-12X48FD', 'C3650-12X48UR', 'C3650-8X24PD',
    'C3850-24P', 'C3850-24T', 'C3850-24U', 'C3850-48XS',
    'C9200-24PXG', 'C9200-48PXG',
    'C9300-24S', 'C9300L-24UXG-2Q', 'C9300L-24UXG-4X', 'C9300L-48UXG-2Q', 'C9300L-48UXG-4X', 'C9300LM-24U-4Y',
    'C9300X-12Y', 'C9300X-24HX', 'C9300X-48HX', 'C9300X-48HXN', 'C9300X-48TX',
  ].sort());
});

test('24-port models have a blank panel on the left', () => {
  const { at, width } = socketsOf('C9300-24P', range('Gi1/0/', 24));
  assert.ok(at('Gi1/0/1')[0].x > width * 0.4);
  const small = socketsOf('C9300-48P', range('Gi1/0/', 48));
  assert.ok(small.at('Gi1/0/1')[0].x < small.width * 0.1);
});

test('the 3850-24XU has its ports in the middle', () => {
  const { at, width } = socketsOf('C3850-24XU', range('Te1/0/', 24));
  assert.ok(at('Te1/0/1')[0].x > width * 0.2);
  assert.ok(at('Te1/0/23')[0].x < width * 0.65);
});

test('odd ports are above even ports, single rows count from left to right', () => {
  const two = socketsOf('C9200L-48P-4X', range('Gi1/0/', 48));
  assert.equal(two.at('Gi1/0/1')[0].x, two.at('Gi1/0/2')[0].x);
  assert.ok(two.at('Gi1/0/1')[0].y < two.at('Gi1/0/2')[0].y);
  const one = socketsOf('C3850-24S', range('Gi1/0/', 24));
  assert.equal(one.at('Gi1/0/1')[0].y, one.at('Gi1/0/2')[0].y);
  assert.ok(one.at('Gi1/0/1')[0].x < one.at('Gi1/0/2')[0].x);
});

test('uplinks are in a row, in a square or shared between two sockets', () => {
  const row = socketsOf('C9300L-48P-4X', [...range('Gi1/0/', 48), ...range('Te1/1/', 4)]);
  assert.equal(new Set([1, 2, 3, 4].map((n) => row.at(`Te1/1/${n}`)[0].y)).size, 1);
  const square = socketsOf('C2960X-48TS-L', range('Gi1/0/', 52));
  assert.equal(square.at('Gi1/0/49')[0].x, square.at('Gi1/0/50')[0].x);
  assert.ok(square.at('Gi1/0/49')[0].x < square.at('Gi1/0/51')[0].x);
  const dual = socketsOf('C2960-24TC', [...range('Fa0/', 24), ...range('Gi0/', 2)]);
  assert.equal(dual.at('Gi0/1').length, 2);
  assert.equal(dual.at('Gi0/1')[0].x, dual.at('Gi0/1')[1].x);
});

test('on the 2960G the shared ports are the last four of 24 and 48', () => {
  const { at } = socketsOf('C2960G-24TC', range('Gi0/', 24));
  assert.equal(at('Gi0/20').length, 1);
  assert.equal(at('Gi0/21').length, 2);
  assert.equal(socketsOf('C2960G-48TC', range('Gi0/', 48)).at('Gi0/45').length, 2);
});

test('the 2960G-8TC has seven ports and one that is shared', () => {
  const { at } = socketsOf('C2960G-8TC', range('Gi0/', 8));
  assert.equal(at('Gi0/7').length, 1);
  assert.equal(at('Gi0/8').length, 2);
  assert.equal(at('Gi0/1')[0].y, at('Gi0/2')[0].y);
});

test('no two sockets of any model overlap', () => {
  for (const model of MODELS) {
    const sw = analyze('interface GigabitEthernet1/0/1\n!');
    const tree = drawFront(layoutFronts(sw, { model: model.id })[0]);
    const boxes = all(tree).filter((n) => n.attrs.class === 'port-hit').map((n) => n.attrs);
    for (const [i, a] of boxes.entries()) {
      assert.ok(a.x > 0 && a.x + a.width < tree.attrs.width, model.id);
      for (const b of boxes.slice(i + 1)) assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y, model.id);
    }
  }
});

test('network modules have one row of four or two rows', () => {
  const four = socketsOf('C9300-48P', [...range('Gi1/0/', 48), ...range('Gi1/1/', 4)]);
  assert.equal(four.at('Gi1/1/1')[0].y, four.at('Gi1/1/2')[0].y);
  const eight = socketsOf('C9300-48P', [...range('Gi1/0/', 48), ...range('Te1/1/', 8)]);
  assert.ok(eight.at('Te1/1/1')[0].y < eight.at('Te1/1/2')[0].y);
});

test('the socket in use is only named when the status names it', () => {
  assert.equal(socketInUse({ media: '1000BaseSX SFP' }), 'sfp');
  assert.equal(socketInUse({ media: '10/100/1000BaseTX' }), 'rj45');
  assert.equal(socketInUse({ media: 'Not Present' }), null);
  assert.equal(socketInUse(null), null);
});
