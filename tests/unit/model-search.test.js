import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchModels } from '../../app/js/core/model-search.js';
import { MODELS } from '../../app/js/core/models.js';

const ids = (query) => searchModels(query).map((m) => m.id);

test('short names find their models', () => {
  assert.deepEqual(ids('2960G'), ['C2960G-8TC', 'C2960G-24TC', 'C2960G-48TC']);
  assert.deepEqual(ids('2960g 48'), ['C2960G-48TC']);
  assert.deepEqual(ids('48 2960g'), ['C2960G-48TC']);
});

test('spelling does not matter', () => {
  for (const query of ['C2960G-8TC', 'ws-c2960g-8tc', 'WS-C2960G-8TC-L', '2960G-8TC-L', '2960g8tc', 'Cisco Catalyst 2960G 8TC', ' 2960G-8 ']) {
    assert.deepEqual(ids(query), ['C2960G-8TC'], query);
  }
});

test('a number is only found as a whole', () => {
  assert.ok(!ids('8TC').includes('C2960G-48TC'));
  assert.ok(ids('8TC').includes('C2960-8TC'));
  assert.ok(ids('48P').includes('C9300-48P'));
});

test('a family name finds the whole family', () => {
  assert.deepEqual(ids('Catalyst 9200CX'), MODELS.filter((m) => m.family === 'Catalyst 9200CX').map((m) => m.id));
});

test('names that start with the query come first', () => {
  const found = ids('2960');
  assert.ok(found.length > 50);
  assert.ok(found[0].startsWith('C2960'));
});

test('every model finds itself, an empty query finds all, nonsense finds none', () => {
  for (const { id } of MODELS) assert.ok(ids(id).includes(id), id);
  assert.equal(searchModels('').length, MODELS.length);
  assert.equal(searchModels('  ').length, MODELS.length);
  assert.deepEqual(ids('N9K-C9336C'), []);
  assert.deepEqual(ids('<b>nexus</b>'), []);
});
