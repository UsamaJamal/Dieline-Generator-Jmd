import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { formatSheetStatSize } from '../../components/editor/sheetStatSize';
import { clampThickness, greyboardsFor, materialGroupsFor, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement } from './catalogueMeasurements';
import { bounds } from './geometry';
import { extractPart, generateDieline } from './index';
import { svgPathToPolylines } from './svgPath';

// New10-A, 2026-12-29 lessons pass (user: apply every fix from today to
// the new 10 boxes). Local sweeps only: Pacdora readings exist at the
// default size and default/min/max board (new10A20261229.test.ts);
// boards and sizes between/away from those points are interpolation /
// construction formulas, NOT Pacdora measurements. Live material list,
// greyed grades, flap Details presence, placement, dimension lines,
// Info sizes and 3D staging remain not checked (see the new10-a doc).
const BOXES = [
    {
        id: 36012001, slug: 'square-magnetic-gift-box-36012001', range: { min: 0.5, max: 4 },
        seed: { style: 'rigid-flip-magnetic', length: 180, width: 180, depth: 180, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 30, lidClearance: 1.5, magnet: true } } as BoxParams,
        grey: [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4],
    },
    {
        id: 36010101, slug: 'square-magnetic-gift-box-36010101', range: { min: 0.5, max: 3 },
        seed: { style: 'rigid-book', length: 110, width: 110, depth: 50, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 15 } } as BoxParams,
        grey: [0.5, 1, 1.5, 2, 2.5, 3],
    },
    {
        id: 36010102, slug: 'open-square-magnetic-gift-box-36010102', range: { min: 0.5, max: 5 },
        seed: { style: 'rigid-book', length: 215, width: 215, depth: 90, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 20 } } as BoxParams,
        grey: [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5],
    },
];
const fresh = (box: (typeof BOXES)[number]) => catalogueMeasurement(box.seed, box.slug)!.params;
const atBoard = (params: BoxParams, t: number) =>
    generateDieline({ ...params, thickness: t, rigid: { ...params.rigid!, boardThickness: t } });
const partSize = (params: BoxParams, part: string) => {
    const s = extractPart(generateDieline(params), part).overallSize;
    return [Math.round(s.width * 100) / 100, Math.round(s.height * 100) / 100];
};

