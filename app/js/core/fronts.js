// What the fronts of the real devices look like: which group of sockets sits
// where, how the uplinks are arranged and numbered, and where the buttons,
// status lights and service sockets are. Read from the front panel figures in
// Cisco's hardware installation guides and the photos in its data sheets.
//
// A model without an entry has no such source yet. It is drawn in a neutral
// arrangement, and the app says so. Never add an entry from memory.
//
// Fields:
//   body     colour of the front: teal, slate, graphite, black, blue, silver, white
//   grid     columns of each group of main ports, from left to right
//   first    number of groups on the left that are only a blank panel
//   rows     2 (odd ports on top, even below) or 1 (all ports in the lower row)
//   lead     blank width before the first group
//   gap      space between the groups
//   tail     blank width after the last group
//   single   from this port on, each port has a column of its own (lower row)
//   vents    'between' the groups or on 'top' of them
//   end      parts right of the uplinks, such as the power inlet
//   leds     where the port lights are: above, middle (between the rows), below,
//            or panel (all of them on a panel at the left)
//   side     parts left of the ports
//   strip    parts in the strip above the ports
//   up       arrangement of the uplinks, see UPLINKS
//   upTop    service sockets above the uplinks
//   module   the uplinks sit on a removable network module
//   tall     all modules for this switch have their cages in two rows
//   countOn  uplinks continue the numbers of the main ports
//   blank    'vent' if the blank panel is perforated
//   pitch    distance from one main port to the next, if not the usual one
//   byRow    the numbers run along the upper row first, then along the lower
//   kinds    sockets of the upper and the lower row, if they differ
//   dualDown every main port has a cage above its RJ45 socket
//   service  column between the uplinks with the console and management sockets
//   mgig     first and last port with the blue multigigabit mark

const cage = (col, row = 1) => ({ kind: 'sfp', col, row });
const jack = (col, row = 1) => ({ kind: 'rj45', col, row });
const fiber = (col, row = 1) => ({ kind: 'fiber', col, row });
const wide = (col, row = 1) => ({ kind: 'wide', col, row });
const qsfp = (col, row = 1) => ({ kind: 'qsfp', col, row });
const pair = (n) => [Math.floor((n - 1) / 2), (n - 1) % 2];
const grid = (n, socket) => [socket(Math.floor((n - 1) / 2), (n - 1) % 2)];

/** Sockets of uplink n. Two sockets mean: one port, use either of them. */
export const UPLINKS = {
  row: (n) => [cage(n - 1)],
  spread: (n) => [cage((n - 1) * 1.6)],
  qsfp: (n) => [qsfp((n - 1) * 1.8)],
  qsfpGrid: (n) => [qsfp(pair(n)[0] * 1.35, pair(n)[1])],
  grid: (n) => grid(n, cage),
  spreadGrid: (n) => [cage(Math.floor((n - 1) / 2) * 1.3, (n - 1) % 2)],
  copper: (n) => [jack((n - 1) * 1.4)],
  jacks: (n) => [jack(n - 1)],
  jackGrid: (n) => grid(n, jack),
  fibers: (n) => [fiber(n - 1)],
  farCages: (n) => [cage((n - 1) * 2.4)],
  farCopper: (n) => [jack((n - 1) * 2)],
  wideRow: (n) => [wide((n - 1) * 6)],
  wideStack: (n) => [wide(0, n - 1)],
  // X2 slots, upper and lower: 1 to 4 are the cages of a converter, 5 and 6
  // the slots themselves, see layout.js.
  x2: (n) => (n > 4 ? [wide(0, n - 5)] : [cage(((n - 1) % 2) * 1.5 + 0.2, Math.floor((n - 1) / 2))]),
  wideAfter: (n) => [wide(1.4, n - 1)],
  // The last four ports of the 4948: sockets next to the others, cages far right.
  farDual: (n) => [jack(...pair(n)), cage(3.8 + pair(n)[0] * 1.3, pair(n)[1])],
  cagesThenWide: (n) => (n <= 4 ? [cage(1.6 + pair(n)[0] * 1.3, pair(n)[1])] : [wide(4.6 + (n - 5) * 3.1)]),
  copperThenCages: (n) => (n <= 2 ? [jack((n - 1) * 1.4)] : n <= 4 ? [cage((n - 1) * 1.4)] : [jack((n - 1) * 1.4)]),
  dual: (n) => [cage((n - 1) * 1.4, 0), jack((n - 1) * 1.4, 1)],
  dualSide: (n) => [jack((n - 1) * 3), cage((n - 1) * 3 + 1.3)],
  dualFour: (n) => { const col = [0, 1.5, 2.5, 4][n - 1]; return [cage(col, 0), jack(col, 1)]; },
  cagesOverCopper: (n) => (n <= 2 ? [cage((n - 1) * 1.4, 0)] : [jack((n - 3) * 1.4, 1)]),
  dualRow: (n) => [jack((n - 1) * 1.2), cage(1.4 + n)],
  fastRow: (n) => (n <= 2 ? [jack(0, n - 1), cage(n + 0.8)] : [cage(n + 0.8)]),
  fastGrid: (n) => (n <= 2 ? [jack(0, n - 1), cage(1.2, n - 1)] : [cage(2.3, n - 3)]),
};

