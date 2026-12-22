// Port counts of common Cisco Catalyst access switches, taken from Cisco's
// data sheets and hardware installation guides. They only decide how many
// sockets the picture has and where they sit; the front stays a generic one.
//
// To add a model: [part numbers without the WS- prefix, downlinks, uplinks].
// Part numbers separated by spaces share the same layout. Options:
//   sfp      the downlinks are SFP cages instead of RJ45 sockets
//   copper   the uplinks are RJ45 sockets
//   modular  the uplinks sit on a network module, so their number is not
//            fixed: only the ones named in the pasted text are drawn
const FAMILIES = [
  ['Catalyst 1000', [
    ['C1000-24T-4G C1000-24P-4G C1000-24FP-4G C1000-24T-4X C1000-24P-4X C1000-24FP-4X', 24, 4],
    ['C1000-48T-4G C1000-48P-4G C1000-48FP-4G C1000-48T-4X C1000-48P-4X C1000-48FP-4X', 48, 4],
    ['C1000FE-24T-4G C1000FE-24P-4G', 24, 4],
    ['C1000FE-48T-4G C1000FE-48P-4G', 48, 4],
    ['C1000-8T-2G C1000-8P-2G C1000-8FP-2G C1000-8T-E-2G C1000-8P-E-2G C1000-8FP-E-2G', 8, 2],
    ['C1000-16T-2G C1000-16P-2G C1000-16FP-2G C1000-16T-E-2G C1000-16P-E-2G', 16, 2],
  ]],
  ['Catalyst 2960', [
    ['C2960-24TT C2960-24LT', 24, 2, 'copper'],
    ['C2960-48TT', 48, 2, 'copper'],
    ['C2960-24TC C2960-24PC C2960-24LC', 24, 2],
    ['C2960-48TC', 48, 2],
    ['C2960-48PST', 48, 4],
    ['C2960-24-S', 24, 0],
    ['C2960G-24TC', 24, 4],
    ['C2960G-48TC', 48, 4],
  ]],
  ['Catalyst 2960-Plus', [
    ['C2960+24TC C2960+24PC C2960+24LC', 24, 2],
    ['C2960+48TC', 48, 2],
    ['C2960+48PST', 48, 4],
  ]],
  ['Catalyst 2960-L', [
    ['C2960L-24TS C2960L-24PS C2960L-24TQ C2960L-24PQ C2960L-SM-24TS C2960L-SM-24PS C2960L-SM-24TQ C2960L-SM-24PQ', 24, 4],
    ['C2960L-48TS C2960L-48PS C2960L-48TQ C2960L-48PQ C2960L-SM-48TS C2960L-SM-48PS C2960L-SM-48TQ C2960L-SM-48PQ', 48, 4],
    ['C2960L-8TS C2960L-8PS C2960L-SM-8TS C2960L-SM-8PS', 8, 2],
    ['C2960L-16TS C2960L-16PS C2960L-SM-16TS C2960L-SM-16PS', 16, 2],
  ]],
  ['Catalyst 2960-S', [
    ['C2960S-24TS-L C2960S-24PS', 24, 4],
    ['C2960S-48TS-L C2960S-48LPS C2960S-48FPS', 48, 4],
    ['C2960S-24TD C2960S-24PD C2960S-24TS-S', 24, 2],
    ['C2960S-48TD C2960S-48LPD C2960S-48FPD C2960S-48TS-S', 48, 2],
  ]],
  ['Catalyst 2960-X', [
    ['C2960X-24TS-L C2960X-24PS C2960X-24PSQ', 24, 4],
    ['C2960X-48TS-L C2960X-48LPS C2960X-48FPS', 48, 4],
    ['C2960X-24TS-LL C2960X-24TD C2960X-24PD', 24, 2],
    ['C2960X-48TS-LL C2960X-48TD C2960X-48LPD C2960X-48FPD', 48, 2],
  ]],
  ['Catalyst 2960-XR', [
    ['C2960XR-24TS C2960XR-24PS', 24, 4],
    ['C2960XR-48TS C2960XR-48LPS C2960XR-48FPS', 48, 4],
    ['C2960XR-24TD C2960XR-24PD', 24, 2],
    ['C2960XR-48TD C2960XR-48LPD C2960XR-48FPD', 48, 2],
  ]],
  ['Catalyst 3560-X', [
    ['C3560X-24T C3560X-24P C3560X-24U', 24, 0, 'modular'],
    ['C3560X-48T C3560X-48P C3560X-48PF C3560X-48U', 48, 0, 'modular'],
  ]],
  ['Catalyst 3650', [
    ['C3650-24TS C3650-24PS C3650-24TD C3650-24PD C3650-24PDM C3650-8X24UQ', 24, 4],
    ['C3650-48TS C3650-48PS C3650-48FS C3650-48TD C3650-48PD C3650-48FD C3650-48TQ C3650-48PQ C3650-48FQ C3650-48FQM C3650-12X48UQ', 48, 4],
    ['C3650-8X24PD', 24, 2],
    ['C3650-12X48FD C3650-12X48UZ', 48, 2],
    ['C3650-12X48UR', 48, 8],
  ]],
  ['Catalyst 3750-X', [
    ['C3750X-24T C3750X-24P C3750X-24U', 24, 0, 'modular'],
    ['C3750X-48T C3750X-48P C3750X-48PF C3750X-48U', 48, 0, 'modular'],
    ['C3750X-12S', 12, 0, 'modular sfp'],
    ['C3750X-24S', 24, 0, 'modular sfp'],
  ]],
  ['Catalyst 3850', [
    ['C3850-24T C3850-24P C3850-24U C3850-24XU', 24, 0, 'modular'],
    ['C3850-48T C3850-48P C3850-48F C3850-48U C3850-12X48U', 48, 0, 'modular'],
    ['C3850-12S C3850-12XS', 12, 0, 'modular sfp'],
    ['C3850-24S C3850-24XS', 24, 0, 'modular sfp'],
    ['C3850-48XS', 48, 4, 'sfp'],
  ]],
  ['Catalyst 9200', [
    ['C9200-24T C9200-24P C9200-24PB C9200-24PXG', 24, 0, 'modular'],
    ['C9200-48T C9200-48P C9200-48PL C9200-48PB C9200-48PXG', 48, 0, 'modular'],
  ]],
  ['Catalyst 9200L', [
    ['C9200L-24T-4G C9200L-24P-4G C9200L-24T-4X C9200L-24P-4X C9200L-24PXG-4X', 24, 4],
    ['C9200L-48T-4G C9200L-48P-4G C9200L-48PL-4G C9200L-48T-4X C9200L-48P-4X C9200L-48PL-4X C9200L-48PXG-4X', 48, 4],
    ['C9200L-24PXG-2Y', 24, 2],
    ['C9200L-48PXG-2Y', 48, 2],
  ]],
  ['Catalyst 9300', [
    ['C9300-24T C9300-24P C9300-24U C9300-24UX C9300-24UB C9300-24UXB C9300-24H', 24, 0, 'modular'],
    ['C9300-48T C9300-48P C9300-48U C9300-48UXM C9300-48UN C9300-48UB C9300-48H', 48, 0, 'modular'],
    ['C9300-24S', 24, 0, 'modular sfp'],
    ['C9300-48S', 48, 0, 'modular sfp'],
  ]],
  ['Catalyst 9300L', [
    ['C9300L-24T-4G C9300L-24P-4G C9300L-24T-4X C9300L-24P-4X C9300L-24UXG-4X', 24, 4],
    ['C9300L-48T-4G C9300L-48P-4G C9300L-48PF-4G C9300L-48T-4X C9300L-48P-4X C9300L-48PF-4X C9300L-48UXG-4X', 48, 4],
    ['C9300L-24UXG-2Q', 24, 2],
    ['C9300L-48UXG-2Q', 48, 2],
  ]],
  ['Catalyst 9300LM', [
    ['C9300LM-24U-4Y', 24, 4],
    ['C9300LM-48T-4Y C9300LM-48U-4Y C9300LM-48UX-4Y', 48, 4],
  ]],
  ['Catalyst 9300X', [
    ['C9300X-24HX', 24, 0, 'modular'],
    ['C9300X-48HX C9300X-48TX C9300X-48HXN', 48, 0, 'modular'],
    ['C9300X-12Y', 12, 0, 'modular sfp'],
    ['C9300X-24Y', 24, 0, 'modular sfp'],
  ]],
  ['C9350', [
    ['C9350-24T C9350-24P C9350-24U C9350-24HX', 24, 0, 'modular'],
    ['C9350-48T C9350-48TX C9350-48P C9350-48U C9350-48HX C9350-48HXN', 48, 0, 'modular'],
  ]],
];

