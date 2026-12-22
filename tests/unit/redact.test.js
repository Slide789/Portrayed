import { test } from 'node:test';
import assert from 'node:assert/strict';
import { redactLine, redactLines, REDACTED } from '../../app/js/core/redact.js';

// [line, what must be left]. "S3cr3t" marks the secret in every line.
const SECRET_LINES = [
  ['enable secret 9 $9$S3cr3tSalt$S3cr3tHash', 'enable secret 9 <redacted>'],
  ['enable secret level 7 5 $1$S3cr3t$S3cr3t', 'enable secret level 7 5 <redacted>'],
  ['enable password S3cr3t', 'enable password <redacted>'],
  ['enable password 7 S3cr3t', 'enable password 7 <redacted>'],
  ['username admin privilege 15 secret 9 $9$S3cr3t', 'username admin privilege 15 secret 9 <redacted>'],
  ['username admin password 0 S3cr3t with spaces', 'username admin password 0 <redacted>'],
  [' password 7 S3cr3t', ' password 7 <redacted>'],
  [' password S3cr3t', ' password <redacted>'],
  ['snmp-server community S3cr3t RO', 'snmp-server community <redacted> RO'],
  ['snmp-server community "S3cr3t x" RW 10', 'snmp-server community <redacted> RW 10'],
  ['snmp-server community 7 S3cr3t RO', 'snmp-server community 7 <redacted> RO'],
  ['snmp-server host 192.0.2.10 S3cr3t', 'snmp-server host 192.0.2.10 <redacted>'],
  ['snmp-server host 192.0.2.10 version 2c S3cr3t', 'snmp-server host 192.0.2.10 version 2c <redacted>'],
  ['snmp-server host 192.0.2.10 vrf Mgmt-vrf informs version 2c S3cr3t  cpu', 'snmp-server host 192.0.2.10 vrf Mgmt-vrf informs version 2c <redacted>  cpu'],
  ['snmp-server host 192.0.2.10 traps version 3 priv S3cr3t', 'snmp-server host 192.0.2.10 traps version 3 priv <redacted>'],
  ['snmp-server user nms GRP v3 auth sha S3cr3t priv aes 128 S3cr3t', 'snmp-server user nms GRP v3 auth sha <redacted> priv aes 128 <redacted>'],
  ['snmp-server user nms GRP v3 encrypted auth md5 S3cr3t priv des S3cr3t', 'snmp-server user nms GRP v3 encrypted auth md5 <redacted> priv des <redacted>'],
  ['tacacs-server key 7 S3cr3t', 'tacacs-server key 7 <redacted>'],
  ['tacacs-server host 192.0.2.5 key S3cr3t', 'tacacs-server host 192.0.2.5 key <redacted>'],
  ['radius-server host 192.0.2.5 auth-port 1812 acct-port 1813 key 7 S3cr3t', 'radius-server host 192.0.2.5 auth-port 1812 acct-port 1813 key 7 <redacted>'],
  ['radius-server key S3cr3t', 'radius-server key <redacted>'],
  [' key 7 S3cr3t', ' key 7 <redacted>'],
  [' key 6 S3cr3t', ' key 6 <redacted>'],
  [' key S3cr3t', ' key <redacted>'],
  [' pac key 7 S3cr3t', ' pac key 7 <redacted>'],
  [' server-private 192.0.2.5 key 7 S3cr3t', ' server-private 192.0.2.5 key 7 <redacted>'],
  [' client 192.0.2.5 server-key 7 S3cr3t', ' client 192.0.2.5 server-key 7 <redacted>'],
  ['  key-string 7 S3cr3t', '  key-string 7 <redacted>'],
  ['  key-string S3cr3t', '  key-string <redacted>'],
  ['crypto isakmp key S3cr3t address 192.0.2.1', 'crypto isakmp key <redacted> address 192.0.2.1'],
  ['crypto isakmp key 6 S3cr3t address 0.0.0.0', 'crypto isakmp key 6 <redacted> address 0.0.0.0'],
  ['  pre-shared-key local S3cr3t', '  pre-shared-key local <redacted>'],
  ['  pre-shared-key address 192.0.2.1 key S3cr3t', '  pre-shared-key address 192.0.2.1 key <redacted>'],
  [' wpa-psk ascii 0 S3cr3t', ' wpa-psk ascii 0 <redacted>'],
  [' security wpa psk set-key ascii 0 S3cr3t', ' security wpa psk set-key ascii 0 <redacted>'],
  [' ip ospf message-digest-key 1 md5 7 S3cr3t', ' ip ospf message-digest-key 1 md5 7 <redacted>'],
  [' ip ospf authentication-key S3cr3t', ' ip ospf authentication-key <redacted>'],
  ['ntp authentication-key 1 md5 S3cr3t 7', 'ntp authentication-key 1 md5 <redacted> 7'],
  [' standby 1 authentication S3cr3t', ' standby 1 authentication <redacted>'],
  [' standby 1 authentication md5 key-string 7 S3cr3t', ' standby 1 authentication md5 key-string 7 <redacted>'],
  [' neighbor 192.0.2.1 password 7 S3cr3t', ' neighbor 192.0.2.1 password 7 <redacted>'],
  ['vtp password S3cr3t', 'vtp password <redacted>'],
  [' ppp chap password 0 S3cr3t', ' ppp chap password 0 <redacted>'],
  ['ip ftp password S3cr3t', 'ip ftp password <redacted>'],
  ['key config-key password-encrypt S3cr3t', 'key config-key password-encrypt <redacted>'],
  [' path ftp://backup:S3cr3t@192.0.2.9/$h', ' path ftp://<redacted>@192.0.2.9/$h'],
  [' description Uplink PW: S3cr3t', ' description Uplink PW: <redacted>'],
  [' description WLAN Kennwort=S3cr3t', ' description WLAN Kennwort=<redacted>'],
  ['Switch(config)#enable secret S3cr3t', 'Switch(config)#enable secret <redacted>'],
  [' action 1.0 cli command "username x secret S3cr3t"', ' action 1.0 cli command "username x secret <redacted>'],
];

