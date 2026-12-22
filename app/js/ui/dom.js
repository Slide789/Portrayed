// Small helpers for building the page. All text is set as text nodes: pasted
// text can never become markup.
const SVG_NS = 'http://www.w3.org/2000/svg';

export const $ = (id) => document.getElementById(id);

/** Creates an HTML element: el('button', { type: 'button', onclick }, 'Text'). */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

/** Turns a tree from core/draw.js into SVG elements. */
export function svgElement(tree) {
  if (typeof tree === 'string') return document.createTextNode(tree);
  const node = document.createElementNS(SVG_NS, tree.tag);
  for (const [key, value] of Object.entries(tree.attrs)) if (key !== 'xmlns') node.setAttribute(key, value);
  node.append(...tree.children.map(svgElement));
  return node;
}
