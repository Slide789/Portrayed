// Writes the example files in app/examples. All names, addresses, passwords
// and hashes are made up; IP addresses come from the ranges reserved for
// documentation (RFC 5737). Run after a change: npm run examples
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dir = new URL('../app/examples/', import.meta.url);
const pad = (s, n) => String(s).padEnd(n);

/** One line of "show interfaces status" with the real column widths. */
function statusRow([port, name, state, vlan, duplex, speed, media]) {
  return `${pad(port, 10)}${pad((name ?? '').slice(0, 18), 19)}${pad(state, 13)}${pad(vlan, 11)}${duplex.padStart(6)} ${speed.padStart(6)} ${media ?? ''}`.trimEnd();
}
const STATUS_HEADER = 'Port      Name               Status       Vlan       Duplex  Speed Type';

function vlanTable(rows) {
  const out = ['VLAN Name                             Status    Ports', '---- -------------------------------- --------- -------------------------------'];
  for (const [id, name, state, ports] of rows) {
    const chunks = [];
    for (let i = 0; i < ports.length; i += 4) chunks.push(ports.slice(i, i + 4).join(', '));
    out.push(`${pad(id, 5)}${pad(name, 33)}${pad(state, 10)}${chunks[0] ?? ''}`.trimEnd());
    for (const chunk of chunks.slice(1)) out.push(' '.repeat(48) + chunk);
  }
  return out;
}
const FDDI = [[1002, 'fddi-default', 'act/unsup', []], [1003, 'token-ring-default', 'act/unsup', []], [1004, 'fddinet-default', 'act/unsup', []], [1005, 'trnet-default', 'act/unsup', []]];

/* ------------------------------------------- office.txt: 48 ports, all four */