const FOUR = [6, 6, 6, 6];
const half = (front) => ({ ...front, first: 2 });

// Hardware guides 2960_hg, 2960SHIG and the 2960-S data sheet
const c2960 = { body: 'teal', grid: FOUR, leds: 'above', side: 'column' };
const c2960s = { body: 'slate', grid: FOUR, leds: 'above', side: 'column', upTop: ['usb', 'console', 'mgmt'] };
// Hardware guides b_c2960l_24_48_hig and b_2960l-sm_24_48_hig
const c2960l = { body: 'silver', grid: FOUR, leds: 'below', side: 'modeUsbConsole', up: 'grid' };
// Hardware guide b_c2960xr_hig and the 2960-X/XR data sheet
const c2960x = { body: 'graphite', grid: FOUR, leds: 'below', side: 'mgmtConsole', strip: ['mode', 'leds', 'mini', 'usbA', 'usbA'], blank: 'vent' };
// Hardware guides b_c1000_24_48 and b_c1000_8_16
const c1000 = { body: 'white', leds: 'below', side: 'resetUsbConsole' };
// Hardware guide 3750x_3560x_HIG and the data sheet
const c3750x = { body: 'silver', grid: FOUR, leds: 'below', strip: ['mode', 'mini', 'leds'], module: true };
// Hardware guide Cat3650hig
const c3650 = { body: 'black', grid: FOUR, leds: 'below', strip: ['mode', 'leds', 'mini', 'usbA'], up: 'row' };
const c3650m = { ...c3650, strip: ['beacon', ...c3650.strip] };
// Hardware guide b_c3850_hig and the data sheet
const c3850 = { body: 'silver', grid: FOUR, leds: 'below', strip: ['mode', 'leds', 'mini', 'usbA'], module: true };
const c3850s = { ...c3850, strip: ['beacon', ...c3850.strip], rows: 1 };
// Hardware guide b-c9200-hig and the data sheet
const c9200 = { body: 'silver', grid: FOUR, leds: 'below', strip: ['beacon', 'mode', 'leds', 'mini', 'usbA', 'usbA'] };
// Hardware guide b_c9300_hig and the data sheet
const c9300 = { body: 'silver', grid: FOUR, leds: 'below', strip: ['beacon', 'mode', 'leds', 'mini', 'usbA'] };
const c9300x = { ...c9300, strip: [...c9300.strip, 'usbC'] };
// Hardware guide of the C9350
const c9350 = { body: 'silver', grid: FOUR, leds: 'below', side: 'tag', strip: ['beacon', 'mode', 'leds', 'usbC', 'usbC'], module: true };

