import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { formatSheetStatSize } from '../../components/editor/sheetStatSize';
import { clampThickness, greyboardsFor, materialGroupsFor, registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement } from './catalogueMeasurements';
import { bounds } from './geometry';
import { extractPart, generateDieline } from './index';
import { svgPathToPolylines } from './svgPath';

// New10-B, 2026-12-29 lessons pass (user: apply every fix from today to
// the new 10 boxes). Local sweeps only: Pacdora readings exist at the
// default size and default/min/max board (new10B20261228.test.ts);
// boards and sizes between/away from those points are interpolation /
// construction formulas, NOT Pacdora measurements. Live material list,
// greyed grades, flap Details presence, placement, dimension lines,
// Info sizes and 3D staging remain not checked (see the new10-b doc).
const BOXES = [
    {
        id: 36201104, slug: 'drawer-gift-box-36201104', range: { min: 0.5, max: 5 },
        seed: { style: 'rigid-drawer', length: 240, width: 166, depth: 80, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 20, lidClearance: 1.5 } } as BoxParams,
        grey: [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5],
    },
    {
        id: 36018003, slug: 'jewelry-luxury-gift-box-36018003', range: { min: 0.5, max: 3 },
        seed: { style: 'rigid-vslot-frame', length: 100, width: 100, depth: 30, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 15 } } as BoxParams,
        grey: [0.5, 1, 1.5, 2, 2.5, 3],
    },
    {
        id: 36101101, slug: 'flip-top-square-magnetic-box', range: { min: 0.5, max: 4 },
        seed: { style: 'rigid-flip-magnetic', length: 200, width: 200, depth: 100, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 30.3, lidDepth: 102.5, lidClearance: 1.5, magnet: true } } as BoxParams,
        grey: [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4],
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
                // No sheet jumps between neighbouring boards. The
                // largest local step is the 36201104 sleeve height:
                // end flap 21+floor(t/2) steps 1 at whole boards on
                // top of its ~0.87-per-0.1 slope (1.8 at t=2); the
                // step positions between measured boards are
                // interpolation, not Pacdora readings.
                const before = prev.get(part);
                if (before) {
                    expect(Math.abs(width - before[0]), `${box.id} t=${t} ${part} width step`).toBeLessThanOrEqual(2.01);
                    expect(Math.abs(height - before[1]), `${box.id} t=${t} ${part} height step`).toBeLessThanOrEqual(2.01);
                }
                prev.set(part, [width, height]);
                if (part.endsWith('-board')) {
                    expect(extracted.bleedPath, `${box.id} t=${t} ${part}`).toBe('');
                } else {
                    const bleed = bounds(svgPathToPolylines(extracted.bleedPath, { precise: true }).map((p) => p.pts));
                    expect(Math.abs(bleed.width - (width + 6)), `${box.id} t=${t} ${part} bleed width`).toBeLessThan(0.6);
                    expect(Math.abs(bleed.height - (height + 6)), `${box.id} t=${t} ${part} bleed height`).toBeLessThan(0.6);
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

it('36201104 dimension drivers: length moves widths only, depth leaves the liner', () => {
    const params = fresh(BOXES[0]);
    const longer = { ...params, length: params.length + 60 };
    for (const part of ['drawer', 'liner', 'sleeve', 'drawer-board', 'sleeve-board']) {
        expect(partSize(longer, part)[1], `${part} height on L+60`).toBe(partSize(params, part)[1]);
    }
    expect(partSize(longer, 'drawer')[0]).toBeCloseTo(partSize(params, 'drawer')[0] + 60, 1);
    expect(partSize(longer, 'sleeve')[0]).toBeCloseTo(partSize(params, 'sleeve')[0] + 60, 1);
    const deeper = { ...params, depth: params.depth + 40 };
    expect(partSize(deeper, 'liner')).toEqual(partSize(params, 'liner'));
    expect(partSize(deeper, 'sleeve')[1]).toBeGreaterThan(partSize(params, 'sleeve')[1]);
    const wider = { ...params, width: params.width + 50 };
    for (const part of ['drawer', 'liner', 'sleeve', 'drawer-board', 'sleeve-board']) {
        expect(partSize(wider, part)[0], `${part} width on W+50`).toBe(partSize(params, part)[0]);
    }
});

it('36018003 dimension drivers: one side moves only its own sheet axes', () => {
    const params = fresh(BOXES[1]);
    const longer = { ...params, length: params.length + 70 };
    for (const part of ['base', 'lid', 'base-board', 'lid-board', 'sleeve-a', 'sleeve-b']) {
        expect(partSize(longer, part)[1], `${part} height on L+70`).toBe(partSize(params, part)[1]);
        expect(partSize(longer, part)[0], `${part} width on L+70`).toBeCloseTo(partSize(params, part)[0] + 70, 1);
    }
    const deeper = { ...params, depth: params.depth + 30 };
    // Bottom walls are the depth, top walls 1.5 x depth (Pacdora
    // depth probes 2026-12-29), frame height depth + 10 - board.
    expect(partSize(deeper, 'base-board')[0]).toBeCloseTo(partSize(params, 'base-board')[0] + 60, 1);
    expect(partSize(deeper, 'lid-board')[0]).toBeCloseTo(partSize(params, 'lid-board')[0] + 90, 1);
    expect(partSize(deeper, 'sleeve-a-board')[1]).toBeCloseTo(partSize(params, 'sleeve-a-board')[1] + 30, 1);
});

it('36101101 flap follows depth and board, seeded lidDepth cannot freeze it', () => {
    const params = fresh(BOXES[2]);
    expect((params.rigid as { lidDepth?: number } | undefined)?.lidDepth).toBeUndefined();
    // Cover board length at the measured boards, with the seeded
    // lidDepth still present on a saved design.
    const saved = { ...params, rigid: { ...params.rigid!, lidDepth: 102.5 } };
    for (const [t, length] of [[0.5, 608.5], [2, 619], [4, 633]] as const) {
        const result = atBoard(saved, t);
        expect(extractPart(result, 'lid-board').overallSize.height, `t=${t}`).toBeCloseTo(length, 1);
    }
    // Depth alone: flap and spine each grow with it, liner unchanged.
    const deeper = { ...saved, depth: params.depth + 40 };
    expect(partSize(deeper, 'lid-board')[1]).toBeCloseTo(partSize(saved, 'lid-board')[1] + 80, 1);
    expect(partSize(deeper, 'liner')).toEqual(partSize(saved, 'liner'));
    const longer = { ...saved, length: params.length + 60 };
    expect(partSize(longer, 'lid-board')).toEqual([partSize(saved, 'lid-board')[0] + 60, partSize(saved, 'lid-board')[1]]);
});

it('new10-B wrap finishes show even when the admin library omits them', () => {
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