/** old = true: the same switch some weeks earlier, to try the comparison. */
function office(old = false) {
  const host = 'SW-Etage2';
  const ports = []; // [short, description, settings lines, status fields]
  const access = (n, description, vlan, state, { voice, extra = [], speed = 'a-1000', duplex = 'a-full' } = {}) => {
    const up = state === 'connected';
    ports.push([n, description, [
      ...(vlan === 1 ? [] : [` switchport access vlan ${vlan}`]), ' switchport mode access',
      ...(voice ? [` switchport voice vlan ${voice}`] : []), ...extra,
    ], [state, vlan, up ? duplex : 'auto', up ? speed : 'auto']]);
  };
  const edge = [' spanning-tree portfast', ' spanning-tree bpduguard enable'];
  const rooms = ['2.01', '2.02', '2.03', '2.04', '2.05', '2.06', '2.07', '2.08', '2.09'];
  for (let n = 1; n <= 18; n++) {
    const room = rooms[Math.floor((n - 1) / 2)];
    access(n, `Raum ${room} Platz ${n % 2 ? 'A' : 'B'}`, 10, [5, 8, 13, 14].includes(n) ? 'notconnect' : 'connected', { voice: 40, extra: edge });
  }
  access(19, 'Raum 2.10 Buchhaltung', old ? 10 : 20, 'connected', { voice: 40, extra: [' switchport port-security maximum 2', ' switchport port-security', ...edge] });
  access(20, 'Raum 2.10 Buchhaltung', old ? 10 : 20, 'connected', { voice: 40, extra: [' switchport port-security maximum 2', ' switchport port-security', ...edge] });
  access(21, 'Raum 2.11 Personal', 20, 'connected', { voice: 40, extra: edge });
  access(22, 'Raum 2.11 Personal', 20, old ? 'connected' : 'err-disabled', { voice: 40, extra: edge });
  access(23, 'Raum 2.12 Leitung', 20, 'notconnect', { voice: 40, extra: edge });
  access(24, 'Raum 2.12 Leitung', 20, old ? 'notconnect' : 'connected', { voice: 40, extra: edge });
  access(25, 'Drucker Flur Nord', 30, 'connected', { extra: edge, speed: 'a-100' });
  access(26, 'Drucker Flur Sued', 30, 'connected', { extra: edge });
  access(27, old ? 'Plotter Bauabteilung' : 'Plotter', 30, 'notconnect', { extra: edge });
  access(28, 'Scanner Poststelle', 30, 'connected', { extra: edge, speed: 'a-100' });
  for (let n = 29; n <= 32; n++) {
    if (old && n === 32) { access(n, 'Raum 2.14', 10, 'notconnect', { extra: edge }); continue; }
    ports.push([n, `AP Flur ${n - 28}`, [' switchport trunk native vlan 99', ' switchport trunk allowed vlan 10,50,99', ' switchport mode trunk', ' spanning-tree portfast trunk'],
      ['connected', 'trunk', 'a-full', 'a-1000']]);
  }
  access(33, 'Kamera Eingang', 60, 'connected', { extra: edge, speed: 'a-100' });
  access(34, 'Kamera Treppe', 60, 'connected', { extra: edge, speed: 'a-100' });
  access(35, 'Kamera Lager', 60, 'notconnect', { extra: edge });
  access(36, 'Tuerstation', 60, 'connected', { speed: 'a-100', extra: old ? edge : [] });
  for (let n = 37; n <= 40; n++) ports.push([n, null, [], ['notconnect', 1, 'auto', 'auto']]);
  for (let n = 41; n <= 46; n++) ports.push(old && n <= 43 ? [n, null, [], ['notconnect', 1, 'auto', 'auto']] : [n, 'Reserve', [' switchport access vlan 999', ' switchport mode access', ' shutdown'], ['disabled', 999, 'auto', 'auto']]);
  access(47, 'Messplatz IT', 70, 'connected', {});
  access(48, 'Konsole USV', 99, 'connected', { speed: 'a-100' });

  const trunkLines = [' switchport trunk native vlan 99', ' switchport trunk allowed vlan 10,20,30,40,50,60', ` switchport trunk allowed vlan add ${old ? '99' : '70,99'}`, ' switchport mode trunk'];
  const c = [];
  c.push('Building configuration...', '', 'Current configuration : 14873 bytes', '!', '! Last configuration change at 09:14:22 CET Mon Mar 3 2025 by netzwerk', '!',
    'version 17.9', 'service timestamps debug datetime msec', 'service timestamps log datetime msec', 'service password-encryption', '!', `hostname ${host}`, '!',
    'enable secret 9 $9$nQ4vHkZ1xT8pLw$3dYbR0sVfJmE6uCqA9hKtN2gWzP5iXoB7lS1rMcU4y', '!', 'aaa new-model', '!', 'aaa group server tacacs+ VERWALTUNG', ' server name TAC1', '!',
    'aaa authentication login default group VERWALTUNG local', '!', 'switch 1 provision c9300l-48t-4x', '!', 'ip domain name example.net', '!',
    'username netzwerk privilege 15 secret 9 $9$8sWc2LrGvQkM1u$Zt5nXpB7yFhD3jRqE0aKoV9mTiC6wUgS4lHxNb2Pz8', 'username wartung password 0 n0c-Wartung!77', '!',
    'crypto pki trustpoint TP-self-signed-1', ' enrollment selfsigned', ' revocation-check none', '!',
    'crypto pki certificate chain TP-self-signed-1', ' certificate self-signed 01', '  30820330 30820218 A0030201 02020101', '  4D3A7F21 9C0E55B8 1277AA03', '  \tquit', '!',
    'spanning-tree mode rapid-pvst', 'spanning-tree extend system-id', '!');
  for (const [id, name] of [[10, 'Buero'], [20, 'Verwaltung'], [30, 'Drucker'], [40, 'Telefonie'], [50, old ? 'Gaeste' : 'WLAN-Gaeste'], [60, 'Kameras'], [99, 'Management'], [999, 'Geparkt']]) c.push(`vlan ${id}`, ` name ${name}`, '!');
  c.push('interface Port-channel1', ' description Zum Verteiler', ...trunkLines, '!', 'interface GigabitEthernet0/0', ' vrf forwarding Mgmt-vrf', ' no ip address', ' shutdown', '!');
  for (const [n, description, settings] of ports) c.push(`interface GigabitEthernet1/0/${n}`, ...(description ? [` description ${description}`] : []), ...settings, '!');
  for (let n = 1; n <= 4; n++) {
    c.push(`interface TenGigabitEthernet1/1/${n}`);
    if (n <= 2) c.push(` description Verteiler Leitung ${n}`, ...trunkLines, ' channel-group 1 mode active');
    c.push('!');
  }
  c.push('interface AppGigabitEthernet1/0/1', '!', 'interface Vlan1', ' no ip address', ' shutdown', '!', 'interface Vlan99', ' description Verwaltung Switch', ' ip address 192.0.2.12 255.255.255.0', '!',
    'ip default-gateway 192.0.2.1', 'ip http server', 'ip http secure-server', '!', 'logging host 198.51.100.20', '!',
    'snmp-server community flurfunk-ro RO', 'snmp-server community flurfunk-rw RW', 'snmp-server location Etage 2 Technikraum', '!',
    'tacacs server TAC1', ' address ipv4 198.51.100.10', ' key 7 094F471A1A0A464058', '!', 'radius server RAD1', ' address ipv4 198.51.100.11 auth-port 1812 acct-port 1813', ' key 7 13061E010803557878', '!',
    'line con 0', ' stopbits 1', 'line vty 0 4', ' password 7 104D000A0618465C5B', ' transport input ssh', 'line vty 5 15', ' transport input ssh', '!', 'ntp server 198.51.100.30', 'end');

  const media = '10/100/1000BaseTX';
  const status = [STATUS_HEADER];
  for (const [n, description, , [state, vlan, duplex, speed]] of ports) status.push(statusRow([`Gi1/0/${n}`, description, state, vlan, duplex, speed, media]));
  status.push(statusRow(['Te1/1/1', 'Verteiler Leitung 1', 'connected', 'trunk', 'full', '10G', 'SFP-10GBase-SR']),
    statusRow(['Te1/1/2', 'Verteiler Leitung 2', 'connected', 'trunk', 'full', '10G', 'SFP-10GBase-SR']),
    statusRow(['Te1/1/3', '', 'notconnect', 1, 'auto', 'auto', 'unknown']), statusRow(['Te1/1/4', '', 'notconnect', 1, 'auto', 'auto', 'unknown']),
    statusRow(['Ap1/0/1', '', 'connected', 1, 'a-full', 'a-1000', 'App-hosting port']),
    statusRow(['Po1', 'Zum Verteiler', 'connected', 'trunk', 'a-full', 'a-10G', '']));

  const inVlan = (id, lo = 1, hi = 48) => ports.filter(([n, , , [, vlan]]) => vlan === id && n >= lo && n <= hi).map(([n]) => `Gi1/0/${n}`);
  const voice = ports.filter(([, , settings]) => settings.some((l) => l.includes('voice vlan 40'))).map(([n]) => `Gi1/0/${n}`);
  // VLAN 70 is assigned to a port but missing here, a typical mistake.
  const table = vlanTable([[1, 'default', 'active', [...inVlan(1), 'Te1/1/3', 'Te1/1/4', 'Ap1/0/1']], [10, 'Buero', 'active', inVlan(10)], [20, 'Verwaltung', 'active', inVlan(20)],
    [30, 'Drucker', 'active', inVlan(30)], [40, 'Telefonie', 'active', voice], [50, old ? 'Gaeste' : 'WLAN-Gaeste', 'active', []], [60, 'Kameras', 'active', inVlan(60)],
    [99, 'Management', 'active', inVlan(99)], [999, 'Geparkt', 'active', inVlan(999)], ...FDDI]);

  const version = ['Cisco IOS XE Software, Version 17.09.04a', 'Cisco IOS Software [Cupertino], Catalyst L3 Switch Software (CAT9K_IOSXE), Version 17.9.4a, RELEASE SOFTWARE (fc3)', '',
    `${host} uptime is ${old ? 27 : 31} weeks, 4 days, 2 hours, 11 minutes`, 'System returned to ROM by Reload Command', '', 'Model Number                       : C9300L-48T-4X', '',
    'Switch Ports Model              SW Version        SW Image              Mode   ', '------ ----- -----              ----------        ----------            ----   ',
    '*    1 53    C9300L-48T-4X      17.09.04a         CAT9K_IOSXE           INSTALL', '', 'Configuration register is 0x102'];

  return [`${host}#show running-config`, ...c, '', `${host}#show interfaces status`, '', ...status, '', `${host}#show vlan brief`, '', ...table, '', `${host}#show version`, ...version, '', `${host}#`].join('\n');
}