// Hardware guide 2960_hg, 8-port switches
const c2960small = { body: 'teal', grid: [8], rows: 1, leds: 'above', side: 'columnConsole', tail: 70, up: 'dualSide' };
// Hardware guide hig2950_3 and Cisco's hardware view of the 2940, 2950, 3550
const c2950 = { body: 'teal', leds: 'above', side: 'column' };
const c2950wide = { ...c2950, grid: [6, 6], gap: 110, tail: 130, up: 'wideRow' };
// Hardware guide 2960c_3560c_hig and the 2960-C data sheet
const c2960c = { body: 'white', leds: 'above', side: 'compact' };
const c2960cg = { ...c2960c, side: 'compactUsb', grid: [4, 4], rows: 1, up: 'dual', countOn: true };
const pairs = (n) => ({ grid: Array(n).fill(1), gap: 10 });
// Hardware guide b_2960cx-3560cx_hig and the data sheet c78-733229
const cx = { body: 'silver', grid: [2, 2], gap: 18, leds: 'above', side: 'cx', countOn: true };
// Hardware guide 3560hig and Cisco's hardware view
const c3560 = { body: 'blue', leds: 'above', side: 'column' };
const right24 = { grid: [6, 6], lead: 380, gap: 72 };
const all48 = { grid: [8, 8, 8], gap: 22 };
// Data sheets of the 3560-E and 3750-E, port numbers from their hardware guide
const c3560e = { body: 'blue', grid: FOUR, leds: 'above', side: 'column', up: 'x2' };
// Hardware guide 3750hig
const c3750 = { body: 'silver', leds: 'above', side: 'column' };
const centre24 = { grid: [6, 6], lead: 190, gap: 150 };
// Hardware guide b-c9200cx-hig and the 9200CX architecture white paper
const c9200cx = { body: 'white', leds: 'below', side: 'card', grid: [4], end: 'inlet' };
// Hardware guide b_2960l-sm_8_16_hig
const c2960lsmall = { ...c2960l, side: 'modeUsbConsole' };
// Hardware guide 2918hig
const c2918 = { ...c2960 };
// Cisco's hardware views of the 2900 XL and 3500 XL
const c2900xl = { body: 'graphite', leds: 'above', side: 'column', rows: 1 };
const c3500xl = { body: 'graphite', leds: 'above', side: 'column' };
// Installation note OL_24795 of the 4500-X and its data sheet
const c4500x = { body: 'silver', leds: 'below', side: 'ventUsb', grid: [8, 8], module: true, tall: true };
// Installation guide 4900
const c4900 = { body: 'graphite', leds: 'below', side: 'lights', countOn: true, vents: 'top' };
// Hardware guide b_catalyst_9500_hig, port mapping included, and the data sheet
const c9500 = { body: 'silver', leds: 'above', side: 'consoleMgmt' };
const c9500h = { body: 'silver', leds: 'below', side: 'mgmtUsb', vents: 'top' };
// Data sheet of the Digital Building series
const cdb = { body: 'black', leds: 'above', grid: [4], up: 'jackGrid', tail: 6, end: 'usbConsole' };
// Hardware guides ie4010_hig and ie5000_hig
const ie = { body: 'black', leds: 'panel', side: 'industrial', grid: [4, 4, 4], byRow: true, kinds: ['rj45', 'sfp'], up: 'row', countOn: true };
// Hardware guide me3400e_hig and the data sheet
const me3400e = { body: 'graphite', leds: 'above', side: 'metro' };

