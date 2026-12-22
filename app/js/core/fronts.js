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
//   leds     where the port lights are: above, middle (between the rows), below
//   side     parts left of the ports
//   strip    parts in the strip above the ports
//   up       arrangement of the uplinks, see UPLINKS
//   upTop    service sockets above the uplinks
//   module   the uplinks sit on a removable network module
//   countOn  uplinks continue the numbers of the main ports
//   blank    'vent' if the blank panel is perforated
//   mgig     first and last port with the blue multigigabit mark

const cage = (col, row = 1) => ({ kind: 'sfp', col, row });
const jack = (col, row = 1) => ({ kind: 'rj45', col, row });
const grid = (n, socket) => [socket(Math.floor((n - 1) / 2), (n - 1) % 2)];

/** Sockets of uplink n. Two sockets mean: one port, use either of them. */
export const UPLINKS = {
  row: (n) => [cage(n - 1)],
  spread: (n) => [cage((n - 1) * 1.6)],
  qsfp: (n) => [{ kind: 'qsfp', col: (n - 1) * 1.8, row: 1 }],
  grid: (n) => grid(n, cage),
  spreadGrid: (n) => [cage(Math.floor((n - 1) / 2) * 1.3, (n - 1) % 2)],
  copper: (n) => [jack((n - 1) * 1.4)],
  dual: (n) => [cage((n - 1) * 1.4, 0), jack((n - 1) * 1.4, 1)],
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

const FRONTS = [
  [/^C2960-24-S$/, half(c2960)],
  [/^C2960[-+]24(TC|PC|LC)$/, half({ ...c2960, up: 'dual' })],
  [/^C2960[-+]48TC$/, { ...c2960, up: 'dual' }],
  [/^C2960-24(TT|LT)$/, half({ ...c2960, up: 'copper' })],
  [/^C2960-48TT$/, { ...c2960, up: 'copper' }],
  [/^C2960[-+]48PST$/, { ...c2960, up: 'cagesOverCopper' }],
  [/^C2960G-24TC$/, { ...c2960, grid: [5, 5], lead: 300, gap: 56, up: 'dualFour', countOn: true }],
  [/^C2960G-48TC$/, { ...c2960, grid: [8, 8, 6], up: 'dualFour', countOn: true }],

  [/^C2960S-24(TS-L|PS)$/, half({ ...c2960s, up: 'row' })],
  [/^C2960S-48(TS-L|LPS|FPS)$/, { ...c2960s, up: 'row' }],
  [/^C2960S-24(TD|PD|TS-S)$/, half({ ...c2960s, up: 'spread' })],
  [/^C2960S-48(TD|LPD|FPD|TS-S)$/, { ...c2960s, up: 'spread' }],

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

  [/^C9350-24[TPU]$/, half(c9350)],
  [/^C9350-24HX$/, half({ ...c9350, side: undefined, leds: 'middle' })],
  [/^C9350-48[TPU]$/, c9350],
  [/^C9350-48(TX|HX|HXN)$/, { ...c9350, leds: 'middle' }],
];

const NEUTRAL = { body: 'graphite', leds: 'below', rows: 2, first: 0, lead: 0, gap: 14, strip: [], up: 'grid' };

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
