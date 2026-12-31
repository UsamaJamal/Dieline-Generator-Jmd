import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { foldShape } from '../three/foldShape';
import { dimensionLimits, generateDieline, pacdoraFormSize, sizeText, validateParams } from './index';
import { resolveFlaps } from './flaps';
import { measuredDimensionValue } from './geometry';
import { CAKE_BAG_STAGES } from './styles/cake-bag';
import { measuredCakeBag } from './styles/cakeBag18022001';

/** Pacdora's cake paper bag 18022001 in the size of its file: 6.2992 × 3.9606 × 3.9606 in, 0.5 mm board. */
const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'cake-bag', length: 160, width: 100.6, depth: 100.6, thickness: 0.5, unit: 'mm', construction: 'folding', ...over });
const result = generateDieline(box());

/** Creases of its file's top left quarter, and the ends of its cuts there. */
const CREASES = [
    [100.6, 153.474, 260.6, 153.474],
    [100.6, 40, 147.6, 40],
    [100.6, 154.474, 100.6, 253.074],
    [100.6, 154.474, 0, 203.774],
    [100.6, 154.474, 0, 154.474],
    [100.6, 154.474, 0, 105.174],
];
const CUT = [[106.6, 0], [100.6, 6], [140.6, 27], [147.6, 20], [140.6, 33], [100.6, 139.997], [100.6, 154.474], [8.849, 95.033], [0, 105.174], [0, 203.774]];
const { width, height } = result.overallSize;
/** A point of that quarter and its mirror images in the other three. */
const four = (x: number, y: number): Pt[] => [{ x, y }, { x: width - x, y }, { x, y: height - y }, { x: width - x, y: height - y }];

const lines = (d: string): Pt[][] =>
    d
        .split('M')
        .filter((s) => s.trim())
        .map((s) => {
            const n = s.match(/-?[\d.]+/g)!.map(Number);
            const pts = Array.from({ length: n.length / 2 }, (_, i) => ({ x: n[2 * i], y: n[2 * i + 1] }));
            return s.includes('Z') ? [...pts, pts[0]] : pts;
        });
const length = (all: Pt[][]) => all.reduce((sum, l) => sum + l.slice(1).reduce((v, q, i) => v + Math.hypot(q.x - l[i].x, q.y - l[i].y), 0), 0);
const off = (p: Pt, all: Pt[][]) =>
    Math.min(
        ...all.flatMap((l) =>
            l.slice(1).map((b, i) => {
                const a = l[i];
                const [dx, dy] = [b.x - a.x, b.y - a.y];
                const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
                return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
            }),
        ),
    );

