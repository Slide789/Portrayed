import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, searchPorts } from '../../app/js/core/model.js';
import { cleanLines } from '../../app/js/core/clean.js';

const port = (sw, id) => sw.ports.find((p) => p.id === id);
const vlan = (sw, id) => sw.vlans.find((v) => v.id === id);

const CONFIG = `hostname SW1
!
vlan 10
 name Office
!
interface GigabitEthernet1/0/1
 description Printer
 switchport access vlan 10
 switchport mode access
 switchport voice vlan 40
!
interface GigabitEthernet1/0/2
 switchport trunk native vlan 99
 switchport trunk allowed vlan 10,20-30
 switchport trunk allowed vlan add 50
 switchport mode trunk
 channel-group 1 mode active
!
interface GigabitEthernet1/0/3
 shutdown
!
interface GigabitEthernet1/0/4
 no switchport
 ip address 192.0.2.1 255.255.255.0
!
interface GigabitEthernet1/0/5
 switchport mode trunk
!
end
`;
const STATUS = `Port      Name               Status       Vlan       Duplex  Speed Type
Gi1/0/1   Printer            connected    10         a-full  a-100 10/100/1000BaseTX
Gi1/0/2                      connected    trunk      a-full a-1000 10/100/1000BaseTX
Gi1/0/3                      disabled     1            auto   auto 10/100/1000BaseTX
Gi1/0/4                      connected    routed     a-full a-1000 10/100/1000BaseTX
Gi1/0/5   was connected 1 x  err-disabled 1            auto   auto Not Present
`;
const VLANS = `VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active    Gi1/0/5
10   Buero EG                         active    Gi1/0/1, Gi1/0/7
                                                Gi1/0/8
20   VLAN0020                         suspended 
1002 fddi-default                     act/unsup 
`;

test('reads access ports, trunks, routed and disabled ports from the configuration', () => {
  const sw = analyze(CONFIG);
  assert.equal(sw.hostname, 'SW1');
  const p1 = port(sw, 'Gi1/0/1');
  assert.deepEqual([p1.description, p1.mode, p1.vlan, p1.voiceVlan], ['Printer', 'access', { id: 10, source: 'config' }, 40]);
  const p2 = port(sw, 'Gi1/0/2');
  assert.deepEqual([p2.mode, p2.nativeVlan.id, p2.allowedVlans, p2.channel], ['trunk', 99, [[10, 10], [20, 30], [50, 50]], { id: 1, mode: 'active' }]);
  assert.equal(p2.vlan, null);
  assert.equal(port(sw, 'Gi1/0/3').state, 'disabled');
  assert.equal(port(sw, 'Gi1/0/4').mode, 'routed');
  assert.equal(port(sw, 'Gi1/0/5').allowedSource, 'default');
  assert.deepEqual(sw.unknown, []);
  assert.ok(sw.configComplete);
});

test('without "show interfaces status" the link state is unknown', () => {
  const sw = analyze(CONFIG);
  assert.equal(sw.has.status, false);
  assert.equal(port(sw, 'Gi1/0/1').link, 'unknown');
  assert.equal(port(sw, 'Gi1/0/1').state, 'unknown');
});

test('defaults are marked as defaults, not as text', () => {
  const p3 = port(analyze(CONFIG), 'Gi1/0/3');
  assert.deepEqual(p3.vlan, { id: 1, source: 'default' });
  assert.equal(p3.mode, null);
});

test('a port that only appears in one output keeps the rest unknown', () => {
  const sw = analyze(STATUS);
  const p1 = port(sw, 'Gi1/0/1');
  assert.deepEqual([p1.link, p1.vlan, p1.shutdown, p1.voiceVlan], ['connected', { id: 10, source: 'status' }, null, null]);
  assert.equal(port(sw, 'Gi1/0/2').allowedVlans, null);
  assert.equal(port(sw, 'Gi1/0/2').nativeVlan, null);
});

test('the port name in the status table may contain states and numbers', () => {
  const p5 = port(analyze(STATUS), 'Gi1/0/5');
  assert.deepEqual([p5.description, p5.link, p5.media], ['was connected 1 x', 'err-disabled', 'Not Present']);
});