for (const [line, expected] of SECRET_LINES) {
  test(`redacts: ${line}`, () => {
    const out = redactLine(line);
    assert.equal(out, expected);
    assert.ok(!out.includes('S3cr3t'));
    assert.equal(redactLine(out), out, 'redacting twice changes nothing');
  });
}

test('leaves harmless lines alone', () => {
  for (const line of [
    'service password-encryption', 'no service password-encryption', 'password encryption aes',
    'aaa authentication login default group tacacs+ local', 'aaa group server radius ISE',
    'key chain OSPF', ' key 1', ' ip ospf authentication message-digest', 'ip ssh version 2',
    ' switchport trunk allowed vlan 10,20,30-40,100,200,300,400,500,600,700',
    ' switchport port-security mac-address sticky 0050.56ab.cdef',
    'interface GigabitEthernet1/0/1', ' description Meeting room 2.14 / table', ' spanning-tree portfast',
    'snmp-server location Rack 3', 'snmp-server enable traps', 'snmp-server group GRP v3 priv',
    'Gi1/0/1   Secret garden      connected    10         a-full a-1000 10/100/1000BaseTX',
    ' ipv6 address 2001:DB8::1/64', 'boot system switch all flash:packages.conf',
    '20   Secret-Lab                       active    Gi1/0/3',
  ]) assert.equal(redactLine(line), line);
});

test('redacts certificates and public keys that span lines', () => {
  const lines = [
    'crypto pki certificate chain TP-self-signed-1', ' certificate self-signed 01',
    '  30820330 30820218 A0030201 02020101', '  4EF1A2B3', '  \tquit', 'ip ssh pubkey-chain',
    '   key-string', '    AAAAB3NzaC1', '    kc3MAAACBA', '   exit', 'hostname SW1',
  ];
  const out = redactLines(lines);
  assert.equal(out.length, lines.length);
  assert.equal(out[2], `  ${REDACTED}`);
  assert.equal(out[3], `  ${REDACTED}`);
  assert.equal(out[4], '  \tquit');
  assert.equal(out[7], `    ${REDACTED}`);
  assert.equal(out[10], 'hostname SW1');
  assert.deepEqual(redactLines(out), out);
});

test('a certificate that is cut off does not hide the rest of the text', () => {
  const out = redactLines([' certificate self-signed 01', '  30820330 30820218', '!', 'vlan 10']);
  assert.deepEqual(out.slice(1), [`  ${REDACTED}`, '!', 'vlan 10']);
});
