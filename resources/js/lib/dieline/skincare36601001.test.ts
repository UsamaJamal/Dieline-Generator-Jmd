import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import products from '../../fixtures/products.json';
import { generateDieline, sheetBoxes } from './index';
import { flapGroups } from './flaps';
import type { Pt } from '../../types/design';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import {
    isSkincare36601001,
    skincareBoardPatch,
    skincareDisplayValue,
    skincareManufactureValue,
    skincareSizeMode,
    skincareSizeModePatch,
} from './skincare36601001Size';

const params = products.find(p => p.slug === 'skincare-box-with-lid')!.params as BoxParams;
// The DXF pieces were drawn at a 2.1 mm board; Pacdora's default board is 2 mm.
const dxfParams: BoxParams = { ...params, thickness: 2.1, rigid: { ...params.rigid!, boardThickness: 2.1 } };

function pieceSize(part: string, p: BoxParams = dxfParams) {
    const panels = generateDieline(p).panels.filter(panel => panel.part === part);
    const xs = panels.flatMap(panel => panel.polygon.map(q => q.x));
    const ys = panels.flatMap(panel => panel.polygon.map(q => q.y));
    return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
}

const shown = (p: BoxParams) => [
    skincareDisplayValue(p, 'length'),
    skincareDisplayValue(p, 'width'),
    skincareDisplayValue(p, 'depth'),
];

const atThickness = (t: number): BoxParams => ({ ...params, thickness: t, rigid: { ...params.rigid!, boardThickness: t } });

type Seg = { a: Pt; b: Pt };

/** The segments drawn in an SVG path of M/L polylines (cutPath / creasePaths). */
function pathSegments(paths: string | string[]): Seg[] {
    const segments: Seg[] = [];
    for (const match of (Array.isArray(paths) ? paths.join(' ') : paths).matchAll(/M(-?[\d.]+) (-?[\d.]+)((?: L-?[\d.]+ -?[\d.]+)+)/g)) {
        const points = [{ x: Number(match[1]), y: Number(match[2]) },
            ...[...match[3].matchAll(/L(-?[\d.]+) (-?[\d.]+)/g)].map(m => ({ x: Number(m[1]), y: Number(m[2]) }))];
        for (let i = 1; i < points.length; i++) segments.push({ a: points[i - 1], b: points[i] });
    }
    return segments;
}