/* ------------------------------ lab.txt: 24 ports, only the configuration */

function lab() {
  const c = ['!', 'version 15.0', 'no service password-encryption', '!', 'hostname Labor-SW1', '!', 'enable password Azubi2024!', '!', 'vtp mode transparent', '!', 'vlan 100,110,120', '!', 'spanning-tree mode pvst', '!'];
  for (let n = 1; n <= 24; n++) {
    c.push(`interface FastEthernet0/${n}`);
    if (n <= 8) c.push(` description Uebungsplatz ${n}`, ' switchport access vlan 100', ' switchport mode access');
    else if (n <= 14) c.push(` description Uebungsplatz ${n}`, ' switchport access vlan 110', ' switchport mode access');
    else if (n <= 16) c.push(' description Azubi-Server', ' switchport access vlan 120', ' switchport mode access', ' spanning-tree portfast');
    else if (n === 17) c.push(' description Kabeltest', ' switchport mode dynamic desirable');
    else if (n >= 21) c.push(' shutdown');
    c.push('!');
  }
  c.push('interface GigabitEthernet0/1', ' description Zum Hausnetz', ' switchport mode trunk', '!', 'interface GigabitEthernet0/2', ' description Zu Labor-SW2', ' switchport trunk allowed vlan 100-120', ' switchport mode trunk', '!',
    'interface Vlan1', ' ip address 203.0.113.21 255.255.255.0', '!', 'ip default-gateway 203.0.113.1', 'ip http server', '!', 'snmp-server community labor-lesen RO', 'snmp-server community public RO', '!',
    'banner motd ^C', '  Labor-SW1#  Nur fuer Auszubildende', '^C', '!', 'line con 0', 'line vty 0 4', ' password cisco123lab', ' login', ' transport input telnet', 'line vty 5 15', ' password 7 02050D4808095E731F', ' login', '!', 'end');
  return `${c.join('\n')}\n`;
}

