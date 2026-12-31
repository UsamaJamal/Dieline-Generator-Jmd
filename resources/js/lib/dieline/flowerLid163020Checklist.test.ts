import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
registerMaterials(snapshot.materials.map((m) => ({ ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0 })) as RegisteredMaterial[]);
import { buildAssembly } from '../three/assembly';
import { foldShape, foldedBounds } from '../three/foldShape';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline, newBoxParams, panelLetters } from './index';
import { sheetBoxes } from './result';
import { svgPathToPolylines } from './svgPath';

/**
 * 163020 checklist sweep (2026-12-28, local only — no live Pacdora in this
 * run): every category/grade, custom thickness at range min/middle/max,
 * greyed white-400g + all corrugated, bleed, sheet placement/labels, no
 * orange turn-in panels, panel letters, inside + overall dims, an L/W/H
 * range sweep (odd values included) and 3D open/mid/close with the petals
 * concealed inside the base. Edge-to-edge DXF parity per grade lives in
 * flowerLid163020Thickness/Pacdora; this file locks the presentation and
 * parametric behaviour those fixtures cannot see.
 */
const seed: BoxParams = { style: 'flower-lid-base', length: 100.6, width: 100.6, depth: 100.6, thickness: 0.5, unit: 'mm', construction: 'folding' };
const fresh = newBoxParams(catalogueMeasurement(seed, 'boxes-with-lid-flower-types')!.params);
const at = (params: BoxParams) => generateDieline(params);
const bleedBounds = (path: string) => {
    const pts = svgPathToPolylines(path, { precise: true }).flatMap((p) => p.pts);
    return {
        width: Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x)),
        height: Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y)),
    };
};