const distanceToSegment = (p: Pt, s: Seg) => {
    const dx = s.b.x - s.a.x;
    const dy = s.b.y - s.a.y;
    const u = Math.max(0, Math.min(1, ((p.x - s.a.x) * dx + (p.y - s.a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - (s.a.x + u * dx), p.y - (s.a.y + u * dy));
};

const onSegment = (p: Pt, s: Seg) => distanceToSegment(p, s) < 0.01;
const segmentLength = (s: Seg) => Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);

describe('Skincare box with lid (36601001)', () => {
    it('defaults to a 2 mm board in manufacture dimensions', () => {
        expect(params.thickness).toBe(2);
        expect(params.rigid?.boardThickness).toBe(2);
        expect(skincareSizeMode(params)).toBe('manufacture');
        expect(shown(params)).toEqual([200, 130, 60]);
    });

    it.each([
        ['base-board', 320, 250],
        ['base', 370.95, 300.95],
        ['lid-board', 329.8, 259.8],
        ['lid', 380.75, 310.76],
    ])('matches DXF piece size for %s at the explicit 2.1 mm fixture', (part, w, h) => {
        const [pw, ph] = pieceSize(part as string);
        expect(pw).toBeCloseTo(w as number, 2);
        expect(ph).toBeCloseTo(h as number, 2);
    });

    it('marks 200 x 130 x 60 on the hard board paper of bottom box only', () => {
        const dims = pickBasicDimensions(generateDieline(params), 'outside', params);
        expect(dims.map(d => [d.orientation, d.valueMm])).toEqual([
            ['horizontal', 200],
            ['vertical', 130],
            ['vertical', 60],
        ]);
    });

    it('gives overall arrows and stats per piece, not the combined sheet', () => {
        const result = generateDieline(params);
        const boxes = sheetBoxes(result);
        expect(boxes.map(b => b.part)).toEqual(['base-board', 'base', 'lid-board', 'lid']);
        expect(boxes.map(b => [Number(b.width.toFixed(2)), Number(b.height.toFixed(2))])).toEqual([
            [320, 250],
            [370.55, 300.55],
            [329.4, 259.4],
            [379.95, 309.96],
        ]);
        const specs = buildOverallDimensionSpecs(result);
        expect(specs).toHaveLength(8);
        expect(specs.map(s => Number(s.valueMm.toFixed(2)))).toEqual([
            320, 250, 370.55, 300.55, 329.4, 259.4, 379.95, 309.96,
        ]);
        // No combined-sheet arrow.
        expect(specs.some(s => Math.abs(s.valueMm - result.overallSize.width) < 0.01)).toBe(false);
        expect(specs.some(s => Math.abs(s.valueMm - result.overallSize.height) < 0.01)).toBe(false);
    });

    // Outer = manufacture + (4t + 1.95, 4t + 1.95, 2t + 0.45); inner = manufacture.
    it('shows the inner and outer sizes for a manufacture size at t = 2 mm', () => {
        expect(shown({ ...params, skincareSizeMode: 'inner' })).toEqual([200, 130, 60]);
        expect(shown({ ...params, skincareSizeMode: 'outer' })).toEqual([209.95, 139.95, 64.45]);
    });

    it('keeps the entered numbers when switching mode and moves the stored manufacture size', () => {
        const inner = { ...params, ...skincareSizeModePatch(params, 'inner') };
        expect(inner.skincareSizeMode).toBe('inner');
        expect([inner.length, inner.width, inner.depth]).toEqual([200, 130, 60]);
        expect(shown(inner)).toEqual([200, 130, 60]);

        const outer = { ...inner, ...skincareSizeModePatch(inner, 'outer') };
        expect([outer.length, outer.width, outer.depth]).toEqual([190.05, 120.05, 55.55]);
        expect(shown(outer)).toEqual([200, 130, 60]);

        const back = { ...outer, ...skincareSizeModePatch(outer, 'manufacture') };
        expect([back.length, back.width, back.depth]).toEqual([200, 130, 60]);
    });

    it('commits an entered outer value as manufacture = outer - (4t + 1.95, 4t + 1.95, 2t + 0.45)', () => {
        expect(skincareManufactureValue(params, 'length', 209.95, 'outer')).toBe(200);
        expect(skincareManufactureValue(params, 'width', 139.95, 'outer')).toBe(130);
        expect(skincareManufactureValue(params, 'depth', 64.45, 'outer')).toBe(60);
        expect(skincareManufactureValue(params, 'length', 200, 'inner')).toBe(200);
    });

    it('keeps the displayed outer size when the board thickness changes', () => {
        const outer = { ...params, ...skincareSizeModePatch(params, 'outer') };
        const thicker = { ...outer, ...skincareBoardPatch(outer, 3) };
        expect(thicker.thickness).toBe(3);
        expect(thicker.rigid?.boardThickness).toBe(3);
        expect([thicker.length, thicker.width, thicker.depth]).toEqual([186.05, 116.05, 53.55]);
        expect(shown(thicker)).toEqual([200, 130, 60]);
    });

    // Local formula predictions only (manufacture size held at 200 x 130 x 60):
    // base-board 320 x 250 at every t; base wrap (362.55 + 4t) x (292.55 + 4t);
    // lid-board (321.4 + 4t) x (251.4 + 4t); lid wrap (363.95 + 8t) x (293.96 + 8t).
    // Pacdora at t = 0.5 / 4 mm was not checked for these rows, so they lock the
    // local generator's thickness behaviour, not a Pacdora reading.
    it.each([
        [0.5, [[320, 250], [364.55, 294.55], [323.4, 253.4], [367.95, 297.96]]],
        [4, [[320, 250], [378.55, 308.55], [337.4, 267.4], [395.95, 325.96]]],
    ])('predicts piece sizes at t = %s mm by the local formula (Pacdora not checked)', (t, expected) => {
        const boxes = sheetBoxes(generateDieline(atThickness(t as number)));
        expect(boxes.map(b => b.part)).toEqual(['base-board', 'base', 'lid-board', 'lid']);
        expect(boxes.map(b => [Number(b.width.toFixed(2)), Number(b.height.toFixed(2))])).toEqual(expected);
    });

    it('draws every hinge and rim crease as a crease, and no line along a bend', () => {
        const result = generateDieline(params);
        const cuts = pathSegments(result.cutPath);
        const creases = pathSegments(result.creasePaths);
        expect(cuts.length).toBeGreaterThan(0);
        expect(creases.length).toBeGreaterThan(0);

        // Each hinge / extra crease lies whole on one drawn crease segment
        // (collinear neighbours may be merged into a longer crease).
        for (const panel of result.panels) {
            for (const seg of [...(panel.hinge ? [panel.hinge] : []), ...(panel.creases ?? [])]) {
                expect(creases.some(c => onSegment(seg.a, c) && onSegment(seg.b, c)), `${panel.id} crease`).toBe(true);
            }
        }

        // Bends are continuous paper (short-wall corner to relief tip, and
        // ear tab to turn-in below the slot): 8 per wrap, none on the boards.
        const bendsByPart = new Map<string, Seg[]>();
        for (const panel of result.panels) {
            bendsByPart.set(panel.part!, [...(bendsByPart.get(panel.part!) ?? []), ...(panel.bends ?? [])]);
        }
        expect(Object.fromEntries([...bendsByPart.entries()].map(([part, bends]) => [part, bends.length]))).toEqual({
            'base-board': 0, base: 8, 'lid-board': 0, lid: 8,
        });
        for (const part of ['base', 'lid']) {
            const lengths = bendsByPart.get(part)!.map(segmentLength).sort((x, y) => x - y);
            // Four 0.7 mm corner bends and four slot bends of half the board (t = 2).
            expect(lengths.map(v => Number(v.toFixed(2)))).toEqual([0.7, 0.7, 0.7, 0.7, 1, 1, 1, 1]);
        }

        // No cut or crease runs along a bend, but each bend endpoint attaches:
        // it sits on a crease (corner / turn-in hinge) or ends a cut
        // (relief-arc tip / slot round end), never floating and never joined
        // through to the other side.
        for (const bends of bendsByPart.values()) {
            for (const bend of bends) {
                const mid = { x: (bend.a.x + bend.b.x) / 2, y: (bend.a.y + bend.b.y) / 2 };
                expect(cuts.some(c => onSegment(mid, c))).toBe(false);
                expect(creases.some(c => onSegment(mid, c))).toBe(false);
                for (const end of [bend.a, bend.b]) {
                    const attached = creases.some(c => onSegment(end, c))
                        || cuts.some(c => Math.hypot(end.x - c.a.x, end.y - c.a.y) < 0.01 || Math.hypot(end.x - c.b.x, end.y - c.b.y) < 0.01);
                    expect(attached).toBe(true);
                }
            }
        }
    });

    it('has empty local Flap Details (no flap or bleed group invented)', () => {
        // Pacdora's Flap Details / bleed for 36601001 were not checked in this
        // task, so nothing is asserted about them; locally the editor shows
        // the empty state because flapGroups has no rigid-lid-base groups.
        expect(flapGroups(params)).toEqual([]);
        expect(generateDieline(params).bleed).toBeUndefined();
    });

    it('leaves the neighbouring rigid-lid-base boxes unchanged', () => {
        // The generic rigid-lid-base product (no skincareLid): its own preset
        // pieces and no per-piece overall arrows.
        const neighbour = products.find(p => p.slug === 'rigid-lid-base')!.params as BoxParams;
        const neighbourResult = generateDieline(neighbour);
        expect(neighbourResult.perPieceOverallSize).toBeUndefined();
        expect(flapGroups(neighbour)).toEqual([]);
        expect(['base-board', 'base', 'lid-board', 'lid'].map(part =>
            pieceSize(part, neighbour).map(v => Number(v.toFixed(2))))).toEqual([
            [320, 270], [360.95, 310.95], [329.9, 279.9], [370.85, 320.85],
        ]);

        // The same preset with only the skincare flag removed also keeps the
        // generic geometry (the skincare branch must not leak into it).
        const generic = { ...params, options: undefined };
        expect(generateDieline(generic).perPieceOverallSize).toBeUndefined();
        expect(['base-board', 'base', 'lid-board', 'lid'].map(part =>
            pieceSize(part, generic).map(v => Number(v.toFixed(2))))).toEqual([
            [320, 250], [370.95, 300.95], [329.6, 259.6], [380.55, 310.55],
        ]);
    });

    it('gates on the skincareLid option only', () => {
        expect(isSkincare36601001(params)).toBe(true);
        expect(isSkincare36601001({ ...params, options: undefined })).toBe(false);
        expect(isSkincare36601001({ ...params, options: { skincareLid: false } })).toBe(false);
        expect(isSkincare36601001(null)).toBe(false);
    });
});
