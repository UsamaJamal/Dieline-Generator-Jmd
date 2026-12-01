#!/usr/bin/env node
/**
 * knife-to-svg.mjs
 * Converts a Pacdora "knife" dieline payload (GET /api/v2/project/knife) into a
 * print-style dieline SVG: cut contour, fold/crease lines, and bleed outline.
 *
 * Usage:  node knife-to-svg.mjs knife.json > dieline.svg
 *
 * The input may be either the full API response ({code,data,...}) or just the
 * `data` object. Only layer.traditional is handled here (the default paper layer).
 */
import { readFileSync } from 'node:fs';

function dlistToPath(dlist) {
  let d = '';
  for (const c of dlist) {
    if (c.mtd === 'M') d += `M${c.x} ${c.y} `;
    else if (c.mtd === 'L') d += `L${c.x} ${c.y} `;
    else if (c.mtd === 'A') d += `A${c.rx} ${c.ry} ${c.ang} ${c.arc} ${c.dir} ${c.x} ${c.y} `;
    else if (c.mtd === 'Z') d += 'Z ';
  }
  return d.trim();
}

function knifeToSvg(root) {
  const data = root.data ?? root;
  const layer = data.layer?.traditional;
  if (!layer) throw new Error('No layer.traditional in payload');

  const W = (layer.totalX ?? 0);
  const H = (layer.totalY ?? 0);

  // Outer die-cut contour (merged). Fallback: union of face outlines.
  const cutD = layer.cuts ? dlistToPath(layer.cuts)
             : (layer.faces || []).map(f => dlistToPath(f.dlist)).join(' ');

  // Fold / crease lines come pre-split as simple segments.
  const folds = (layer.folds || [])
    .map(f => `    <line class="fold" x1="${f.x1}" y1="${f.y1}" x2="${f.x2}" y2="${f.y2}"><title>${f.name}</title></line>`)
    .join('\n');

  // Bleed outline (optional).
  const bleedD = layer.bleeds ? dlistToPath(layer.bleeds) : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="-5 -5 ${W + 10} ${H + 10}">
  <style>
    .bleed{fill:none;stroke:#ff00aa;stroke-width:.5;stroke-dasharray:4 2}
    .cut{fill:#fff;stroke:#e4002b;stroke-width:1}      /* solid red = knife / cut */
    .fold{fill:none;stroke:#1565c0;stroke-width:.8;stroke-dasharray:5 3} /* dashed blue = crease / fold */
  </style>
  ${bleedD ? `<g id="bleed"><path class="bleed" d="${bleedD}"/></g>` : ''}
  <g id="cut"><path class="cut" d="${cutD}"/></g>
  <g id="fold">
${folds}
  </g>
</svg>`;
}

const file = process.argv[2];
if (!file) { console.error('usage: node knife-to-svg.mjs <knife.json>'); process.exit(1); }
const root = JSON.parse(readFileSync(file, 'utf8'));
process.stdout.write(knifeToSvg(root) + '\n');
