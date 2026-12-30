import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { svgPathToPolylines } from './svgPath';

/**
 * White board cover, every dieline (user 2026-12-28): "sab dielines ma
 * blue line taq white paper pura aye" — the white board must cover right
 * up to the blue cut line on every box, material and thickness.
 * Panel polygons alone leave grey gaps (arc chords, flap roots), so the
 * editor fills the bleed outline white under the panels. That fill used
 * to be gated on result.bleed plus a five-style whitelist, so most
 * dielines showed grey inside the blue line. It is now unconditional:
 * any dieline with a bleed outline gets the white cover, flap edits
 * included. This pins the canvas logic and that every checklist box
 * actually produces a bleed outline covering its panels at paper and
 * corrugated/rigid thicknesses.
 */
const BOXES: [string, BoxParams, number[]][] = [
    ['110080', { style: 'tuck-round-lock', length: 230, width: 10, depth: 310, thickness: 0.5, unit: 'mm', construction: 'folding' }, [0.2, 0.5, 0.8, 1.5, 3]],
    ['157080', { style: 'flip-top-renovate', length: 150, width: 60, depth: 60, thickness: 0.5, unit: 'mm', construction: 'folding' }, [0.2, 0.5, 0.8, 1.5, 3]],
    ['110090', { style: 'tuck-lid-110090', length: 164, width: 164, depth: 270, thickness: 0.5, unit: 'mm', construction: 'folding' }, [0.2, 0.5, 0.8, 1.5, 3]],
    ['163020', { style: 'flower-lid-base', length: 100.6, width: 100.6, depth: 100.6, thickness: 0.5, unit: 'mm', construction: 'folding' }, [0.1, 0.3, 0.5]],
    ['156200', { style: 'flip-top-handle', length: 305, width: 205.5, depth: 100.5, thickness: 1.5, unit: 'mm', construction: 'corrugated' }, [0.27, 0.5, 0.8, 1.5, 3, 4.1, 5]],
    ['112100', { style: 'barbie-favor-112100', length: 150, width: 93, depth: 350, thickness: 0.5, unit: 'mm', construction: 'folding' }, [0.2, 0.5, 0.8, 1, 1.2]],
    ['161013', { style: 'double-ears-lid-base', length: 202.6, width: 201.6, depth: 40.6, thickness: 0.5, unit: 'mm', construction: 'folding' }, [0.2, 0.5, 0.8]],
    ['156004', { style: 'tuck-snap-lock', length: 162.5, width: 102, depth: 82, thickness: 0.5, unit: 'mm', construction: 'folding' }, [0.2, 0.5, 0.8, 1.5, 3, 4]],
    ['106010', { style: 'back-open-auto-lock', length: 120.6, width: 60.6, depth: 161.6, thickness: 0.5, unit: 'mm', construction: 'folding' }, [0.2, 0.5, 0.8, 1.5, 3]],
    ['150040', { style: 'fefco-0421', length: 310, width: 203.5, depth: 62, thickness: 1.5, unit: 'mm', construction: 'corrugated' }, [0.2, 0.5, 0.8, 1.5, 3, 5]],
    ['311030', { style: 'divider-folds', length: 202, width: 154, depth: 52, thickness: 3, unit: 'mm', construction: 'folding' }, [0.2, 0.5, 0.8, 1.5, 2.9, 3, 5]],
    ['188260', { style: 'square-lid-base', length: 120, width: 120, depth: 161, thickness: 0.5, unit: 'mm', construction: 'folding' }, [0.2, 0.5, 0.6, 0.8, 1]],
    ['150120', { style: 'sleeve-tuck-front', length: 300, width: 200, depth: 60, thickness: 0.5, unit: 'mm', construction: 'folding' }, [0.2, 0.5, 0.8, 1.5, 3, 5]],
    ['156410', { style: 'buckle-lock-mailer', length: 150, width: 132, depth: 82, thickness: 1.5, unit: 'mm', construction: 'corrugated' }, [0.26, 0.46, 0.8, 1.5, 3]],
    ['36018006', { style: 'rigid-vslot-frame', length: 55, width: 55, depth: 27, thickness: 1, unit: 'mm', construction: 'rigid' }, [0.5, 0.8, 1]],
    ['36208001', { style: 'rigid-half-center-open', length: 130, width: 100, depth: 45, thickness: 2, unit: 'mm', construction: 'rigid' }, [0.5, 2, 4]],
    ['360210', { style: 'long-sleeve-drawer', length: 304, width: 84, depth: 84, thickness: 2, unit: 'mm', construction: 'rigid' }, [0.5, 2, 4]],
    ['181600', { style: 'tree-holiday', length: 180, width: 200, depth: 60, thickness: 0.5, unit: 'mm', construction: 'folding' }, [0.2, 0.5, 0.8]],
];

describe('white board covers to the blue cut line on every dieline', () => {
    it('canvas fills the bleed outline white with no style whitelist', () => {
        const canvas = readFileSync('resources/js/components/editor/DielineCanvas.tsx', 'utf8');
        expect(canvas).toContain('const bleedArea = result.bleedPath ?');
        expect(canvas).toContain('fill: baseFill');
        // The old gate (result.bleed + five-style exception) is gone.
        expect(canvas).not.toContain('ownBleed');
    });

    for (const [id, seed, thicknesses] of BOXES) {
        it(`${id}: bleed outline covers the panels at every thickness`, { timeout: 120_000 }, () => {
            for (const t of thicknesses) {
                for (const flapSizes of [undefined, { standard: true }, { standard: true, bleed: 5 }]) {
                    const sheet = generateDieline({ ...seed, thickness: t, ...(flapSizes ? { flapSizes } : {}) });
                    const label = `${id} t${t} flapSizes=${JSON.stringify(flapSizes)}`;
                    expect(sheet.bleedPath, label).not.toBe('');
                    expect(sheet.bleedPath, label).not.toMatch(/NaN|Infinity/);
                    const pts = svgPathToPolylines(sheet.bleedPath, { precise: true }).flatMap((p) => p.pts);
                    // Bleed wraps the printable panels; glue flaps and
                    // chipboard sheets are rectangular panels that are
                    // themselves filled white to their blue outline.
                    const panelPts = sheet.panels
                        .filter((p) => p.id !== 'glue' && !p.id.endsWith('-glue') && !p.part?.endsWith('-board'))
                        .flatMap((p) => p.polygon);
                    // White cover reaches at least the blue cut outline:
                    // bleed bounds enclose the panel (cut) bounds.
                    expect(Math.min(...pts.map((q) => q.x)), label)
                        .toBeLessThanOrEqual(Math.min(...panelPts.map((q) => q.x)) + 0.01);
                    expect(Math.min(...pts.map((q) => q.y)), label)
                        .toBeLessThanOrEqual(Math.min(...panelPts.map((q) => q.y)) + 0.01);
                    expect(Math.max(...pts.map((q) => q.x)), label)
                        .toBeGreaterThanOrEqual(Math.max(...panelPts.map((q) => q.x)) - 0.01);
                    expect(Math.max(...pts.map((q) => q.y)), label)
                        .toBeGreaterThanOrEqual(Math.max(...panelPts.map((q) => q.y)) - 0.01);
                }
            }
        });
    }
});