for (const box of BOXES) {
    it(`${box.id} overall label keeps fractions, custom board starts inside its range`, () => {
        const params = fresh(box);
        const sheet = generateDieline(params);
        // Fractional overall must not round to whole mm (150040 lesson).
        expect(formatSheetStatSize(box.slug, sheet.overallSize)).toContain('.');
        for (const part of sheet.parts ?? []) {
            const s = extractPart(sheet, part).overallSize;
            if (s.width % 1 !== 0 || s.height % 1 !== 0) {
                expect(formatSheetStatSize(box.slug, s), part).toContain('.');
            }
        }
        expect(thicknessRange(params, 'wrap-paper')).toEqual({ ...box.range, fixed: false });
        expect(greyboardsFor(params).map((g) => g.thicknessMm)).toEqual(box.grey);
        // A saved thickness outside the range is brought inside it.
        expect(clampThickness(box.range.max + 2, thicknessRange(params, 'wrap-paper'))).toBe(box.range.max);
        expect(clampThickness(0.1, thicknessRange(params, 'wrap-paper'))).toBe(box.range.min);
        // Saved design without flapSizes.standard draws the same sheet
        // (150040/156200 leak pattern).
        const saved = { ...params, flapSizes: undefined };
        expect(generateDieline(saved).overallSize).toEqual(sheet.overallSize);
        expect(generateDieline(saved).cutPath).toBe(sheet.cutPath);
    });

    it(`${box.id} thickness kam/zyada every 0.1: every sheet finite, bleed +6 on wraps only`, { timeout: 180_000 }, () => {
        const params = fresh(box);
        let prev = new Map<string, [number, number]>();
        for (let t = box.range.min; t <= box.range.max + 1e-9; t = Math.round((t + 0.1) * 10) / 10) {
            const result = atBoard(params, t);
            for (const part of result.parts ?? []) {
                const extracted = extractPart(result, part);
                const { width, height } = extracted.overallSize;
                expect(Number.isFinite(width + height) && width > 0 && height > 0, `${box.id} t=${t} ${part}`).toBe(true);
                const before = prev.get(part);
                if (before) {
                    // Pacdora steps the half flap by whole millimetres in
                    // the board (probes 2026-12-29), so a 0.1 board step
                    // can move a sheet 2.6, not only the linear 0.6.
                    expect(Math.abs(width - before[0]), `${box.id} t=${t} ${part} width step`).toBeLessThanOrEqual(2.61);
                    expect(Math.abs(height - before[1]), `${box.id} t=${t} ${part} height step`).toBeLessThanOrEqual(2.61);
                }
                prev.set(part, [width, height]);
                if (part.endsWith('-board')) {
                    expect(extracted.bleedPath, `${box.id} t=${t} ${part}`).toBe('');
                } else {
                    const bleed = bounds(svgPathToPolylines(extracted.bleedPath, { precise: true }).map((p) => p.pts));
                    expect(Math.abs(bleed.width - (width + 6)), `${box.id} t=${t} ${part} bleed width`).toBeLessThan(0.6);
                    // The book tray band's bleed follows the main band
                    // only, not the 20 mm under-tab protrusion (DXF
                    // segment-coverage pass, new10-a doc): height - 14.
                    const bleedHeight = box.id !== 36012001 && part === 'base' ? height - 14 : height + 6;
                    expect(Math.abs(bleed.height - bleedHeight), `${box.id} t=${t} ${part} bleed height`).toBeLessThan(0.6);
                }
            }
            for (const panel of result.panels) for (const q of panel.polygon) {
                expect(Number.isFinite(q.x + q.y), `${box.id} t=${t} ${panel.id}`).toBe(true);
            }
        }
    });

    it(`${box.id} random/non-proportional sizes: finite, same sheets, drivers by construction`, { timeout: 180_000 }, () => {
        const params = fresh(box);
        const base = generateDieline(params);
        const sizes: [number, number, number][] = [
            [Math.round(params.length * 0.5), params.width, params.depth],
            [Math.round(params.length * 1.7), params.width, params.depth],
            [params.length + 31, params.width, params.depth],
            [params.length, Math.round(params.width * 0.5), params.depth],
            [params.length, Math.round(params.width * 1.7), params.depth],
            [params.length, params.width + 47, params.depth],
            [params.length, params.width, Math.max(36, Math.round(params.depth * 0.5))],
            [params.length, params.width, Math.round(params.depth * 1.8)],
            [params.length, params.width, params.depth + 23],
            [69.5, 47, 36], [317, 93, 141], [123, 289, 57],
            [451, 377, 203], [88, 61, 119], [263, 149, 37], [199, 211, 83],
        ];
        for (const [length, width, depth] of sizes) {
            const result = generateDieline({ ...params, length, width, depth });
            expect(result.parts, `${box.id} ${length}x${width}x${depth}`).toEqual(base.parts);
            expect(result.panels.length, `${box.id} ${length}x${width}x${depth}`).toBe(base.panels.length);
            for (const panel of result.panels) for (const q of panel.polygon) {
                expect(Number.isFinite(q.x + q.y), `${box.id} ${length}x${width}x${depth} ${panel.id}`).toBe(true);
            }
            for (const part of result.parts ?? []) {
                const s = extractPart(result, part).overallSize;
                expect(s.width > 0 && s.height > 0, `${box.id} ${length}x${width}x${depth} ${part}`).toBe(true);
            }
        }
    });
}

