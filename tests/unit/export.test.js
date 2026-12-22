import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { analyze } from '../../app/js/core/model.js';
import { anonymize } from '../../app/js/core/anonymize.js';
import { CSV_COLUMNS, csvCell, fileName, portsCsv } from '../../app/js/core/export-csv.js';
import { drawPicture, fontsFor, svgFile } from '../../app/js/core/export-picture.js';
import { layoutFronts } from '../../app/js/core/layout.js';
import { vlanColors } from '../../app/js/core/colors.js';
import { EXAMPLE_SECRETS } from '../shared/secrets.js';

const words = { column: (k) => k, state: (k) => k, mode: (p) => p.mode ?? 'unset', yes: 'yes', no: 'no', unknown: 'unknown', name: 'unnamed' };
const pictureWords = { title: 'T', subtitle: '', state: (k) => k, vlans: 'VLANs', noName: '-', label: () => 'L', describe: (p) => `${p.id} ${p.description ?? ''}` };
const picture = (sw) => svgFile(drawPicture([{ sw, fronts: layoutFronts(sw) }], vlanColors(sw.vlans), { ...pictureWords, title: sw.hostname ?? '' }));
const example = (name) => readFile(new URL(`../../app/examples/${name}.txt`, import.meta.url), 'utf8');
const config = (...lines) => analyze(['hostname SW-Test', '!', ...lines, '!', 'end'].join('\n'));

/** The rows of a CSV as objects. */
function rows(csv, separator = ',') {
  const [head, ...lines] = csv.replace('\uFEFF', '').trimEnd().split('\r\n').map((line) => line.slice(1, -1).split(`"${separator}"`).map((c) => c.replaceAll('""', '"')));
  return lines.map((cells) => Object.fromEntries(head.map((name, i) => [name, cells[i]])));
}

test('cells that a spreadsheet would run as a formula are made harmless', () => {
  for (const bad of ['=1+1', '+49 30 1', '-x', '@SUM(A1)', '\t=1', ' =1', '\u00A0=1', '＝1+1', '＠x']) assert.ok(csvCell(bad).startsWith('"\''), bad);
  assert.equal(csvCell('Raum 2-11'), '"Raum 2-11"');
  assert.equal(csvCell('a "b"; c, d'), '"a ""b""; c, d"');
  assert.equal(csvCell('a\r\n=1'), '"a =1"');
  assert.equal(csvCell(null), '""');
});

test('the port list says "unknown" where the text says nothing', () => {
  const sw = config('interface GigabitEthernet1/0/1', ' description =HYPERLINK("http://192.0.2.1")', ' switchport access vlan 10', ' switchport voice vlan 40', '!',
    'interface GigabitEthernet1/0/2', ' switchport trunk allowed vlan 1-12', ' switchport mode trunk', ' shutdown', '!', 'interface Vlan10', ' ip address 192.0.2.5 255.255.255.0');
  const list = rows(portsCsv(sw, words));
  assert.deepEqual(Object.keys(list[0]), CSV_COLUMNS);
  const [a, b, svi] = ['Gi1/0/1', 'Gi1/0/2', 'Vl10'].map((id) => list.find((r) => r.port === id));
  assert.deepEqual([a.link, a.enabled, a.vlan, a.voice, a.allowed, a.speed], ['unknown', 'yes', '10', '40', '', '']);
  assert.equal(a.description, '\'=HYPERLINK("http://192.0.2.1")');
  assert.deepEqual([b.enabled, b.vlan, b.allowed, b.native], ['no', '', 'VLAN 1-12', '1']);
  assert.match(svi.ip, /192\.0\.2\.5/);
  assert.equal(rows(portsCsv(sw, words, { separator: ';' }), ';').length, list.length);
});

test('file names are safe', () => {
  assert.equal(fileName('SW-Etage2', 'front.png'), 'SW-Etage2-front.png');
  assert.equal(fileName('../../etc/passwd', 'a.csv'), 'etc-passwd-a.csv');
  assert.equal(fileName('<b>', 'a.csv'), 'b-a.csv');
  assert.equal(fileName(null, 'a.csv'), 'switch-a.csv');
});

test('host name and addresses are replaced everywhere, the same one alike', () => {
  const sw = config('vlan 10', ' name sw-test_x', '!', 'interface GigabitEthernet1/0/1', ' description von SW-TEST zu 192.0.2.7, 192.0.2.8 und 192.0.2.7', '!',
    'interface GigabitEthernet1/0/2', ' description 2001:db8::1 00:11:22:aa:bb:cc 0011.22aa.bbcc SW-Test2', '!', 'interface Vlan10', ' ip address 192.0.2.7 255.255.255.0');
  const out = anonymize(sw, { hostname: true, addresses: true });
  const by = (id) => out.ports.find((p) => p.id === id);
  assert.equal(out.hostname, 'switch');
  assert.equal(by('Gi1/0/1').description, 'von switch zu address-1, address-2 und address-1');
  assert.equal(by('Gi1/0/2').description, 'address-3 address-4 address-5 SW-Test2');
  assert.match(by('Vl10').ip, /^address-1/);
  assert.equal(sw.hostname, 'SW-Test', 'the original stays as it is');
});

test('descriptions and VLAN names can be left out', async () => {
  const sw = analyze(await example('office'));
  const out = anonymize(sw, { descriptions: true, vlanNames: true });
  const files = picture(out) + portsCsv(out, words);
  for (const { description } of sw.ports) if (description) assert.ok(!files.includes(description), description);
  for (const { name } of sw.vlans) if (name && name !== 'default') assert.ok(!files.includes(name), name);
});

for (const name of ['office', 'lab', 'capture', 'stack']) {
  test(`${name}: no secret and no original line in any export`, async () => {
    const sw = anonymize(analyze(await example(name)));
    const files = picture(sw) + portsCsv(sw, words) + JSON.stringify(sw);
    for (const secret of EXAMPLE_SECRETS) assert.ok(!files.includes(secret), secret);
    assert.ok(!files.includes('switchport'));
  });

  test(`${name}: gradient names are unique in the picture`, async () => {
    const ids = [...picture(analyze(await example(name))).matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length);
  });
}

test('pasted text stays text in the SVG file', () => {
  const sw = config('interface GigabitEthernet1/0/1', ' description "><script>alert(1)</script>&\u0001');
  const svg = picture(sw);
  assert.ok(!svg.includes('<script'));
  assert.ok(svg.includes('&quot;&gt;&lt;script&gt;'));
  assert.ok(!/[\u0000-\u0008]| (?:class|tabindex|on\w+)=/.test(svg));
});

test('fonts for other Latin letters are only added when they are needed', () => {
  const tree = (text) => ({ tag: 'svg', attrs: {}, children: [text] });
  assert.equal(fontsFor(tree('Büro')).length, 3);
  assert.equal(fontsFor(tree('Łódź')).length, 6);
});
