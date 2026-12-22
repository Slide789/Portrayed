// Finds models by what people type: "2960G", "ws-c2960g-8tc-l", "9300 48".
import { MODELS, findModel } from './models.js';

const plain = (text) => text.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Every place where a word may start: not in the middle of a number, so that "8TC" does not find "48TC". */
const startsIn = (name) => [...name.matchAll(/[A-Z]|(?<!\d)\d/g)].map((match) => plain(name.slice(match.index)));

const index = MODELS.map((model) => ({ model, places: startsIn(model.id), family: startsIn(model.family.toUpperCase()) }));

/** Words like "WS-C2960G-24TC-L" or "Cisco" carry no information here. */
function words(query) {
  return String(query ?? '').trim().split(/\s+/)
    .map((word) => plain(word.replace(/^WS-?(?=C\d)/i, '')))
    .filter((word) => word && !['CISCO', 'WS'].includes(word));
}

/**
 * Models that contain every word of the query. Names that start with the first
 * word come first. A full part number with a licence suffix finds its model.
 */
export function searchModels(query) {
  const wanted = words(query);
  if (!wanted.length) return MODELS;
  const hits = index.filter((entry) => wanted.every((word) => [...entry.places, ...entry.family].some((text) => text.startsWith(word))));
  if (!hits.length) {
    const name = String(query).trim();
    const exact = findModel(name) ?? findModel(`C${name.replace(/^WS-?/i, '')}`);
    return exact ? [exact] : [];
  }
  // The first two places are the name with and without the leading C.
  const starts = (entry) => entry.places.slice(0, 2).some((text) => text.startsWith(wanted[0]));
  return [...hits.filter(starts), ...hits.filter((entry) => !starts(entry))].map((entry) => entry.model);
}