it('36012001 dimension drivers: length moves widths, width/depth move their own axes', () => {
    const params = fresh(BOXES[0]);
    // The tray wrap's lining steps from 20 to 30 mm between 198 and 206 (knife data 2026-12-30): stay below it.
    const longer = { ...params, length: params.length + 18 };
    for (const part of ['base-board', 'base', 'lid-board', 'lid', 'lid-liner']) {
        expect(partSize(longer, part)[0], `${part} width on L+18`).toBeCloseTo(partSize(params, part)[0] + 18, 1);
        expect(partSize(longer, part)[1], `${part} height on L+18`).toBe(partSize(params, part)[1]);
    }
    const wider = { ...params, width: params.width + 50 };
    expect(partSize(wider, 'base-board')).toEqual([partSize(params, 'base-board')[0], partSize(params, 'base-board')[1] + 50]);
    // Cover length carries spine + bottom + two half flaps: 2x width.
    expect(partSize(wider, 'lid-board')[1]).toBeCloseTo(partSize(params, 'lid-board')[1] + 100, 1);
    const deeper = { ...params, depth: params.depth + 40 };
    expect(partSize(deeper, 'base-board')).toEqual([partSize(params, 'base-board')[0] + 80, partSize(params, 'base-board')[1] + 80]);
    expect(partSize(deeper, 'lid-liner')[0]).toBe(partSize(params, 'lid-liner')[0]);
});

it('36010101/36010102 dimension drivers: one side moves only its own sheet axes', () => {
    for (const box of [BOXES[1], BOXES[2]]) {
        const params = fresh(box);
        // 36010101's cover turn-in steps from 20 to 25 at a length of 150 (knife data 2026-12-30): stay below it.
        const more = box.id === 36010101 ? 30 : 60;
        const longer = { ...params, length: params.length + more };
        for (const part of params && ['base-board', 'base', 'liner', 'back-strip', 'lid-board', 'lid', 'lid-liner']) {
            expect(partSize(longer, part)[0], `${box.id} ${part} width on L+${more}`).toBeCloseTo(partSize(params, part)[0] + more, 1);
            expect(partSize(longer, part)[1], `${box.id} ${part} height on L+${more}`).toBe(partSize(params, part)[1]);
        }
        const wider = { ...params, width: params.width + 50 };
        // Tray band wraps the width twice; cover length carries two faces.
        expect(partSize(wider, 'base')[0], `${box.id} base width on W+50`).toBeCloseTo(partSize(params, 'base')[0] + 100, 1);
        expect(partSize(wider, 'lid-board')[1], `${box.id} lid-board height on W+50`).toBeCloseTo(partSize(params, 'lid-board')[1] + 100, 1);
        expect(partSize(wider, 'back-strip'), `${box.id} back-strip on W+50`).toEqual(partSize(params, 'back-strip'));
        const deeper = { ...params, depth: params.depth + 40 };
        expect(partSize(deeper, 'base-board'), `${box.id} base-board on D+40`)
            .toEqual([partSize(params, 'base-board')[0] + 80, partSize(params, 'base-board')[1] + 80]);
        expect(partSize(deeper, 'lid-board')[1], `${box.id} lid-board height on D+40`)
            .toBeCloseTo(partSize(params, 'lid-board')[1] + 40, 1);
    }
    // 36010101's liner is the floor only; 36010102's adds the depth, and a return of half of it (knife data 2026-12-30).
    const a = fresh(BOXES[1]); const b = fresh(BOXES[2]);
    expect(partSize({ ...a, depth: a.depth + 40 }, 'liner')).toEqual(partSize(a, 'liner'));
    expect(partSize({ ...b, depth: b.depth + 40 }, 'lid-liner')[1]).toBeCloseTo(partSize(b, 'lid-liner')[1] + 60, 1);
});

it('new10-A wrap finishes show even when the admin library omits them', () => {
    // A library with no rigid finishes at all (156410/311030 pattern).
    registerMaterials([{
        slug: 'white-250g', label: 'White 250g', group: 'White Paperboard',
        outside: '#ffffff', inside: '#ffffff', roughness: 0.8, bumpScale: 0, constructions: ['folding'],
    } as RegisteredMaterial]);
    try {
        for (const box of BOXES) {
            const values = materialGroupsFor(fresh(box)).flatMap((g) => g.items.map((i) => i.value));
            expect(values, `${box.id}`).toContain('wrap-paper');
            expect(values, `${box.id}`).toContain('linen');
            expect(values, `${box.id}`).toContain('leatherette');
            // No folding-only category leaks into the rigid picker.
            expect(values, `${box.id}`).not.toContain('white-250g');
        }
    } finally {
        registerMaterials([]);
    }
});