describe('cake paper bag vs Pacdora 18022001', () => {
    it('has its sheet size, inside and outside size', () => {
        expect(width).toBeCloseTo(361.2, 2);
        expect(height).toBeCloseTo(407.548, 2);
        expect(result.sizes?.inner).toMatchObject({ length: 159.4, width: 100, depth: 100 });
        expect(result.sizes?.outer).toMatchObject({ length: 160.4, width: 101, depth: 101 });
        expect(sizeText(box())).toBe('160 × 100.6 × 100.6 mm');
    });

    it('cuts along its outline, every line once', () => {
        const ours = lines(result.cutPath);
        for (const [x, y] of CUT) for (const q of four(x, y)) expect(off(q, ours), `${q.x}, ${q.y}`).toBeLessThan(0.05);
        // Its file: 2218.39 mm, the cut between each wall and the glue strip beside it drawn twice.
        expect(length(ours)).toBeCloseTo(2218.39 - 4 * 14.477, 0);
    });

    it('creases where it does, and nowhere else', () => {
        const ours = result.creasePaths.flatMap(lines);
        const theirs = CREASES.flatMap(([x1, y1, x2, y2]) => four(x1, y1).map((a, i) => [a, four(x2, y2)[i]]));
        for (const q of theirs.flat()) expect(off(q, ours), `${q.x}, ${q.y}`).toBeLessThan(0.01);
        for (const q of ours.flat()) expect(off(q, theirs), `${q.x}, ${q.y}`).toBeLessThan(0.01);
        expect(length(ours)).toBeCloseTo(2003.84, 1);
    });

    it.each([
        [160, 100.6, 100.6, 0.5],
        [160, 100.6, 100.6, 0.2],
        [160, 60, 150, 0.5],
        [200, 140, 72, 0.5],
        [300, 200, 60, 0.8],
        [300, 100, 300, 0.5],
        [60, 40, 40, 0.3],
    ])('folds without its panels going through each other: %s × %s × %s mm, %s board', { timeout: 60_000 }, (length, width, depth, thickness) => {
        expect(validateParams(box({ length, width, depth, thickness }))).toEqual([]);
        expect(summariseClashes(foldClashes(generateDieline(box({ length, width, depth, thickness })).panels, 0.01))).toEqual([]);
    });

    it('refuses a bag whose side folds would meet inside', () => {
        expect(validateParams(box({ length: 80, width: 200, depth: 200 }))).toHaveLength(1);
        expect(validateParams(box({ length: 200, width: 200, depth: 200 }))).toEqual([]);
    });

    it('folds in the order of its 3D: sides, gussets, then the back wall ahead of the front one', () => {
        expect(CAKE_BAG_STAGES.gusset[0]).toBeGreaterThanOrEqual(CAKE_BAG_STAGES.side[1]);
        expect(CAKE_BAG_STAGES.back[0]).toBeGreaterThanOrEqual(CAKE_BAG_STAGES.gusset[1]);
        expect(CAKE_BAG_STAGES.front[0]).toBeGreaterThan(CAKE_BAG_STAGES.back[0]);
    });

    it.each([0.2, 0.5, 0.9])('closes into a tent with its handles face to face and its glue strips on the walls, %s board', (t) => {
        const sheet = generateDieline(box({ thickness: t }));
        const shape = foldShape(sheet.panels, 1);
        const at = (id: string) => sheet.panels.find((p) => p.id === id)!.polygon.map((q) => shape.place(id, q).point);
        const floor = at('base');
        const [x0, x1] = [Math.min(...floor.map((q) => q.x)), Math.max(...floor.map((q) => q.x))];
        const middle = (Math.min(...floor.map((q) => q.z)) + Math.max(...floor.map((q) => q.z))) / 2;
        // Two boards between the handles' outsides.
        for (const id of ['back-handle', 'front-handle']) for (const q of at(id)) expect(Math.abs(q.z - middle)).toBeCloseTo(t, 2);
        for (const panel of sheet.panels) {
            for (const q of at(panel.id)) {
                // Nothing sticks out of the floor's outline or under it.
                expect(q.x, panel.id).toBeGreaterThan(x0 - 0.01);
                expect(q.x, panel.id).toBeLessThan(x1 + 0.01);
                expect(q.y, panel.id).toBeGreaterThan(-0.01);
            }
        }
        // Each strip lies along its wall's inside, within two boards and a half of it.
        const wall = shape.place('back', sheet.panels.find((p) => p.id === 'back')!.polygon[0]);
        for (const id of ['glue-left-back', 'glue-right-back']) {
            for (const q of at(id)) {
                const gap = q.clone().sub(wall.point).dot(wall.normal);
                expect(Math.abs(gap), id).toBeLessThan(2.5 * t);
            }
        }
    });

    // Pacdora editor readings 2026-12-31, Manufacture, 350g white (0.5) unless noted.
    it.each([
        [160, 100.6, 100.6, 361.2, 407.55],
        [160, 80, 100.6, 361.2, 378.52],
        [320, 100.6, 100.6, 521.2, 407.55],
        [320, 50, 100.6, 521.2, 339.32],
        [240, 50, 100.6, 441.2, 339.32],
        [400, 50, 100.6, 601.2, 339.32],
        [160, 50, 200, 560, 535.11],
    ])('overall sheet at %s x %s x %s matches Pacdora', (length, width, depth, sheetW, sheetH) => {
        const sheet = generateDieline(box({ length, width, depth, cakeBagStock: 'white-350g' }));
        expect(sheet.overallSize.width).toBeCloseTo(sheetW, 2);
        expect(sheet.overallSize.height).toBeCloseTo(sheetH, 2);
    });

    // Pacdora editor readings 2026-12-31, art 200 g (t0.2), H100.6: the drawn
    // width is capped at the length. W400 at L200 (field left at 400 after the
    // length was lowered) and W200 both cut 401.2 x 564.69; W400 typed at L300
    // reverted to 300 and cut 501.2 x 742.22; W150 at L200 cut 401.2 x 481.96.
    it.each([
        [200, 400, 401.2, 564.69],
        [200, 250, 401.2, 564.69],
        [200, 200, 401.2, 564.69],
        [200, 150, 401.2, 481.96],
        [300, 400, 501.2, 742.22],
        [300, 200, 501.2, 564.69],
    ])('width capped at length: overall sheet at L%s x W%s x H100.6 art 200g matches Pacdora', (length, width, sheetW, sheetH) => {
        const params = box({ length, width, thickness: 0.2, cakeBagStock: 'art-200g' });
        expect(validateParams(params)).toEqual([]);
        const sheet = generateDieline(params);
        expect(sheet.overallSize.width).toBeCloseTo(sheetW, 2);
        expect(sheet.overallSize.height).toBeCloseTo(sheetH, 2);
    });

    it('sizes use the capped width, and the form reverts an over-length width', () => {
        const sheet = generateDieline(box({ length: 200, width: 400, thickness: 0.2, cakeBagStock: 'art-200g' }));
        expect(sheet.sizes?.inner.width).toBeCloseTo(199.76, 2);
        expect(sheet.sizes?.outer.width).toBeCloseTo(200.16, 2);
        expect(pacdoraFormSize({ style: 'cake-bag', length: 300, width: 400, depth: 100.6 })).toEqual({ width: 300 });
        expect(pacdoraFormSize({ style: 'cake-bag', length: 300, width: 200, depth: 100.6 })).toEqual({});
    });

    it.each([
        [160, 13, 80],
        [200, 17, 90],
        [240, 17, 90],
        [320, 20, 90],
        [400, 20, 90],
    ])('glue G and handle B at L=%s match Pacdora Details (W50 H100.6)', (length, glue, handleWidth) => {
        const f = resolveFlaps(box({ length, width: 50, cakeBagStock: 'white-350g' }));
        expect(f.glue).toBe(glue);
        expect(f.handleWidth).toBe(handleWidth);
        expect(f.glueAngle).toBe(15);
        expect(f.handleTop).toBe(20);
        expect(f.handleHeight).toBe(20);
        expect(f.handleRadius).toBe(7);
        expect(f.handleCorner).toBe(6);
        expect(f.bleed).toBe(3);
    });

    it.each([
        ['kraft-custom', 0.2, 406.55],
        ['kraft-custom', 0.49, 406.55],
        ['kraft-custom', 0.5, 407.55],
        ['kraft-custom', 0.8, 407.55],
        ['art-custom', 0.2, 406.55],
        ['art-custom', 0.5, 407.55],
        ['corrugated-custom', 0.8, 407.55],
        ['corrugated-custom', 0.83, 407.55],
        ['corrugated-custom', 0.84, 408.55],
        ['corrugated-custom', 0.9, 408.55],
        ['corrugated-custom', 1, 408.55],
    ])('custom thickness %s t=%s overall height matches Pacdora', (cakeBagStock, thickness, sheetH) => {
        const sheet = generateDieline(box({ cakeBagStock, thickness }));
        expect(sheet.overallSize.width).toBeCloseTo(361.2, 2);
        expect(sheet.overallSize.height).toBeCloseTo(sheetH, 2);
    });

    // Live tabs 2026-12-31, custom corrugated at 1000 x 30 x 200: Pacdora
    // 1400 x 513.12 at t0.8/0.81/0.83 and 1400 x 514.12 at t0.84/0.85/0.9/1;
    // local t0.9 gave 513.12 before the inset step was pinned at 0.84.
    it.each([
        [0.8, 513.12],
        [0.83, 513.12],
        [0.84, 514.12],
        [0.9, 514.12],
        [1, 514.12],
    ])('custom corrugated t=%s overall at 1000 x 30 x 200 matches Pacdora', (thickness, sheetH) => {
        const sheet = generateDieline(box({ length: 1000, width: 30, depth: 200, thickness, cakeBagStock: 'corrugated-custom' }));
        expect(sheet.overallSize.width).toBeCloseTo(1400, 2);
        expect(sheet.overallSize.height).toBeCloseTo(sheetH, 2);
        expect(measuredDimensionValue(sheet.overallSize.height)).toBe(sheetH);
    });

    it('overall height keeps Pacdora last decimal at 800 x 450 x 90 art 200g (1015.66, not 1015.67)', () => {
        // Live tabs 2026-12-31: Pacdora 980 x 1015.66, local label 1015.67.
        // Exact height 450 + 2 x (hypot(90, 225) + 0.5 + 40) = 1015.6648;
        // measuring the 3-decimal rounded coordinates gives 1015.665, whose
        // 2-decimal label rounds up. The label must stay 1015.66.
        const sheet = generateDieline(box({ length: 800, width: 450, depth: 90, thickness: 0.2, cakeBagStock: 'art-200g' }));
        expect(sheet.overallSize.width).toBe(980);
        expect(sheet.overallSize.height).toBeCloseTo(1015.6648, 3);
        expect(measuredDimensionValue(sheet.overallSize.height)).toBe(1015.66);
    });

    it('dimension limits follow Pacdora clamp, not the shared 1200 maximum', () => {
        // Live Pacdora 2026-12-31: 5000 typed into Length, Width and Height each
        // clamped to 2000.2 on 0.2 mm art board; 2000.6 was accepted on 0.5 mm
        // board. The local editor must not call 2000.6 invalid (maximum 1200).
        for (const side of ['length', 'width', 'depth'] as const) {
            expect(dimensionLimits(box({ thickness: 0.2 }), side).max).toBe(2000.2);
            expect(dimensionLimits(box({ thickness: 0.5 }), side).max).toBe(2000.6);
        }
        expect(validateParams(box({ length: 2000.6, width: 450, depth: 90, thickness: 0.5 }))).toEqual([]);
        expect(validateParams(box({ length: 2000.6, width: 450, depth: 90, thickness: 0.2 }))).toEqual(['Length must be between 20 and 2000.2 mm.']);
        expect(validateParams(box({ length: 800, width: 450, depth: 2000.6, thickness: 0.5 }))).toEqual([]);
    });

    it('bleed is 3 on paper and 5 on corrugated at non-default size too', () => {
        expect(measuredCakeBag(box({ length: 240, width: 50, cakeBagStock: 'white-350g' }))?.bleed).toBe(3);
        expect(measuredCakeBag(box({ length: 240, width: 50, thickness: 1, cakeBagStock: 'corrugated-n' }))?.bleed).toBe(5);
    });
});
