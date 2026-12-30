import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, FlapKey, Pt } from '@/types/design';
import { boxStock } from '../three/boxStock';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import reference from './reference/folding-display-150022.json';
import { catalogueCaliper, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { flapGroups, resolveFlaps } from './flaps';
import { generateDieline, validateParams } from './index';
import { hasOverallSize } from './size';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 150022, Manufacture 300 × 200 × 60 mm in 350 g white. The reference is the user's own .ai. */
const box = (patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'folding-display', construction: 'folding', unit: 'mm', ...reference.params, ...patch,
});

type Line = Pt[];
const lines = (paths: string[]): Line[] => paths.flatMap((d) => svgPathToPolylines(d, { arcSegments: 64 })).map((l) => l.pts);
const closed = (paths: string[]): Line[] =>
    lines(paths.flatMap((d) => d.split(/(?=M)/))).map((l, i) => (paths.flatMap((d) => d.split(/(?=M)/))[i].includes('Z') ? [...l, l[0]] : l));

/** Points every `step` mm along lines. */
const walk = (drawn: Line[], step = 0.5): Pt[] =>
    drawn.flatMap((l) =>
        l.slice(1).flatMap((b, i) => {
            const a = l[i];
            const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
            return Array.from({ length: n + 1 }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }));
        }),
    );
const toSegment = (p: Pt, a: Pt, b: Pt) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
};
/** The furthest any point of `from` is from `to`. */
const furthest = (from: Line[], to: Line[]) => {
    const segments = to.flatMap((l) => l.slice(1).map((b, i) => [l[i], b] as const));
    let worst = { off: 0, at: { x: 0, y: 0 } };
    for (const p of walk(from)) {
        let near = Infinity;
        for (const [a, b] of segments) {
            if (Math.min(a.x, b.x) - p.x > near || p.x - Math.max(a.x, b.x) > near || Math.min(a.y, b.y) - p.y > near || p.y - Math.max(a.y, b.y) > near) continue;
            near = Math.min(near, toSegment(p, a, b));
        }
        if (near > worst.off) worst = { off: near, at: p };
    }
    return worst;
};
const total = (drawn: Line[]) => drawn.reduce((sum, l) => sum + l.slice(1).reduce((s, b, i) => s + Math.hypot(b.x - l[i].x, b.y - l[i].y), 0), 0);

const REFERENCE = {
    cut: closed(reference.cut),
    crease: reference.crease.map(([a, b, c, d]) => [{ x: a, y: b }, { x: c, y: d }]),
    bleed: closed(reference.bleed),
};

/** The catch's sides are cut once here; Pacdora draws, and counts, the part beside its notch twice. */
const twice = (p: BoxParams) => { const f = resolveFlaps(p); return 2 * (f.catchDepth - f.catchNotch); };

