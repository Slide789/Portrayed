// The examples on the start page, each with a small drawing of its switches.
import { analyzeAll } from '../core/model.js';
import { layoutFronts } from '../core/layout.js';
import { vlanColors } from '../core/colors.js';
import { mergeVlans } from '../core/vlans.js';
import { drawFront } from '../core/draw.js';
import { svgElement } from './dom.js';

async function drawExample(button) {
  const name = button.dataset.example;
  const response = await fetch(`./examples/${name}.txt`);
  if (!response.ok) return;
  const switches = analyzeAll(await response.text());
  const colors = vlanColors(mergeVlans(switches));
  const fronts = switches.flatMap((sw) => layoutFronts(sw));
  button.querySelector('.example-picture').replaceChildren(...fronts.map((front, i) => {
    const svg = svgElement(drawFront(front, { colors, still: true, id: `example-${name}-${i}` }));
    svg.setAttribute('aria-hidden', 'true');
    return svg;
  }));
}

/** The buttons work without their pictures, so a failure needs no message. */
export function drawExamples() {
  for (const button of document.querySelectorAll('[data-example]')) drawExample(button).catch(() => {});
}
