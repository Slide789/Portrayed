import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, redactText } from '../../app/js/core/model.js';
import { findHints, interfaceLines, missingForHints } from '../../app/js/core/hints.js';
import en from '../../app/js/locales/en.js';

const config = (...lines) => ['hostname SW1', '!', ...lines, '!', 'end'].join('\n');
const iface = (name, ...lines) => [`interface ${name}`, ...lines.map((l) => ` ${l}`), '!'].join('\n');
const G = 'GigabitEthernet1/0/';
const hints = (text) => findHints(analyze(text));
const get = (text, id) => hints(text).find((h) => h.id === id);
const texts = (hint) => hint.lines.map((l) => l.text.trim());
const STATUS = 'SW1#show interfaces status\n\nPort      Name               Status       Vlan       Duplex  Speed Type\n';
const status = (port, state, vlan) => `${port.padEnd(10)}${''.padEnd(19)}${state.padEnd(13)}${String(vlan).padEnd(11)}  auto   auto 10/100/1000BaseTX\n`;
const VLANS = 'SW1#show vlan brief\n\nVLAN Name                             Status    Ports\n---- -------------------------------- --------- -------------------------------\n1    default                          active    \n10   Clients                          active    \n';

test('Telnet is reported only where the text allows it', () => {
  const hint = get(config('line con 0', 'line vty 0 4', ' login', ' transport input telnet ssh', 'line vty 5 15', ' transport input ssh'), 'telnet');
  assert.equal(hint.level, 'important');
  assert.deepEqual(texts(hint), ['line vty 0 4', 'transport input telnet ssh']);
  assert.deepEqual(hint.commands, ['line vty 0 4', ' transport input ssh']);
  assert.ok(get(config('line vty 0 4', ' transport input all'), 'telnet'));
  // The default differs between versions, so a missing line proves nothing.
  assert.equal(get(config('line vty 0 4', ' login'), 'telnet'), undefined);
  // "transport output" is about connections from the switch.
  assert.equal(get(config('line vty 0 4', ' transport output telnet'), 'telnet'), undefined);
});

test('a well-known community is reported, survives a second pass and stays hidden', () => {
  const raw = config('snmp-server community public RO', 'snmp-server community Secr3t RW');
  for (const text of [raw, redactText(raw), redactText(redactText(raw))]) {
    const hint = get(text, 'snmpDefault');
    assert.equal(hint.lines.length, 1);
    assert.ok(!texts(hint)[0].includes('public'));
  }
  assert.equal(get(config('snmp-server community publicity RO'), 'snmpDefault'), undefined);
  assert.ok(get(config('snmp-server community private RW 10'), 'snmpDefault'));
});

test('enable password, alone and next to enable secret', () => {
  assert.equal(get(config('enable password abc'), 'enablePassword').level, 'important');
  const both = hints(config('enable secret 9 $9$abc', 'enable password 7 0822455D0A16'));
  assert.deepEqual(both.map((h) => h.id), ['enableBoth']);
  assert.deepEqual(hints(config('enable secret 9 $9$abc')), []);
});

test('plain text and type 7 passwords name the user or the line', () => {
  const text = config('username anna password 0 abc', 'username ben privilege 15 password 7 0822455D0A16', 'username cem secret 9 $9$abc', 'line vty 0 4', ' password abc');
  const plain = get(text, 'plainPassword');
  assert.deepEqual(texts(plain), ['username anna password 0 <redacted>', 'line vty 0 4', 'password <redacted>']);
  assert.ok(plain.commands.includes('username anna secret <new-password>'));
  assert.ok(plain.locks);
  const weak = get(text, 'type7');
  assert.deepEqual(texts(weak), ['username ben privilege 15 password 7 <redacted>']);
  assert.ok(!weak.commands.includes('password encryption aes'));
  assert.ok(get(config('radius server R1', ' key 7 0822455D0A16'), 'type7').commands.includes('password encryption aes'));
});

test('the unencrypted web server is reported, the encrypted one is not', () => {
  assert.ok(get(config('ip http server'), 'http'));
  assert.equal(get(config('no ip http server', 'ip http secure-server'), 'http'), undefined);
});

test('trunks: all VLANs and native VLAN 1, from the default or written down', () => {
  const text = config(iface(`${G}1`, 'switchport mode trunk'), iface(`${G}2`, 'switchport trunk allowed vlan 10,20', 'switchport trunk native vlan 99', 'switchport mode trunk'), iface(`${G}3`, 'switchport mode trunk', 'shutdown'));
  assert.deepEqual(get(text, 'trunkAll').ports, ['Gi1/0/1']);
  assert.ok(get(text, 'trunkAll').isDefault);
  assert.deepEqual(get(text, 'nativeVlan1').ports, ['Gi1/0/1']);
});