/* ---------- capture.txt: a messy terminal capture, cut off at the bottom */

function capture() {
  const host = 'Werkstatt-SW';
  const out = [`${host}>en`, 'Password: ', `${host}#sh run`, 'Building configuration...', '', 'Current configuration : 5120 bytes', '!', 'version 15.2', 'service password-encryption', '!', `hostname ${host}`, '!',
    'enable secret 5 $1$fT3k$wJ7sZq0LmXv5RbN8yHcE2.', '!', 'switch 1 provision ws-c2960x-24ts-l', '!', 'vlan 5', ' name Maschinen', '!', 'vlan 15', ' name Buero', '!'];
  const ports = [];
  for (let n = 1; n <= 24; n++) {
    const lines = [`interface GigabitEthernet1/0/${n}`];
    if (n <= 10) lines.push(` description Maschine ${n}`, ' switchport access vlan 5', ' switchport mode access', ...(n === 4 ? [' switchport mode acess'] : []));
    else if (n <= 18) lines.push(' switchport access vlan 15', ' switchport mode access', ' spanning-tree portfast', ...(n === 12 ? [' description Meisterbuero'] : []));
    else if (n <= 20) lines.push(' description Gaeste PW: gaeste-wlan-2024', ' switchport access vlan 25', ' switchport mode access');
    ports.push(...lines, '!');
  }
  ports.push('interface GigabitEthernet1/0/25', ' description Uplink Halle', ' switchport trunk allowed vlan 5,15,', ' switchport trunk allowed vlan add 25', ' switchport mode trunk', '!',
    'interface GigabitEthernet1/0/26', '!', 'interface GigabitEthernet1/0/27', '!', 'interface GigabitEthernet1/0/28', '!', 'interface Vlan5', ' ip address 192.0.2.50 255.255.255.0', '!',
    'line vty 0 4', ' password 7 060506324F41584B56', ' login', 'end', '');
  out.push(...ports);
  // The pager stops every 24 lines. Half of the time the terminal program has
  // kept the characters that erase the prompt, half of the time it has not.
  const paged = out.map((line, i) => {
    if (i < 24 || i % 24) return line;
    return i % 48 ? ` --More-- ${line}` : ` --More-- ${'\b'.repeat(10)}${' '.repeat(10)}${'\b'.repeat(10)}${line}`;
  });
  const names = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, `Maschine ${i + 1}`]));
  const state = (n) => (n <= 10 ? (n === 7 ? 'err-disabled' : n === 9 ? 'notconnect' : 'connected') : [11, 12, 13, 16, 19].includes(n) ? 'connected' : 'notconnect');
  paged.push(`${host}#sh int status`, '', STATUS_HEADER);
  for (let n = 1; n <= 17; n++) {
    const up = state(n) === 'connected';
    paged.push(statusRow([`Gi1/0/${n}`, names[n] ?? (n === 12 ? 'Meisterbuero' : ''), state(n), n <= 10 ? 5 : 15, up ? 'a-full' : 'auto', up ? 'a-1000' : 'auto', '10/100/1000BaseTX']));
  }
  paged.push('Gi1/0/18                     notcon');
  return paged.join('\r\n');
}

