// The example files: up to date, made up, and free of leaks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { EXAMPLES } from '../../scripts/examples.mjs';
import { EXAMPLE_SECRETS } from '../shared/secrets.js';
import { analyze, redactText } from '../../app/js/core/model.js';

const read = (name) => readFile(new URL(`../../app/examples/${name}`, import.meta.url), 'utf8');
const dump = (value) => JSON.stringify(value, (key, v) => (v instanceof Map ? [...v] : v));

for (const name of Object.keys(EXAMPLES)) {
  test(`${name} is up to date (run "npm run examples")`, async () => {
    assert.equal(await read(name), EXAMPLES[name]());
  });

  test(`${name} only uses addresses reserved for documentation`, async () => {
    for (const [ip] of (await read(name)).matchAll(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g)) {
      assert.match(ip, /^(?:192\.0\.2|198\.51\.100|203\.0\.113|255\.255\.\d+)\.\d+$/);
    }
  });

  test(`${name}: no secret survives in the analysis or the redacted text`, async () => {
    const raw = await read(name);
    const out = dump(analyze(raw)) + redactText(raw);
    for (const secret of EXAMPLE_SECRETS) assert.ok(!out.includes(secret), secret);
  });

  // The text field holds the redacted text, which is then analysed.
  test(`${name}: the redacted text gives the same picture as the original`, async () => {
    const raw = await read(name);
    assert.equal(dump(analyze(redactText(raw))), dump(analyze(raw)));
  });
}

test('every listed secret really occurs in an example', async () => {
  const all = (await Promise.all(Object.keys(EXAMPLES).map(read))).join('\n');
  for (const secret of EXAMPLE_SECRETS) assert.ok(all.includes(secret), secret);
});

test('the examples show what they are meant to show', async () => {
  const [office, lab, capture] = (await Promise.all(['office.txt', 'lab.txt', 'capture.txt'].map(read))).map(analyze);
  const states = (sw) => new Set(sw.ports.filter((p) => p.kind === 'front').map((p) => p.state));
  assert.deepEqual([...states(office)].sort(), ['connected', 'disabled', 'err-disabled', 'notconnect']);
  assert.deepEqual(office.unknown, []);
  assert.equal(office.vlans.find((v) => v.id === 70).name, null);
  assert.equal(lab.has.status, false);
  assert.deepEqual([...states(lab)].sort(), ['disabled', 'unknown']);
  assert.equal(capture.unknown.length, 2);
});