test('a port-channel stands for its members', () => {
  const text = config(iface('Port-channel1', 'switchport mode trunk'), iface(`${G}1`, 'switchport mode trunk', 'channel-group 1 mode active'));
  assert.deepEqual(get(text, 'trunkAll').ports, ['Po1']);
});

test('ports in VLAN 1, but no trunks, routed or disabled ports', () => {
  const text = config(iface(`${G}1`), iface(`${G}2`, 'switchport access vlan 10'), iface(`${G}3`, 'shutdown'), iface(`${G}4`, 'no switchport'), iface(`${G}5`, 'switchport mode trunk'));
  const hint = get(text, 'accessVlan1');
  assert.deepEqual(hint.ports, ['Gi1/0/1']);
  assert.ok(hint.isDefault);
  assert.deepEqual(texts(hint), [`interface ${G}1`]);
});

test('PortFast without BPDU Guard respects the global default', () => {
  const ports = [iface(`${G}1`, 'switchport access vlan 10', 'spanning-tree portfast'), iface(`${G}2`, 'switchport access vlan 10', 'spanning-tree portfast', 'spanning-tree bpduguard enable'), iface(`${G}3`, 'switchport access vlan 10', 'spanning-tree portfast', 'spanning-tree bpduguard disable')];
  assert.deepEqual(get(config(...ports), 'portfastNoGuard').ports, ['Gi1/0/1', 'Gi1/0/3']);
  assert.deepEqual(get(config('spanning-tree portfast bpduguard default', ...ports), 'portfastNoGuard').ports, ['Gi1/0/3']);
  assert.ok(get(config('spanning-tree portfast default'), 'portfastDefault'));
  assert.equal(get(config('spanning-tree portfast default', 'spanning-tree portfast bpduguard default'), 'portfastDefault'), undefined);
});

test('a port that negotiates trunking', () => {
  assert.deepEqual(get(config(iface(`${G}1`, 'switchport mode dynamic desirable')), 'dynamic').ports, ['Gi1/0/1']);
});

test('err-disabled is important, a missing link only information', () => {
  const list = hints(STATUS + status('Gi1/0/1', 'err-disabled', 10) + status('Gi1/0/2', 'notconnect', 10) + status('Gi1/0/3', 'connected', 10) + status('Gi1/0/4', 'disabled', 10));
  assert.deepEqual(list.map((h) => [h.id, h.level, h.ports]), [['errDisabled', 'important', ['Gi1/0/1']], ['noLink', 'info', ['Gi1/0/2']]]);
});

test('a missing VLAN is only reported when "show vlan brief" is there', () => {
  const text = config(iface(`${G}1`, 'switchport access vlan 10', 'switchport mode access'), iface(`${G}2`, 'switchport access vlan 70', 'switchport voice vlan 80', 'switchport mode access'));
  assert.equal(get(text, 'vlanMissing'), undefined);
  const missing = hints(`${VLANS}${text}`).filter((h) => h.id === 'vlanMissing');
  assert.deepEqual(missing.map((h) => [h.vars.vlan, h.ports]), [[70, ['Gi1/0/2']], [80, ['Gi1/0/2']]]);
  assert.deepEqual(texts(missing[0]), [`interface ${G}2`, 'switchport access vlan 70']);
});

test('missing outputs are named', () => {
  assert.deepEqual(missingForHints(analyze(config(iface(`${G}1`)))), ['status', 'vlans']);
});

test('interface lines are grouped, at most five parts each', () => {
  const ports = (...numbers) => numbers.map((port) => ({ kind: 'front', long: `${G}${port}`, port }));
  assert.deepEqual(interfaceLines(ports(7)), [`interface ${G}7`]);
  assert.deepEqual(interfaceLines(ports(1, 2, 3, 9)), [`interface range ${G}1 - 3 , ${G}9`]);
  assert.equal(interfaceLines(ports(1, 3, 5, 7, 9, 11)).length, 2);
});

test('every hint names lines, a command and has its texts', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const name of ['office', 'lab', 'capture']) {
    const list = hints(await readFile(new URL(`../../app/examples/${name}.txt`, import.meta.url), 'utf8'));
    assert.ok(list.length > 3);
    for (const hint of list) {
      assert.ok(hint.lines.length && hint.commands.length, hint.id);
      for (const part of ['title', 'why']) assert.ok(en[`hint.${hint.id}.${part}`], `${hint.id}.${part}`);
    }
  }
});