test('status rows survive collapsed spaces', () => {
  const sw = analyze(STATUS.replace(/ +/g, ' '));
  assert.equal(port(sw, 'Gi1/0/2').mode, 'trunk');
  assert.equal(port(sw, 'Gi1/0/3').link, 'disabled');
  assert.equal(port(sw, 'Gi1/0/1').description, 'Printer');
});

test('reads the reason from "show interfaces status err-disabled"', () => {
  const sw = analyze(`SW1#show interfaces status err-disabled
Port      Name               Status       Reason               Err-disabled Vlans
Gi1/0/9   Lab                err-disabled bpduguard`);
  assert.deepEqual([port(sw, 'Gi1/0/9').state, port(sw, 'Gi1/0/9').reason], ['err-disabled', 'bpduguard']);
});

test('reads VLAN names and wrapped port lists from "show vlan brief"', () => {
  const sw = analyze(VLANS);
  assert.equal(vlan(sw, 10).name, 'Buero EG');
  assert.deepEqual(vlan(sw, 10).access, ['Gi1/0/1', 'Gi1/0/7', 'Gi1/0/8']);
  assert.equal(vlan(sw, 20).state, 'suspended');
  assert.equal(vlan(sw, 1002), undefined);
});

test('VLAN names come from the configuration first, then from the table', () => {
  assert.equal(vlan(analyze(CONFIG + VLANS), 10).name, 'Office');
  const sw = analyze(CONFIG);
  assert.equal(vlan(sw, 40).name, null);
  assert.equal(vlan(sw, 50).name, null);
});

test('all parts in one paste, in any order, with or without prompts', () => {
  const plain = analyze(CONFIG + STATUS + VLANS);
  const prompts = analyze(`SW1#sh vlan br\n${VLANS}SW1#sh int status\n${STATUS}SW1#sh run\n${CONFIG}SW1#`);
  for (const sw of [plain, prompts]) {
    assert.deepEqual([sw.has.config, sw.has.status, sw.has.vlans], [true, true, true]);
    assert.equal(sw.ports.length, 7);
    assert.deepEqual(sw.unknown, []);
    assert.equal(port(sw, 'Gi1/0/1').state, 'connected');
  }
});

test('Windows line endings, tabs and pager remains make no difference', () => {
  const expected = JSON.stringify(analyze(CONFIG).ports.map((p) => [p.id, p.mode, p.vlan, p.description, p.allowedVlans]));
  const messy = [
    CONFIG.replaceAll('\n', '\r\n'),
    CONFIG.split('\n').map((l, i) => (i % 5 === 4 ? ` --More-- ${'\b'.repeat(10)}${' '.repeat(10)}${'\b'.repeat(10)}${l}` : l)).join('\n'),
    CONFIG.split('\n').map((l, i) => (i % 5 === 4 ? ` --More--         ${l}` : l)).join('\r\n'),
    CONFIG.split('\n').map((l, i) => (i % 5 === 4 ? ` --More-- \r          \r${l}` : l)).join('\n'),
    CONFIG.split('\n').map((l) => l.trimStart()).join('\n'),
    `\u001b[32m${CONFIG}\u001b[0m`,
  ];
  for (const text of messy) {
    const sw = analyze(text);
    assert.equal(JSON.stringify(sw.ports.map((p) => [p.id, p.mode, p.vlan, p.description, p.allowedVlans])), expected);
    assert.deepEqual(sw.unknown, []);
  }
});

test('line numbers match the pasted text', () => {
  const lines = cleanLines('a\r\n --More-- \r\nb');
  assert.deepEqual(lines.map((l) => [l.n, l.text]), [[1, 'a'], [2, ''], [3, 'b']]);
  assert.equal(port(analyze(CONFIG), 'Gi1/0/1').configLines[0].n, 6);
});

test('lines nobody understands are listed, not dropped', () => {
  const sw = analyze(`${CONFIG.replace('end\n', '')}interface GigabitEthernet1/0/6
 switchport mode acess
 frobnicate 7
 switchport access vlan 5000
!
gibberish here
Gi1/0/9  notcon
`);
  assert.deepEqual(sw.unknown.map((u) => u.text.trim()), ['switchport mode acess', 'frobnicate 7', 'switchport access vlan 5000', 'gibberish here', 'Gi1/0/9  notcon']);
  assert.equal(sw.unknown[0].context, 'Gi1/0/6');
  assert.equal(port(sw, 'Gi1/0/6').unknownLines.length, 3);
  assert.equal(port(sw, 'Gi1/0/6').vlan.source, 'default');
});