describe('163020 checklist 2026-12-28 (local)', () => {
    it('every category custom thickness at min/middle/max of 0.1-0.5, greyed stays greyed', { timeout: 300_000 }, () => {
        const items = pickerMaterialGroups(fresh).flatMap((g) => g.items);
        expect(items.find((i) => i.value === 'white-400g')?.disabled).toBe(true);
        const corrugated = items.filter((i) => i.value.startsWith('corrugated-'));
        expect(corrugated.length).toBeGreaterThan(0);
        expect(corrugated.every((i) => i.disabled)).toBe(true);
        // A saved design without the fresh-preset flag keeps the same range.
        const saved = { ...fresh, measuredPaperPreset: undefined, measuredEditorStock: undefined };
        for (const stock of ['white-custom', 'kraft-custom', 'art-custom', 'white-210g', 'kraft-120g', 'art-200g']) {
            expect(thicknessRange(fresh, stock), stock).toEqual({ min: .1, max: .5, fixed: false });
            expect(thicknessRange(saved, stock), `saved ${stock}`).toEqual({ min: .1, max: .5, fixed: false });
        }
        for (const stock of ['white-custom', 'kraft-custom', 'art-custom']) {
            const cuts = new Set<string>();
            for (const t of [0.1, 0.3, 0.5]) {
                const result = at(drawingForMaterial({ ...fresh, thickness: t }, stock));
                // Measured shrink: 2 mm per mm of board on both axes at factory size.
                expect(result.overallSize.width, `${stock} t=${t}`).toBeCloseTo(819.8 - 2 * t, 5);
                expect(result.overallSize.height, `${stock} t=${t}`).toBeCloseTo(498 - 2 * t, 5);
                expect(result.bleed, `${stock} bleed`).toBe(3);
                const bleed = bleedBounds(result.bleedPath);
                expect(bleed.width, `${stock} bleed width`).toBeCloseTo(result.overallSize.width + 6, 0);
                expect(bleed.height, `${stock} bleed height`).toBeCloseTo(result.overallSize.height + 6, 0);
                cuts.add(result.cutPath);
            }
            expect(cuts.size, `${stock} geometry changes with thickness`).toBe(3);
        }
    });

    it('no sheet names, dims inside panels + overall per piece, no orange, letters present', { timeout: 300_000 }, () => {
        for (const params of [fresh, { ...fresh, length: 151, width: 97, depth: 63, thickness: 0.3 }]) {
            const result = at(params);
            const boxes = sheetBoxes(result);
            expect(boxes.map((b) => b.part)).toEqual(['lid', 'base']);
            // Lid left, base right, 20 mm gap between the pieces.
            expect(boxes[1].x - (boxes[0].x + boxes[0].width)).toBeCloseTo(20, 5);
            expect(result.sheetLabels).toBeUndefined(); // no Lid/Base name on the sheet
            // Inside blue arrows: L across and W down, in lid top and base floor.
            const dims = pickBasicDimensions(result, 'outside', params);
            expect(dims.map((d) => d.valueMm)).toEqual([params.length, params.width, params.length, params.width]);
            expect(dims.every((d) => d.placement === 'inside' && d.color === '#008cff')).toBe(true);
            // Large overall lines per piece: lid w/h then base w/h.
            const overall = buildOverallDimensionSpecs(result);
            expect(overall.map((d) => Math.round(d.valueMm * 100) / 100)).toEqual(
                boxes.flatMap((b) => [Math.round(b.width * 100) / 100, Math.round(b.height * 100) / 100]));
            // No turn-in panels, so the editor draws no orange turn-in shading;
            // every panel still gets a letter.
            expect(result.panels.some((p) => p.id.includes('turnin-'))).toBe(false);
            const letters = panelLetters(result.panels);
            expect(letters.size).toBe(result.panels.length);
            expect(new Set(letters.values()).size).toBe(result.panels.length);
        }
    });

    it('L/W/H range sweep (odd values): finite, exact overall formulas, fan meets petal sides', { timeout: 300_000 }, () => {
        const t = 0.3;
        const check = (length: number, width: number, depth: number) => {
            const result = at({ ...fresh, length, width, depth, thickness: t });
            const label = `${length}x${width}x${depth}`;
            expect(Number.isFinite(result.overallSize.width), label).toBe(true);
            expect(result.cutPath, label).not.toContain('NaN');
            expect(result.creasePaths.join(''), label).not.toContain('NaN');
            // Lid (L+2D) + 20 gap + base (floor L+5, then a wall, an outer flap a board shorter and a tip each way).
            // Pacdora's own drawings (knife-163020, 30 December 2026): a wall is 10 mm under the height but never over
            // the floor or under 20 mm, a tip a sixth of the floor from 10 to 15 mm. The old W+4D-5 held near the default only.
            const wall = Math.max(20, Math.min(depth - 10, length + 5)), tip = Math.max(10, Math.min(15, Math.round((length + 5) / 6)));
            const base = length + 5 + 2 * (2 * wall - t + tip);
            // On a high lid the corner lobes stand out past the petals.
            const lid = length + 2 * Math.max(depth, (depth - length / 4) * (Math.cos(Math.PI / 16) ** 2 + Math.sin(Math.PI / 16)));
            expect(Math.abs(result.overallSize.width - (lid + 20 + base)), label).toBeLessThan(0.06);
            expect(result.overallSize.height, label).toBeCloseTo(base, 4);
            const boxes = sheetBoxes(result);
            expect(Math.abs(boxes[0].width - lid), label).toBeLessThan(0.06);
            expect(Math.abs(boxes[0].height - lid), label).toBeLessThan(0.06);
            expect(boxes[1].width, label).toBeCloseTo(base, 4);
            expect(boxes[1].height, label).toBeCloseTo(base, 4);
            // Corner-fan creases end where the straight petal sides end:
            // straight = depth - min(min(L,W)/4, 0.6 x depth).
            const straight = depth - Math.min(Math.min(length, width) / 4, depth * 0.6);
            for (const wedge of result.panels.filter((p) => p.id.startsWith('lid-corner-'))) {
                const crease = wedge.creases![0];
                // Sheet coordinates are rounded to 0.01 mm, so 2 decimals here.
                expect(Math.hypot(crease.b.x - crease.a.x, crease.b.y - crease.a.y), `${label} ${wedge.id}`)
                    .toBeCloseTo(straight, 2);
            }
        };
        // Pacdora keeps the box square, its height from the length to twice it.
        for (const length of [21, 31, 53, 77, 100.6, 131, 167, 203, 251]) for (const high of [1, 1.3, 2]) check(length, length, length * high);
    });

    it('3D open/mid/close at thickness extremes: grounded, petals concealed inside the base', { timeout: 300_000 }, () => {
        for (const board of [0.1, 0.5]) {
            const sheet = at({ ...fresh, thickness: board });
            for (const progress of [0, 0.5, 1]) {
                const pieces = buildAssembly('flower-lid-base', sheet, progress, board);
                expect(pieces.map((p) => p.key).sort()).toEqual(['base', 'lid']);
                for (const piece of pieces) {
                    const box = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
                    expect(piece.position[1] + box.min.y, `${piece.key} t=${board} p=${progress}`).toBeGreaterThan(-0.6);
                    expect([box.min.x, box.max.x, box.min.y, box.max.y].every(Number.isFinite)).toBe(true);
                }
            }
            const shut = buildAssembly('flower-lid-base', sheet, 1, board);
            const lid = shut.find((p) => p.key === 'lid')!;
            const base = shut.find((p) => p.key === 'base')!;
            expect(base.scale).toBeUndefined();
            const world = (piece: typeof lid, id: string) => {
                const panel = piece.result.panels.find((p) => p.id === id)!;
                const shape = foldShape(piece.result.panels, piece.fold);
                return panel.polygon.map((pt) => shape.place(id, pt).point
                    .applyQuaternion(piece.orientation)
                    .add({ x: piece.position[0], y: piece.position[1], z: piece.position[2] } as never));
            };
            // Petal planes at the lid-top edge (50.3), inside the base floor edge (52.8).
            for (const [id, axis] of [['lid-petal-front', 'z'], ['lid-petal-back', 'z'], ['lid-petal-right', 'x'], ['lid-petal-left', 'x']] as const) {
                const pts = world(lid, id);
                expect(Math.max(...pts.map((v) => Math.abs(v[axis]))), `${id} t=${board}`).toBeCloseTo(50.3, 1);
                expect(Math.max(...pts.map((v) => Math.abs(v[axis]))), `${id} concealed t=${board}`).toBeLessThan(52.8);
            }
            const top = world(lid, 'lid-top');
            expect(Math.max(...top.map((v) => v.y)) - Math.min(...top.map((v) => v.y))).toBeLessThan(0.01);
        }
    });
});