/* -------- stack.txt: a stack of two different models and a second switch */

function stack() {
  const media = '10/100/1000BaseTX';
  const edge = [' spanning-tree portfast', ' spanning-tree bpduguard enable'];
  const names = { 10: 'Buero', 30: 'Drucker', 40: 'Telefonie', 60: 'Lager', 99: 'Management' };
  /** ports: [short, long, description, vlan or 'trunk', state, extra lines] */
  const output = ({ host, head, ports, ip, version }) => {
    const c = ['Building configuration...', '', 'Current configuration : 9120 bytes', '!', ...head, '!'];
    for (const [id, name] of Object.entries(names)) c.push(`vlan ${id}`, ` name ${name}`, '!');
    for (const [, long, description, vlan, state, extra = []] of ports) {
      c.push(`interface ${long}`, ...(description ? [` description ${description}`] : []));
      if (vlan === 'trunk') c.push(' switchport trunk native vlan 99', ' switchport trunk allowed vlan 10,30,40,60,99', ' switchport mode trunk');
      else if (vlan !== 1) c.push(` switchport access vlan ${vlan}`, ' switchport mode access', ...edge);
      c.push(...extra, ...(state === 'disabled' ? [' shutdown'] : []), '!');
    }
    c.push('interface Vlan99', ` ip address ${ip} 255.255.255.0`, '!', 'no ip http server', 'no ip http secure-server', '!', 'line vty 0 4', ' transport input ssh', '!', 'end');
    const status = ports.map(([short, , description, vlan, state]) => {
      const up = state === 'connected';
      const fibre = /^(?:Po|Gi\d\/1\/)/.test(short) || description?.startsWith('Zu SW-');
      return statusRow([short, description, state, vlan, up ? 'a-full' : 'auto', up ? 'a-1000' : 'auto', short.startsWith('Po') ? '' : fibre ? (up ? '1000BaseSX SFP' : 'Not Present') : media]);
    });
    const table = vlanTable([[1, 'default', 'active', ports.filter((p) => p[3] === 1).map((p) => p[0])],
      ...Object.entries(names).map(([id, name]) => [id, name, 'active', ports.filter((p) => String(p[3]) === id).map((p) => p[0])]), ...FDDI]);
    return [`${host}#show running-config`, ...c, '', `${host}#show interfaces status`, '', STATUS_HEADER, ...status, '', `${host}#show vlan brief`, '', ...table, '', `${host}#show version`, ...version, '', `${host}#`];
  };

  const voice = [' switchport voice vlan 40'];
  const gig = (member, n) => [`Gi${member}/0/${n}`, `GigabitEthernet${member}/0/${n}`];
  const first = Array.from({ length: 48 }, (_, i) => i + 1).map((n) => {
    if (n <= 30) return [...gig(1, n), `Raum 0.${String(Math.ceil(n / 2)).padStart(2, '0')} Platz ${n % 2 ? 'A' : 'B'}`, 10, n % 7 ? 'connected' : 'notconnect', voice];
    if (n <= 34) return [...gig(1, n), `Drucker ${n - 30}`, 30, 'connected'];
    return [...gig(1, n), null, 1, 'disabled'];
  });
  const second = Array.from({ length: 24 }, (_, i) => i + 1).map((n) => (n <= 14
    ? [...gig(2, n), `Lager Tor ${n}`, 60, n === 6 ? 'err-disabled' : n > 11 ? 'notconnect' : 'connected']
    : [...gig(2, n), null, 1, 'disabled']));
  const uplink = (member, n) => {
    const base = [`Gi${member}/1/${n}`, `GigabitEthernet${member}/1/${n}`];
    if (n === 1) return [...base, 'Zum Verteiler', 'trunk', 'connected', [' channel-group 1 mode active']];
    if (member === 2 && n === 2) return [...base, 'Zu SW-Halle', 'trunk', 'connected'];
    return [...base, null, 1, 'disabled'];
  };
  const keller = output({
    host: 'SW-Keller', ip: '198.51.100.2',
    head: ['version 17.9', 'service password-encryption', '!', 'hostname SW-Keller', '!', 'enable secret 9 $9$kT7uRe2WzXq9Bd$5mQ1sLpV8yNcHf4JgA0tKiE3oZr6UxDwYb7GvM2TnSk', '!', 'switch 1 provision c9200l-48p-4g', 'switch 2 provision c9200l-24p-4g', '!', 'spanning-tree mode rapid-pvst'],
    ports: [['Po1', 'Port-channel1', 'Zum Verteiler', 'trunk', 'connected'], ...first, ...[1, 2, 3, 4].map((n) => uplink(1, n)), ...second, ...[1, 2, 3, 4].map((n) => uplink(2, n))],
    version: ['Cisco IOS XE Software, Version 17.09.05', '', 'SW-Keller uptime is 12 weeks, 1 day, 5 hours, 40 minutes', '',
      'Switch Ports Model              SW Version        SW Image              Mode   ', '------ ----- -----              ----------        ----------            ----   ',
      '*    1 52    C9200L-48P-4G      17.09.05          CAT9K_LITE_IOSXE      INSTALL', '     2 28    C9200L-24P-4G      17.09.05          CAT9K_LITE_IOSXE      INSTALL', '', 'Configuration register is 0x102'],
  });
  const halle = output({
    host: 'SW-Halle', ip: '198.51.100.3',
    head: ['version 15.2', 'service password-encryption', '!', 'hostname SW-Halle', '!', 'enable secret 5 $1$pL9w$Yd3GkQz7RtVb2NxMs6HcJ1', '!', 'switch 1 provision ws-c2960x-24ts-l', '!', 'spanning-tree mode rapid-pvst'],
    ports: [...Array.from({ length: 24 }, (_, i) => i + 1).map((n) => (n <= 9 ? [...gig(1, n), `Halle Station ${n}`, 60, n === 4 ? 'notconnect' : 'connected']
      : n <= 12 ? [...gig(1, n), `Halle Buero ${n - 9}`, 10, 'connected', voice] : [...gig(1, n), null, 1, 'disabled'])),
    [...gig(1, 25), 'Zu SW-Keller', 'trunk', 'connected'], ...[26, 27, 28].map((n) => [...gig(1, n), null, 1, 'disabled'])],
    version: ['Cisco IOS Software, C2960X Software (C2960X-UNIVERSALK9-M), Version 15.2(7)E8, RELEASE SOFTWARE (fc2)', '', 'SW-Halle uptime is 40 weeks, 2 days, 7 hours, 3 minutes', '',
      'Switch Ports Model                     SW Version            SW Image                 ', '------ ----- -----                     ----------            ----------               ',
      '*    1 28    WS-C2960X-24TS-L          15.2(7)E8             C2960X-UNIVERSALK9-M     ', '', 'Configuration register is 0xF'],
  });
  return [...keller, ...halle].join('\n');
}

export const EXAMPLES = { 'office.txt': () => office(), 'office-before.txt': () => office(true), 'lab.txt': lab, 'capture.txt': capture, 'stack.txt': stack };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await mkdir(dir, { recursive: true });
  for (const [name, build] of Object.entries(EXAMPLES)) await writeFile(new URL(name, dir), build());
  console.log(`Wrote ${Object.keys(EXAMPLES).join(', ')}`);
}
