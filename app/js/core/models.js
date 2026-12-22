// Port counts of common Cisco Catalyst access switches, taken from Cisco's
// data sheets and hardware installation guides. They decide how many sockets
// the picture has; fronts.js describes where they sit.
//
// To add a model: [part numbers without the WS- prefix, downlinks, uplinks].
// Part numbers separated by spaces share the same layout. Options:
//   sfp      the downlinks are SFP cages instead of RJ45 sockets
//   copper   the uplinks are RJ45 sockets
//   fiber    the downlinks are built-in fibre sockets
//   fiberup  the uplinks are built-in fibre sockets
//   gbic     the uplinks are GBIC slots
//   gbicdown the downlinks are GBIC slots
//   qsfp     the downlinks are QSFP cages
//   slot1    the ports are named Te1/1 or, in a pair, Te1/1/1: the main ports
//            are slot 1 instead of 0
//   x2       the uplinks are X2 slots. Each takes one 10-gigabit module, or a
//            converter with two SFP cages that have port numbers of their own
//   both     the last two uplinks have two names: Gi1/0/15 and Te1/0/1 are the
//            same cage, depending on the speed of the module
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
  ['Catalyst 2900 XL', [
    ['C2908-XL', 8, 0],
    ['C2912-XL', 12, 0],
    ['C2924-XL', 24, 0],
    ['C2924C-XL', 22, 2, 'fiberup'],
  ]],
  ['Catalyst 2918', [
    ['C2918-24TT', 24, 2, 'copper'],
    ['C2918-24TC', 24, 2],
    ['C2918-48TT', 48, 2, 'copper'],
    ['C2918-48TC', 48, 2],
  ]],
  ['Catalyst 2940', [
    ['C2940-8TT', 8, 1, 'copper'],
  ]],
  ['Catalyst 2950', [
    ['C2950-12', 12, 0],
    ['C2950-24', 24, 0],
    ['C2950C-24', 24, 2, 'fiberup'],
    ['C2950SX-24', 24, 2, 'fiberup'],
    ['C2950T-24', 24, 2, 'copper'],
    ['C2950G-12-EI', 12, 2, 'gbic'],
    ['C2950G-24-EI', 24, 2, 'gbic'],
    ['C2950G-48-EI', 48, 2, 'gbic'],
    ['C2950SX-48-SI', 48, 2, 'fiberup'],
    ['C2950T-48-SI', 48, 2, 'copper'],
  ]],
  ['Catalyst 2960', [
    ['C2960-8TC', 8, 1],
    ['C2960PD-8TT', 8, 1, 'copper'],
    ['C2960-24TT C2960-24LT', 24, 2, 'copper'],
    ['C2960-48TT', 48, 2, 'copper'],
    ['C2960-24TC C2960-24PC C2960-24LC', 24, 2],
    ['C2960-48TC', 48, 2],
    ['C2960-48PST', 48, 4],
    ['C2960-24-S', 24, 0],
    ['C2960G-8TC', 7, 1],
    ['C2960G-24TC', 20, 4],
    ['C2960G-48TC', 44, 4],
  ]],
  ['Catalyst 2960-Plus', [
    ['C2960+24TC C2960+24PC C2960+24LC', 24, 2],
    ['C2960+48TC', 48, 2],
    ['C2960+48PST', 48, 4],
  ]],
  ['Catalyst 2960-C', [
    ['C2960C-8TC C2960C-8PC C2960CG-8TC', 8, 2],
    ['C2960C-12PC', 12, 2],
    ['C2960CPD-8TT C2960CPD-8PT', 8, 2, 'copper'],
  ]],
  ['Catalyst 2960-CX', [
    ['C2960CX-8TC C2960CX-8PC', 8, 4],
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
    ['C2960S-F24TS-L C2960S-F24TS-S C2960S-F24PS', 24, 2],
    ['C2960S-F48TS-L C2960S-F48LPS C2960S-F48FPS', 48, 4],
    ['C2960S-F48TS-S', 48, 2],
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
  ['Catalyst 2970', [
    ['C2970G-24T', 24, 0],
    ['C2970G-24TS', 24, 4],
  ]],
  ['Catalyst 3500 XL', [
    ['C3508G-XL', 8, 0, 'gbicdown'],
    ['C3512-XL', 12, 2, 'gbic'],
    ['C3524-XL', 24, 2, 'gbic'],
    ['C3548-XL', 48, 2, 'gbic'],
  ]],
  ['Catalyst 3550', [
    ['C3550-12T', 10, 2, 'gbic'],
    ['C3550-24 C3550-24PWR', 24, 2, 'gbic'],
    ['C3550-24-FX', 24, 2, 'gbic fiber'],
    ['C3550-48', 48, 2, 'gbic'],
  ]],
  ['Catalyst 3560', [
    ['C3560-8PC', 8, 1],
    ['C3560-12PC', 12, 1],
    ['C3560-24TS C3560-24PS C3560V2-24TS C3560V2-24PS', 24, 2],
    ['C3560-48TS C3560-48PS C3560V2-48TS C3560V2-48PS', 48, 4],
    ['C3560G-24TS C3560G-24PS', 24, 4],
    ['C3560G-48TS C3560G-48PS', 48, 4],
  ]],
  ['Catalyst 3560-C', [
    ['C3560C-8PC C3560CG-8TC C3560CG-8PC', 8, 2],
    ['C3560C-12PC', 12, 2],
    ['C3560CPD-8PT', 8, 2, 'copper'],
  ]],
  ['Catalyst 3560-CX', [
    ['C3560CX-8TC C3560CX-8PC', 8, 4],
    ['C3560CX-12TC C3560CX-12PC', 12, 4],
    ['C3560CX-12PD', 12, 4, 'both'],
    ['C3560CX-8PT', 8, 2, 'copper'],
    ['C3560CX-8XPD', 8, 2],
  ]],
  ['Catalyst 3560-E', [
    ['C3560E-24TD C3560E-24PD', 24, 2, 'x2'],
    ['C3560E-48TD C3560E-48PD C3560E-48PD-F', 48, 2, 'x2'],
    ['C3560E-12SD', 12, 2, 'x2 sfp'],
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
  ['Catalyst 3750', [
    ['C3750-24TS C3750-24PS C3750V2-24TS C3750V2-24PS', 24, 2],
    ['C3750-48TS C3750-48PS C3750V2-48TS C3750V2-48PS', 48, 4],
    ['C3750-24FS', 24, 2, 'fiber'],
    ['C3750V2-24FS', 24, 2, 'sfp'],
    ['C3750G-12S', 12, 0, 'sfp'],
    ['C3750G-16TD', 16, 1],
    ['C3750G-24T', 24, 0],
    ['C3750G-24TS C3750G-24TS-S1U C3750G-24TS-E1U C3750G-24PS', 24, 4],
    ['C3750G-48TS C3750G-48PS', 48, 4],
  ]],
  ['Catalyst 3750-E', [
    ['C3750E-24TD C3750E-24PD', 24, 2, 'x2'],
    ['C3750E-48TD C3750E-48PD C3750E-48PD-F', 48, 2, 'x2'],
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
  ['Catalyst 4500-X', [
    ['C4500X-16SFP+ C4500X-F-16SFP+ C4500X-24X', 16, 0, 'modular sfp slot1'],
    ['C4500X-32SFP+ C4500X-F-32SFP+ C4500X-40X', 32, 0, 'modular sfp slot1'],
  ]],
  ['Catalyst 4900', [
    ['C4928-10GE', 24, 6, 'sfp slot1'],
    ['C4948', 44, 4, 'slot1'],
    ['C4948-10GE', 48, 2, 'slot1'],
  ]],
  ['Catalyst 9200', [
    ['C9200-24T C9200-24P C9200-24PB C9200-24PXG', 24, 0, 'modular'],
    ['C9200-48T C9200-48P C9200-48PL C9200-48PB C9200-48PXG', 48, 0, 'modular'],
  ]],
  ['Catalyst 9200CX', [
    ['C9200CX-8PT-2G', 8, 2, 'copper'],
    ['C9200CX-8P-2X2G C9200CX-8P-2XGH', 8, 4],
    ['C9200CX-8UXG-2X C9200CX-8UXG-2XH', 8, 2],
    ['C9200CX-12P-2X2G C9200CX-12P-2XGH', 12, 4],
    ['C9200CX-12T-2X2G', 12, 5],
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
  ['Catalyst 9500', [
    ['C9500-12Q', 12, 0, 'qsfp'],
    ['C9500-24Q', 24, 0, 'qsfp'],
    ['C9500-32C', 32, 0, 'qsfp'],
    ['C9500-16X', 16, 0, 'modular sfp'],
    ['C9500-40X', 40, 0, 'modular sfp'],
    ['C9500-24Y4C', 24, 4, 'sfp'],
    ['C9500-48Y4C', 48, 4, 'sfp'],
    ['C9500X-28C8D', 36, 0, 'qsfp'],
  ]],
  ['C9350', [
    ['C9350-24T C9350-24P C9350-24U C9350-24HX', 24, 0, 'modular'],
    ['C9350-48T C9350-48TX C9350-48P C9350-48U C9350-48HX C9350-48HXN', 48, 0, 'modular'],
  ]],
  ['Catalyst Digital Building', [
    ['CDB-8U CDB-8P', 8, 2, 'copper'],
  ]],
  ['IE 4010', [
    ['IE-4010-16S12P IE-4010-4S24P', 24, 4, 'slot1'],
  ]],
  ['IE 5000', [
    ['IE-5000-12S12P-10G IE-5000-16S12P', 24, 4, 'slot1'],
  ]],
  ['ME 3400E', [
    ['ME-3400E-24TS', 24, 2],
    ['ME-3400EG-12CS', 12, 4],
    ['ME-3400EG-2CS', 2, 2],
  ]],
];

/** [{ id, family, down, up, modular, downKind, upKind }], sorted per family. */
export const MODELS = FAMILIES.flatMap(([family, rows]) => rows
  .flatMap(([ids, down, up, options = '']) => {
    const has = (option) => options.split(' ').includes(option);
    return ids.split(' ').map((id) => ({
      id,
      family,
      down,
      up,
      modular: has('modular'),
      x2: has('x2'),
      bothNames: has('both'),
      firstSlot: has('slot1') ? 1 : 0,
      downKind: has('sfp') ? 'sfp' : has('fiber') ? 'fiber' : has('gbicdown') ? 'wide' : has('qsfp') ? 'qsfp' : 'rj45',
      upKind: has('copper') ? 'rj45' : 'sfp',
    }));
  })
  .sort((a, b) => a.down - b.down || a.id.localeCompare(b.id)));

const byId = new Map(MODELS.map((m) => [m.id, m]));

export function getModel(id) {
  return byId.get(id) ?? null;
}

/** The 4500-X is sold as WS-C4500X-32SFP+ and may call itself WS-C4500X-32. */
const shorten = (name) => String(name ?? '').toUpperCase().replace(/^WS-/, '').replace(/SFP\+?/, '');

/**
 * Finds the model for a part number from the text, such as "WS-C2960X-48TS-L"
 * or "c9300-48p". Licence and region suffixes (-L, -E, -A) may follow.
 */
export function findModel(partNumber) {
  const name = shorten(partNumber);
  let best = null;
  for (const model of MODELS) {
    const id = shorten(model.id);
    if (name !== id && !name.startsWith(`${id}-`)) continue;
    if (!best || model.id.length > best.id.length) best = model;
  }
  return best;
}