/** [{ id, family, down, up, modular, downKind, upKind }], sorted per family. */
export const MODELS = FAMILIES.flatMap(([family, rows]) => rows
  .flatMap(([ids, down, up, options = '']) => ids.split(' ').map((id) => ({
    id,
    family,
    down,
    up,
    modular: options.includes('modular'),
    downKind: options.includes('sfp') ? 'sfp' : 'rj45',
    upKind: options.includes('copper') ? 'rj45' : 'sfp',
  })))
  .sort((a, b) => a.down - b.down || a.id.localeCompare(b.id)));

/**
 * Models whose drawing was compared with the front panel figures in Cisco's
 * hardware installation guides. All others have the right number of ports, but
 * their arrangement is generic, and the app says so.
 */
const CHECKED = new Set([]);

export const isChecked = (model) => CHECKED.has(model.id);

const byId = new Map(MODELS.map((m) => [m.id, m]));

export function getModel(id) {
  return byId.get(id) ?? null;
}

/**
 * Finds the model for a part number from the text, such as "WS-C2960X-48TS-L"
 * or "c9300-48p". Licence and region suffixes (-L, -E, -A) may follow.
 */
export function findModel(partNumber) {
  const name = String(partNumber ?? '').toUpperCase().replace(/^WS-/, '');
  let best = null;
  for (const model of MODELS) {
    if (name !== model.id && !name.startsWith(`${model.id}-`)) continue;
    if (!best || model.id.length > best.id.length) best = model;
  }
  return best;
}
