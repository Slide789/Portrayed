// Decides which port sits where on the front: main ports in two rows (odd on
// top, even below), uplinks on the right, one front per stack member.
import { findModel, getModel } from './models.js';

const STANDARD_SIZES = [8, 12, 16, 24, 48];

/** The model of a member: chosen by hand, or named in the text, or null. */
export function modelFor(sw, member, chosen) {
  if (chosen) return getModel(chosen);
  return findModel(sw.partNumbers.get(member) ?? sw.partNumbers.get(null) ?? (member === null ? sw.partNumbers.get(1) : null));
}

/**
 * Returns [{ member, model, modelFits, down: [slot], up: [slot], columns }].
 * A slot is { n, port, others }. port is null when the chosen model has this
 * socket but the text does not mention it.
 */
export function layoutFronts(sw, { model: chosen = null } = {}) {
  const front = sw.ports.filter((p) => p.kind === 'front');
  const members = [...new Set(front.map((p) => p.member))].sort((a, b) => a - b);
  return members.map((member) => {
    const ports = front.filter((p) => p.member === member);
    const model = modelFor(sw, member, chosen);
    let sides = model && splitSides(ports, model.down, model.bothNames ? model.up - 2 : 0);
    const sockets = model?.x2 ? model.up * 2 : model?.up;
    const modelFits = !model || (sides.up.every((s) => model.modular || s.n <= sockets) && sides.down.every((s) => s.n <= model.down));
    if (!model || !modelFits) sides = splitSides(ports, guessDownCount(ports));
    const { down } = sides;
    let { up } = sides;
    if (model && modelFits) {
      fill(down, model.down);
      if (model.x2) up = x2Slots(ports, model);
      else fill(up, model.up);
    }
    return { member, model, modelFits, down, up };
  });
}

function fill(slots, count) {
  const used = new Set(slots.map((s) => s.n));
  for (let n = 1; n <= count; n++) if (!used.has(n)) slots.push({ n, port: null, others: [] });
  slots.sort((a, b) => a.n - b.n);
}

/**
 * An X2 slot takes a 10-gigabit module (Te0/1) or a converter with two SFP
 * cages (Gi0/25 and Gi0/26 in the upper slot of a 24-port switch). The
 * configuration names all of them. The slot is drawn with two cages (n is 1 to
 * 4) if one of those is in use, else as one opening (n is 5 or 6).
 */
function x2Slots(ports, { down, up }) {
  const upper = (type, n) => ports.filter((p) => inMain(p) && (p.type === 'Te') === (type === 'Te') && p.port === n);
  return Array.from({ length: up }, (_, bay) => {
    const ten = upper('Te', bay + 1);
    const cages = [1, 2].map((i) => ({ n: bay * 2 + i, ports: upper('Gi', down + bay * 2 + i) }));
    const all = [...ten, ...cages.flatMap((c) => c.ports)];
    if (!ten.some(isLive) && cages.some((c) => c.ports.some(isLive))) {
      return cages.map((c, i) => ({ n: c.n, port: c.ports[0] ?? null, others: i === 0 ? ten : [] }));
    }
    return [{ n: 5 + bay, label: bay + 1, port: all[0] ?? null, others: all.slice(1) }];
  }).flat();
}

const inMain = (p) => (p.module ?? 0) === 0;

/** The interface type most of the main ports have, for example "Gi". */
function mainType(ports) {
  const counts = new Map();
  for (const p of ports.filter(inMain)) counts.set(p.type, (counts.get(p.type) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/**
 * Without a model: 28 numbered ports are 24 plus 4 uplinks, 52 are 48 plus 4,
 * and so on. This only affects the position in the picture.
 */
function guessDownCount(ports) {
  const main = ports.filter(inMain);
  const taken = takenNumbers(main);
  const highest = Math.max(0, ...main.filter((p) => p.type === mainType(main) || !taken.has(p.port)).map((p) => p.port));
  const size = STANDARD_SIZES.findLast((s) => s <= highest);
  return size && highest - size <= 4 ? size : highest;
}

function takenNumbers(ports) {
  const type = mainType(ports);
  return new Set(ports.filter((p) => inMain(p) && p.type === type).map((p) => p.port));
}

/** secondNames: ports of the faster type that count from 1 come after this many uplinks. */
function splitSides(ports, downCount, secondNames = 0) {
  const type = mainType(ports);
  const taken = takenNumbers(ports);
  const down = new Map();
  const up = new Map();
  for (const port of ports) {
    // Mixed speeds count on (Gi1/0/1-40, Te1/0/41-48), separate uplinks start
    // again at 1 (Gi1/0/1-48 and Te1/0/1-2).
    const isMain = inMain(port) && (port.type === type || !taken.has(port.port));
    let side = up;
    let n = port.port;
    if (isMain && port.port <= downCount) side = down;
    else if (isMain) n = port.port - downCount;
    else if (inMain(port)) n = port.port + secondNames;
    if (!side.has(n)) side.set(n, []);
    side.get(n).push(port);
  }
  return { down: toSlots(down), up: toSlots(up) };
}

const isLive = (p) => ['connected', 'err-disabled', 'other'].includes(p.state);
/** The more a port says about itself, the more likely it is the one in use. */
const weight = (p) => (isLive(p) ? 1000 : 0) + (p.inStatus ? 100 : 0) + p.configLines.length;

/**
 * Uplink modules appear in the configuration once per possible speed: Gi1/1/1
 * and Te1/1/1 are the same cage. Such ports share a slot, unless more than one
 * of them is in use.
 */
function toSlots(map) {
  const slots = [];
  let extra = Math.max(0, ...map.keys());
  for (const [n, ports] of [...map].sort((a, b) => a[0] - b[0])) {
    const sorted = [...ports].sort((a, b) => weight(b) - weight(a));
    const live = sorted.filter(isLive);
    slots.push({ n, port: sorted[0], others: sorted.slice(1).filter((p) => !live.includes(p)) });
    for (const port of live.slice(1)) slots.push({ n: ++extra, port, others: [] });
  }
  return slots.sort((a, b) => a.n - b.n);
}