const FRONTS = [
  [/^C2940-8TT$/, { ...c2950, side: 'lights', grid: [8], rows: 1, tail: 50, up: 'jacks' }],
  [/^C2950-12$/, { ...c2950, grid: [8, 4], rows: 1, tail: 540 }],
  [/^C2950-24$/, { ...c2950, grid: [8, 8, 8], rows: 1, tail: 60 }],
  [/^C2950(C|SX)-24$/, { ...c2950, grid: [8, 8, 8], rows: 1, up: 'fibers' }],
  [/^C2950T-24$/, { ...c2950, grid: [8, 8, 8], rows: 1, up: 'jacks' }],
  [/^C2950G-12-EI$/, { ...c2950wide, grid: [6], tail: 480 }],
  [/^C2950G-24-EI$|^C3550-24$/, c2950wide],
  [/^C2950G-48-EI$|^C3550-48$/, { ...c2950, ...all48, up: 'wideStack' }],
  [/^C2950SX-48-SI$/, { ...c2950, ...all48, up: 'fibers' }],
  [/^C2950T-48-SI$/, { ...c2950, ...all48, up: 'jacks' }],
  [/^C2918-24TT$/, half({ ...c2918, up: 'copper' })],
  [/^C2918-24TC$/, half({ ...c2918, up: 'dual' })],
  [/^C2918-48TT$/, { ...c2918, up: 'copper' }],
  [/^C2918-48TC$/, { ...c2918, up: 'dual' }],
  [/^C2908-XL$/, { ...c2900xl, grid: [8], tail: 560 }],
  [/^C2912-XL$/, { ...c2900xl, grid: [8, 4], gap: 8, tail: 560 }],
  [/^C2924-XL$/, { ...c2900xl, grid: [8, 8, 8], gap: 8, tail: 60 }],
  [/^C2924C-XL$/, { ...c2900xl, grid: [8, 8, 6], gap: 8, up: 'fibers', countOn: true }],
  [/^C3508G-XL$/, { ...c3500xl, grid: [8], rows: 1, pitch: 114 }],
  [/^C3512-XL$/, { ...c3500xl, grid: [6], tail: 360, up: 'wideRow' }],
  [/^C3524-XL$/, { ...c3500xl, grid: [6, 6], gap: 60, tail: 60, up: 'wideRow' }],
  [/^C3548-XL$/, { ...c3500xl, ...all48, up: 'wideStack' }],
  [/^C3550-12T$/, { ...c2950, grid: [10], rows: 1, pitch: 66, vents: 'top', up: 'wideStack', countOn: true }],
  [/^C3550-24PWR$/, { ...c2950wide, tail: 340, up: 'wideStack' }],
  [/^C3550-24-FX$/, { ...c2950, grid: [24], rows: 1, up: 'wideStack' }],
  [/^C2970G-24T$/, { ...c2950, ...centre24, tail: 260, vents: 'between' }],
  [/^C2970G-24TS$/, { ...c2950, ...centre24, tail: 60, vents: 'top', up: 'row' }],

  [/^C(2960|3560)-8(TC|PC)$/, c2960small],
  [/^C2960PD-8TT$/, { ...c2960small, up: 'jacks' }],
  [/^C2960G-8TC$/, { ...c2960small, grid: [7], countOn: true }],
  [/^C3560-12PC$/, { ...c2960small, grid: [6], rows: 2, tail: 160 }],
  [/^C2960CPD-8/, { ...c2960c, grid: [8], rows: 1, up: 'copper' }],
  [/^C(2960|3560)CG-8/, c2960cg],
  [/^C3560CPD-8PT$/, { ...c2960cg, up: 'copper' }],
  [/^C(2960|3560)C-8/, { ...c2960c, ...pairs(4), lead: 96, up: 'dual' }],
  [/^C(2960|3560)C-12PC$/, { ...c2960c, ...pairs(6), up: 'dual' }],

  [/^C(2960|3560)CX-8(TC|PC)$/, { ...cx, tail: 90, up: 'copperThenCages' }],
  [/^C3560CX-8PT$/, { ...cx, tail: 90, up: 'copper' }],
  [/^C3560CX-12/, { ...cx, grid: [2, 2, 2], up: 'copperThenCages' }],
  [/^C3560CX-8XPD$/, { ...cx, grid: [1, 1, 1, 1, 1], gap: 24, tail: 40, single: 7, mgig: [7, 8], countOn: false, up: 'spread' }],

  [/^C3560(V2)?-24/, { ...c3560, ...right24, up: 'spread' }],
  [/^C3560G-24/, { ...c3560, ...right24, up: 'spreadGrid', countOn: true }],
  [/^C3560(V2)?-48/, { ...c3560, ...all48, up: 'spreadGrid' }],
  [/^C3560G-48/, { ...c3560, ...all48, up: 'spreadGrid', countOn: true }],
  [/^C3560E-24/, half(c3560e)],
  [/^C3560E-48/, c3560e],
  [/^C3560E-12SD$/, { ...c3560e, grid: [4, 4, 4], rows: 1, lead: 200, gap: 50, tail: 190, vents: 'top' }],

  [/^C3750(V2)?-24[TP]S$/, { ...c3750, ...right24, up: 'spread' }],
  [/^C3750-24FS$/, { ...c3750, grid: [8, 8, 8], rows: 1, up: 'spread' }],
  [/^C3750V2-24FS$/, { ...c3750, grid: [4, 4, 4], lead: 150, gap: 96, tail: 110, vents: 'between', up: 'spread' }],
  [/^C3750G-12S$/, { ...c3750, grid: [4, 4, 4], rows: 1, lead: 440, tail: 30 }],
  [/^C3750G-16TD$/, { ...c3750, grid: [8], lead: 190, tail: 330, vents: 'between', up: 'wideRow' }],
  [/^C3750G-24T$/, { ...c3750, ...centre24, tail: 260, vents: 'between' }],
  [/^C3750G-24TS$/, { ...c3750, ...centre24, tail: 60, vents: 'top', up: 'row', countOn: true }],
  [/^C3750G-24(TS-[SE]1U|PS)$/, { ...c3750, ...right24, up: 'spreadGrid', countOn: true }],
  [/^C3750(V2)?-48/, { ...c3750, ...all48, up: 'spreadGrid' }],
  [/^C3750G-48/, { ...c3750, ...all48, up: 'spreadGrid', countOn: true }],
  [/^C3750E-24/, half({ ...c3560e, body: 'silver' })],
  [/^C3750E-48/, { ...c3560e, body: 'silver' }],

  [/^C9200CX-8PT-2G$/, { ...c9200cx, tail: 240, up: 'farCopper', end: undefined }],
  [/^C9200CX-8P-/, { ...c9200cx, tail: 56, up: 'copperThenCages' }],
  [/^C9200CX-8UXG-/, { ...c9200cx, tail: 170, up: 'spread', mgig: [5, 8] }],
  [/^C9200CX-12P-/, { ...c9200cx, grid: [6], up: 'copperThenCages' }],
  [/^C9200CX-12T-/, { ...c9200cx, grid: [6], up: 'copperThenCages', end: undefined }],

  [/^C2960-24-S$/, half(c2960)],
  [/^C2960[-+]24(TC|PC|LC)$/, half({ ...c2960, up: 'dual' })],
  [/^C2960[-+]48TC$/, { ...c2960, up: 'dual' }],
  [/^C2960-24(TT|LT)$/, half({ ...c2960, up: 'copper' })],
  [/^C2960-48TT$/, { ...c2960, up: 'copper' }],
  [/^C2960[-+]48PST$/, { ...c2960, up: 'cagesOverCopper' }],
  [/^C2960G-24TC$/, { ...c2960, grid: [5, 5], lead: 300, gap: 56, up: 'dualFour', countOn: true }],
  [/^C2960G-48TC$/, { ...c2960, grid: [8, 8, 6], up: 'dualFour', countOn: true }],

  [/^C2960S-24(TS-L|PS)$/, half({ ...c2960s, up: 'row' })],
  [/^C2960S-F?48(TS-L|LPS|FPS)$/, { ...c2960s, up: 'row' }],
  [/^C2960S-(24(TD|PD|TS-S)|F24(TS-L|TS-S|PS))$/, half({ ...c2960s, up: 'spread' })],
  [/^C2960S-(48(TD|LPD|FPD|TS-S)|F48TS-S)$/, { ...c2960s, up: 'spread' }],

  [/^C2960L-(SM-)?8/, { ...c2960lsmall, grid: [4], lead: 10, tail: 200 }],
  [/^C2960L-(SM-)?16/, { ...c2960lsmall, grid: [4, 4], lead: 26, gap: 40, tail: 30 }],
  [/^C2960L-(SM-)?24/, half(c2960l)],
  [/^C2960L-(SM-)?48/, c2960l],

  [/^C2960X-24(TS-L|PS)$|^C2960XR-24(TS|PS)$/, half({ ...c2960x, up: 'spreadGrid' })],
  [/^C2960X-48(TS-L|LPS|FPS)$|^C2960XR-48(TS|LPS|FPS)$/, { ...c2960x, up: 'spreadGrid' }],
  [/^C2960XR?-24(TD|PD)$/, half({ ...c2960x, up: 'spread' })],
  [/^C2960XR?-48(TD|LPD|FPD)$/, { ...c2960x, up: 'spread' }],

  [/^C1000-24/, { ...c1000, grid: [6, 6], lead: 250, gap: 64, up: 'row' }],
  [/^C1000-48/, { ...c1000, grid: FOUR, up: 'grid' }],
  [/^C1000FE-24/, { ...c1000, side: 'resetUsb', grid: [6, 6], lead: 270, gap: 6, up: 'fastRow' }],
  [/^C1000FE-48/, { ...c1000, side: 'resetUsb', grid: FOUR, up: 'fastGrid' }],
  [/^C1000-8/, { ...c1000, grid: [4, 4], rows: 1, up: 'dualRow', countOn: true }],
  [/^C1000-16/, { ...c1000, grid: [4, 4], gap: 64, up: 'row', countOn: true }],

  [/^C3560X-24/, half({ ...c3750x, body: 'blue' })],
  [/^C3560X-48/, { ...c3750x, body: 'blue' }],
  [/^C3750X-24[TPU]$/, half(c3750x)],
  [/^C3750X-48/, c3750x],
  [/^C3750X-12S$/, half({ ...c3750x, rows: 1 })],
  [/^C3750X-24S$/, { ...c3750x, rows: 1 }],

  [/^C3650-24/, half(c3650)],
  [/^C3650-48/, c3650],
  [/^C3650-8X24UQ$/, half({ ...c3650m, mgig: [17, 24] })],
  [/^C3650-12X48UQ$/, { ...c3650m, mgig: [37, 48] }],
  [/^C3650-12X48UZ$/, { ...c3650m, up: 'qsfp', mgig: [37, 48] }],

  [/^C3850-48[TPFU]$/, c3850],
  [/^C3850-12X48U$/, { ...c3850, mgig: [37, 48] }],
  [/^C3850-24XU$/, { ...c3850, first: 1, mgig: [1, 24] }],
  [/^C3850-12(S|XS)$/, half(c3850s)],
  [/^C3850-24S$/, c3850s],
  [/^C3850-24XS$/, { ...c3850s, strip: c3850.strip }],

  [/^C9200-24(T|P|PB)$/, half({ ...c9200, module: true })],
  [/^C9200-48(T|P|PL|PB)$/, { ...c9200, module: true }],
  [/^C9200L-24[TP]-4/, half({ ...c9200, up: 'row' })],
  [/^C9200L-48(T|P|PL)-4/, { ...c9200, up: 'row' }],
  [/^C9200L-24PXG-/, half({ ...c9200, up: 'row', mgig: [17, 24] })],
  [/^C9200L-48PXG-4X$/, { ...c9200, up: 'row', mgig: [37, 48] }],
  [/^C9200L-48PXG-2Y$/, { ...c9200, up: 'row', mgig: [41, 48] }],

  [/^C9300-24(T|P|U|UB|H)$/, half({ ...c9300, module: true })],
  [/^C9300-24(UX|UXB)$/, half({ ...c9300, module: true, mgig: [1, 24] })],
  [/^C9300-48(T|P|U|UB|H)$/, { ...c9300, module: true }],
  [/^C9300-48(UXM|UN)$/, { ...c9300, module: true, mgig: [1, 48] }],
  [/^C9300-48S$/, { ...c9300, strip: ['beacon', 'mode', 'leds', 'mini'], side: 'usb', module: true }],
  [/^C9300L-24[TP]-4/, half({ ...c9300, up: 'row' })],
  [/^C9300L-48(T|P|PF)-4/, { ...c9300, up: 'row' }],
  [/^C9300LM-48/, { ...c9300x, up: 'row' }],
  [/^C9300X-24Y$/, { ...c9300x, rows: 1, leds: 'middle', module: true }],

  [/^C4500X-/, c4500x],
  [/^C4928-10GE$/, { ...c4900, grid: [4, 4, 4], gap: 34, up: 'cagesThenWide', service: 0 }],
  [/^C4948$/, { ...c4900, grid: [8, 8, 6], tail: -20, up: 'farDual', service: 2.4 }],
  [/^C4948-10GE$/, { ...c4900, grid: [8, 8, 8], up: 'wideAfter', service: 0 }],

  [/^C9500-12Q$/, { ...c9500, grid: [3, 3], pitch: 78, gap: 24, vents: 'top' }],
  [/^C9500-24Q$/, { ...c9500, grid: [3, 3, 3, 3], pitch: 62, gap: 20, vents: 'top' }],
  [/^C9500-16X$/, { ...c9500, grid: [4, 4], lead: 420, module: true, tall: true }],
  [/^C9500-40X$/, { ...c9500, grid: [8, 8, 4], module: true, tall: true }],
  [/^C9500-32C$/, { ...c9500h, grid: [16], pitch: 64 }],
  [/^C9500-24Y4C$/, { ...c9500h, grid: [12], tail: 460, up: 'qsfpGrid', countOn: true }],
  [/^C9500-48Y4C$/, { ...c9500h, grid: [12, 12], up: 'qsfpGrid', countOn: true }],
  [/^C9500X-28C8D$/, { ...c9500h, side: 'slim', grid: [7, 4, 7], pitch: 62, gap: 12 }],

  [/^CDB-8[UP]$/, cdb],
  [/^IE-4010-16S12P$/, { ...ie, tail: 10, end: 'ie4010' }],
  [/^IE-5000-/, { ...ie, end: 'ie5000' }],
  [/^ME-3400E-24TS$/, { ...me3400e, grid: [6, 6], lead: 24, gap: 34, tail: 34, up: 'dual' }],
  [/^ME-3400EG-12CS$/, { ...me3400e, grid: [4, 4, 4], rows: 1, dualDown: true, lead: 24, gap: 34, tail: 34, up: 'spreadGrid', countOn: true }],
  [/^ME-3400EG-2CS$/, { ...me3400e, side: 'metroSmall', grid: [2], pitch: 80, rows: 1, dualDown: true, lead: 60, tail: 20, up: 'farCages', countOn: true }],

  [/^C9350-24[TPU]$/, half(c9350)],
  [/^C9350-24HX$/, half({ ...c9350, side: undefined, leds: 'middle' })],
  [/^C9350-48[TPU]$/, c9350],
  [/^C9350-48(TX|HX|HXN)$/, { ...c9350, leds: 'middle' }],
];