/** Pacdora's Info panel at the default size, read 2026-12-24: board, sheet, inner and outer size, cut and crease. */
const BOARDS: [number, number[], number[], number[], number, number][] = [
    [0.2, [600.3, 543], [298.4, 199.6, 59.8], [300.2, 200.2, 60.2], 3331.55, 2561],
    [0.26, [599.74, 543], [298.18, 199.44, 59.7], [300.22, 200.22, 60.22], 3333.84, 2559.44],
    [0.27, [599.73, 543], [298.16, 199.43, 59.7], [300.24, 200.24, 60.24], 3333.97, 2559.38],
    [0.32, [599.68, 543], [296.96, 199.28, 59.6], [300.24, 200.24, 60.24], 3336.29, 2556.88],
    [0.33, [599.67, 543], [296.94, 199.27, 59.6], [300.26, 200.26, 60.26], 3336.4, 2556.62],
    [0.35, [599.65, 543], [296.9, 199.25, 59.6], [300.3, 200.3, 60.3], 3336.3, 2556.5],
    [0.42, [599.58, 543], [296.66, 199.08, 59.5], [300.34, 200.34, 60.34], 3335.39, 2555.88],
    [0.46, [599.54, 543], [296.48, 198.94, 59.4], [300.32, 200.32, 60.32], 3335.62, 2555.44],
    [0.5, [599.5, 543], [295.4, 198.9, 59.4], [300.4, 200.4, 60.4], 3338.95, 2552],
    [0.55, [598.95, 543], [295.2, 198.75, 59.3], [300.4, 200.4, 60.4], 3336.01, 2551.5],
    [0.8, [598.2, 543], [293.4, 198.2, 59], [300.6, 200.6, 60.6], 3341.6, 2546],
    [1, [598, 549], [291, 198, 59], [301, 201, 61], 3508.63, 2947],
    [1.2, [597.3, 550], [289.6, 197.8, 59], [301.4, 201.4, 61.4], 3510.03, 2943.2],
    [1.5, [596.5, 553], [285, 196.5, 58], [301, 201, 61], 3524.86, 2937],
    [2, [595, 554], [284, 196, 58], [302, 202, 62], 3523.6, 2929],
    [2.5, [592.5, 562], [274, 194.5, 57], [302, 202, 62], 3557.54, 2924],
    [3, [591, 562], [272, 193, 56], [302, 202, 62], 3549.52, 2915],
    [4, [588, 568], [263, 191, 55], [303, 203, 63], 3569.59, 2899],
    [5, [585, 574], [254, 189, 54], [304, 204, 64], 3589.87, 2883],
];
/** The same panel at other sizes in 0.5 mm: length, width, height, sheet, cut and crease. */
const SIZES: [number, number, number, number[], number, number][] = [
    [200, 200, 60, [599.5, 443], 3109.95, 2123],
    [200, 120, 60, [439.5, 443], 2472.15, 1707],
    [400, 120, 100, [573.5, 803], 3522.01, 2724],
];
/** The Details panel at the default size. The same on every board: N 80, SW 40, SP 80, SW1 39, K 2, angles 20°, MR and MR1 15, KW 86, FR 7. */
const DETAILS: [number, Partial<Record<FlapKey, number>>][] = [
    [0.2, { gapWidth: 2, dustRelief: 0.2, innerWall: 61.5, sideBody: 60, innerSetback: 0.2, lidFlap: 59.5, tuck: 59.5, dustOffset: 0.2, rootRadius: 0.3, baseRadius: 0.6, catchSlot: 86.4 }],
    [0.27, { dustRelief: 0.25, sideBody: 59.25, innerSetback: 0.3, rootRadius: 0.25, baseRadius: 0.5, catchSlot: 86.54 }],
    [0.32, { dustRelief: 0.3, innerSetback: 0.3, rootRadius: 0.7, baseRadius: 0.75, catchSlot: 86.64 }],
    [0.35, { dustRelief: 0.35, innerSetback: 0.4, rootRadius: 0.65, baseRadius: 0.75 }],
    [0.42, { dustRelief: 0.4, innerSetback: 0.4, rootRadius: 0.6, baseRadius: 0.75, catchSlot: 86.84 }],
    [0.5, { dustRelief: 0.5, innerSetback: 0.5, rootRadius: 0.75, baseRadius: 0.75, catchSlot: 87 }],
    [0.55, { gapWidth: 3, dustRelief: 0.55, innerSetback: 0.6, lidFlap: 59, catchSlot: 87.1 }],
    [1, { gapWidth: 3, dustRelief: 1, slotRadius: 1.5, sideBody: 58.5, innerSetback: 1, lidFlap: 59, catchSlot: 88 }],
    [1.2, { slotRadius: 1.75, lidFlap: 58.5, catchSlot: 88.4 }],
    [1.5, { slotRadius: 2.5, sideBody: 57.75, rootRadius: 1.5, baseRadius: 1.5, lidFlap: 58.5, catchSlot: 89 }],
    [2, { gapWidth: 3, dustRelief: 1.5, slotRadius: 2.5, innerWall: 62, sideBody: 57, innerSetback: 2, lidFlap: 58, dustOffset: 2, rootRadius: 1.5, catchSlot: 90, catchReach: 21, catchDepth: 15, catchNotch: 10 }],
    [2.5, { gapWidth: 3, slotRadius: 4.5, innerWall: 62, sideBody: 56.25, innerSetback: 1.5, lidFlap: 57.5, rootRadius: 1.5, baseRadius: 2.25, catchSlot: 91, catchReach: 20, catchDepth: 14, catchNotch: 9 }],
    [3, { gapWidth: 4, dustRelief: 2, slotRadius: 4.5, sideBody: 55.5, innerSetback: 2, lidFlap: 57, baseRadius: 3, catchSlot: 92 }],
    [4, { gapWidth: 5, dustRelief: 2.5, slotRadius: 6, sideBody: 54, innerSetback: 2.5, lidFlap: 56, rootRadius: 2.5, baseRadius: 3.75, catchSlot: 94 }],
    [5, { gapWidth: 6, dustRelief: 3, slotRadius: 7.5, sideBody: 52.5, innerSetback: 3, lidFlap: 55, baseRadius: 4.5, catchSlot: 96, catchReach: 20, catchDepth: 14, catchNotch: 9 }],
];