test('an unfinished configuration is noticed', () => {
  assert.equal(analyze(CONFIG.slice(0, 300)).configComplete, false);
});

test('a banner cannot break the parser', () => {
  const sw = analyze(`hostname SW1\nbanner motd ^C\nSW1#show vlan brief\ninterface GigabitEthernet9/0/9\nend\n^C\n${CONFIG}`);
  assert.equal(port(sw, 'Gi9/0/9'), undefined);
  assert.ok(port(sw, 'Gi1/0/1'));
});

test('a banner without an end does not swallow the configuration', () => {
  assert.ok(port(analyze(`banner motd #\nWelcome\n${CONFIG}`), 'Gi1/0/1'));
});

test('interface ranges and repeated blocks are merged', () => {
  const sw = analyze('interface range Gi1/0/1 - 2\n switchport access vlan 7\ninterface Gi1/0/2\n description B');
  assert.equal(port(sw, 'Gi1/0/1').vlan.id, 7);
  assert.deepEqual([port(sw, 'Gi1/0/2').vlan.id, port(sw, 'Gi1/0/2').description], [7, 'B']);
});

test('output of a second switch is not mixed in', () => {
  const sw = analyze(`SW1#sh run\n${CONFIG}SW2#sh int status\n${STATUS.replaceAll('connected', 'notconnect')}`);
  assert.deepEqual(sw.otherHosts, ['SW2']);
  assert.equal(sw.has.status, false);
});

test('differences between configuration and status are noted, not hidden', () => {
  const sw = analyze(`interface GigabitEthernet1/0/1\n switchport access vlan 20\n switchport mode access\n shutdown\n!\nend\n${STATUS}`);
  assert.deepEqual(port(sw, 'Gi1/0/1').notes.map((n) => n.key), ['vlanDiffers', 'shutdownDiffers']);
  assert.equal(port(sw, 'Gi1/0/1').vlan.id, 10);
});

test('settings from a template stay unknown', () => {
  const p = port(analyze('interface GigabitEthernet1/0/1\n source template OFFICE\n!\n'), 'Gi1/0/1');
  assert.deepEqual([p.template, p.vlan], ['OFFICE', null]);
});

test('reads model, version and stack members from "show version"', () => {
  const sw = analyze(`SW1#show version
Cisco IOS Software, C2960X Software (C2960X-UNIVERSALK9-M), Version 15.2(7)E3, RELEASE SOFTWARE (fc3)
SW1 uptime is 3 weeks, 1 day
Switch Ports Model                     SW Version            SW Image
------ ----- -----                     ----------            ----------
*    1 52    WS-C2960X-48TS-L          15.2(7)E3             C2960X-UNIVERSALK9-M
     2 28    WS-C2960X-24TS-L          15.2(7)E3             C2960X-UNIVERSALK9-M

SW1#`);
  assert.deepEqual([...sw.partNumbers], [[1, 'WS-C2960X-48TS-L'], [2, 'WS-C2960X-24TS-L']]);
  assert.deepEqual([sw.software, sw.uptime, sw.hostname], ['15.2(7)E3', '3 weeks, 1 day', 'SW1']);
});

test('empty and unrelated text gives an empty result', () => {
  for (const text of ['', '\n\n', 'Hello world', '<script>alert(1)</script>']) assert.ok(analyze(text).isEmpty);
});

test('search finds descriptions, ports and VLANs', () => {
  const sw = analyze(CONFIG);
  const ids = (q) => searchPorts(sw, q).map((p) => p.id);
  assert.deepEqual(ids('printer'), ['Gi1/0/1']);
  assert.deepEqual(ids('office'), ['Gi1/0/1']);
  assert.deepEqual(ids('vlan 10'), ['Gi1/0/1']);
  assert.deepEqual(ids('1/0/2'), ['Gi1/0/2']);
  assert.deepEqual(ids('  '), []);
});

test('large input stays fast', () => {
  const start = performance.now();
  analyze(CONFIG.repeat(400) + 'x '.repeat(20000) + 'a'.repeat(50000));
  assert.ok(performance.now() - start < 4000, `${performance.now() - start} ms`);
});