const NEUTRAL = { body: 'graphite', leds: 'below', rows: 2, first: 0, lead: 0, gap: 14, tail: 0, strip: [], up: 'grid' };

const documented = (model) => (model ? FRONTS.find(([pattern]) => pattern.test(model.id))?.[1] ?? null : null);

/** Whether Cisco's documents show the arrangement of this model. */
export const isDocumented = (model) => !!documented(model);

/** The arrangement for a front from layoutFronts(). */
export function arrangementOf(front) {
  const known = front.modelFits ? documented(front.model) : null;
  const spec = { ...NEUTRAL, ...known };
  const columns = Math.ceil(Math.max(0, ...front.down.map((s) => s.n)) / spec.rows);
  if (!known) {
    spec.grid = Array.from({ length: Math.max(1, Math.ceil(columns / 6)) }, (_, i) => Math.min(6, Math.max(1, columns - i * 6)));
    if (front.model?.upKind === 'rj45') spec.up = 'neutralCopper';
  }
  if (spec.module) spec.up = moduleKind(front.up);
  if (spec.tall) spec.up = spec.up === 'qsfp' ? 'qsfpGrid' : 'grid';
  return spec;
}

/** Network modules have eight cages in two rows, four in a row, or two. */
function moduleKind(slots) {
  const highest = Math.max(0, ...slots.map((s) => s.n));
  const types = new Set(slots.map((s) => s.port?.type));
  if (highest > 4) return 'grid';
  if ([...types].some((t) => t === 'Hu') && highest > 2) return 'grid';
  return highest <= 2 && [...types].some((t) => t === 'Fo' || t === 'Hu') ? 'qsfp' : 'row';
}

/** Sockets of uplink n: [{ kind, col, row }]. */
export function uplinkSockets(spec, n) {
  if (spec.up === 'neutralCopper') return grid(n, jack);
  return UPLINKS[spec.up](n);
}

/** Which of two sockets of a port is in use, if the status says so. */
export function socketInUse(port) {
  const media = port?.media ?? '';
  if (/sfp|base-?(sx|lx|lh|zx|bx|ex|fx|sr|lr)/i.test(media)) return 'sfp';
  return /base-?t|10\/100/i.test(media) ? 'rj45' : null;
}