describe('folding display box vs Pacdora 150022', { timeout: 60_000 }, () => {
    const result = generateDieline(box());
    const drawn = { cut: closed([result.cutPath]), crease: lines(result.creasePaths), bleed: closed([result.bleedPath]) };

    // Both ways: nothing missing, nothing extra. The base's right crease runs 0.25 mm further at each end on Pacdora.
    it.each([['cut', 0.06], ['crease', 0.26], ['bleed', 0.06]] as const)('has the same %s lines', (layer, tolerance) => {
        const [missing, extra] = [furthest(REFERENCE[layer], drawn[layer]), furthest(drawn[layer], REFERENCE[layer])];
        expect.soft(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
        expect.soft(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(0.06);
    });

    it.each(BOARDS)('in %d mm: the board changes the sheet as on Pacdora', (thickness, sheet, inner, outer, cut, crease) => {
        const r = generateDieline(box({ thickness }));
        expect.soft([r.overallSize.width, r.overallSize.height].map((v) => Math.round(v * 100) / 100)).toEqual(sheet);
        expect.soft(Object.values(r.sizes!.inner!)).toEqual(inner);
        expect.soft(Object.values(r.sizes!.outer!)).toEqual(outer);
        expect.soft(Math.abs(total(lines(r.creasePaths)) - crease), 'crease').toBeLessThan(1);
        expect.soft(Math.abs(total(closed([r.cutPath])) + twice(box({ thickness })) - cut), 'cut').toBeLessThan(1.8);
    });

    it.each(SIZES)('at %d × %d × %d mm', (length, width, depth, sheet, cut, crease) => {
        const p = box({ length, width, depth });
        const r = generateDieline(p);
        expect.soft([r.overallSize.width, r.overallSize.height].map((v) => Math.round(v * 100) / 100)).toEqual(sheet);
        expect.soft(Math.abs(total(lines(r.creasePaths)) - crease), 'crease').toBeLessThan(1);
        expect.soft(Math.abs(total(closed([r.cutPath])) + twice(p) - cut), 'cut').toBeLessThan(1.8);
    });

    it.each(DETAILS)('in %d mm: the Details sizes', (thickness, sizes) => {
        const f = resolveFlaps(box({ thickness }));
        const same = { cornerFlap: 80, slot: 40, lockSpacing: 80, lockTab: 39, lockCount: 2, dustAngle: 20, tuckAngle: 20, dustRadius: 15, tuckRadius: 15, catchWidth: 86, catchRadius: 7 };
        for (const [key, value] of Object.entries({ ...same, ...sizes })) expect.soft(f[key as FlapKey], key).toBeCloseTo(value, 2);
    });

    it('has 3 mm of bleed in paperboard and 5 mm in flute, N included', () => {
        expect([0.2, 0.5, 1, 3].map((thickness) => resolveFlaps(box({ thickness })).bleed)).toEqual([3, 3, 5, 5]);
        // 0.8 mm is both: the thickest custom paper and the thinnest custom corrugated board.
        expect([true, undefined].map((paperBoard) => resolveFlaps(box({ thickness: 0.8, paperBoard })).bleed)).toEqual([3, 5]);
    });

    it('has Details at another size as on Pacdora', () => {
        const f = resolveFlaps(box({ length: 400, width: 120, depth: 100 }));
        expect(f).toMatchObject({ innerWall: 101.5, sideBody: 99.25, lidFlap: 60, tuck: 99.5, catchReach: 35, catchDepth: 25, catchRadius: 12, catchNotch: 17, catchWidth: 114, catchSlot: 115 });
    });

    it('closes: lid level on square walls, the catch\'s tip in its slot', () => {
        for (const [length, width, depth, thickness] of [[300, 200, 60, 0.5], [300, 200, 60, 3], [200, 120, 60, 1.5], [400, 120, 100, 0.5]]) {
            const { panels } = generateDieline(box({ length, width, depth, thickness }));
            const m = panelMatrices(buildFoldTree(panels), 1);
            const middle = (name: string) => { const p = panels.find((q) => q.id === name)!.polygon; return toWorld({ x: (Math.min(...p.map((q) => q.x)) + Math.max(...p.map((q) => q.x))) / 2, y: (Math.min(...p.map((q) => q.y)) + Math.max(...p.map((q) => q.y))) / 2 }).applyMatrix4(m.get(name)!); };
            const [base, lid, tip, foot] = ['base', 'lid', 'catch-tip', 'catch'].map(middle);
            const high = lid.distanceTo(base);
            expect(Math.abs(high - depth), 'lid height').toBeLessThan(2 * thickness + 1);
            // The tip lies along the lid and the foot stands in the front wall's plane.
            const { a, b } = panels.find((q) => q.id === 'catch-tip')!.hinge!;
            const fold = toWorld({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }).applyMatrix4(m.get('catch-tip')!);
            expect(Math.abs(tip.clone().sub(fold).dot(foot.clone().sub(fold))), 'square catch').toBeLessThan(0.5);
            expect(tip.distanceTo(lid), 'tip points inwards').toBeLessThan(fold.distanceTo(lid));
        }
    });

    it('offers the same boards at the same thickness', () => {
        expect(['n', 'f', 'e', 'b', 'c', 'be', 'a'].map((f) => catalogueCaliper(box(), `corrugated-${f}`))).toEqual([1, 1.2, 1.5, 3, 4, 4, 5]);
        for (const slug of ['art-200g', 'white-350g', 'kraft-250g', 'corrugated-n', 'corrugated-be', 'corrugated-a']) expect(boxStock(box(), slug), slug).toBe('on');
        expect(boxStock(box(), 'kraft-120g')).toBe('greyed');
        // Pacdora greys its double flutes; the editor leaves them out, as on every box that does not take them.
        for (const slug of ['corrugated-bc', 'corrugated-ab']) expect(boxStock(box(), slug), slug).toBe('none');
        expect(editorCatalogueMeasurement(box(), 'folding-display-box')?.material).toBe('white-350g');
        expect(isManufactureTemplate(box())).toBe(true);
    });

    it('marks width and length on the base and height on the back wall', () => {
        for (const side of ['outside', 'inside'] as const) expect(pickBasicDimensions(result, side, box()).map((d) => [Math.round(d.valueMm * 100) / 100, d.orientation])).toEqual([[200, 'horizontal'], [300, 'vertical'], [60, 'horizontal']]);
    });

    it('stays whole at other sizes and with its Details at their limits', () => {
        for (const [length, width, depth] of [[100, 80, 25], [120, 300, 40], [600, 400, 150], [80, 60, 60]]) for (const thickness of [0.2, 0.5, 1.5, 5]) {
            const p = box({ length, width, depth, thickness });
            if (validateParams(p).length) continue;
            const limits = [{}, ...(['min', 'max'] as const).map((end) => Object.fromEntries(flapGroups(p).flatMap((g) => [{ ...g, key: g.size }, ...g.more]).filter((q) => (q as { readOnly?: boolean }).readOnly !== true).map((q) => [q.key, end === 'min' ? 0.01 : 9999])))];
            for (const flapSizes of limits) {
                const r = generateDieline({ ...p, flapSizes });
                expect(r.cutPath + r.creasePaths.join('') + r.bleedPath, `${length} ${width} ${depth} ${thickness}`).not.toMatch(/NaN|Infinity/);
                for (const q of r.panels) {
                    const area = Math.abs(q.polygon.reduce((sum, a, i) => { const b = q.polygon[(i + 1) % q.polygon.length]; return sum + a.x * b.y - b.x * a.y; }, 0) / 2);
                    expect(area, `${q.id} at ${length} ${width} ${depth} ${thickness}`).toBeGreaterThan(1);
                }
            }
        }
    });

    // Read on Pacdora 2026-12-24. It draws these some seconds after the sheet itself.
    it('marks the overall size round the sheet, as on Pacdora', () => {
        expect(hasOverallSize(box())).toBe(true);
        const specs = buildOverallDimensionSpecs(result);
        expect(specs.map((d) => Math.round((d.labelMm ?? d.valueMm) * 100) / 100)).toEqual([599.5, 543]);
        const tall = specs.filter((d) => d.orientation === 'vertical');
        expect(tall[0].x1, 'its height on the left').toBeLessThan(0);
    });
});
