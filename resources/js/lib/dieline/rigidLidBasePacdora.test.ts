import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { bounds } from './geometry';
import { extractPart, generateDieline } from './index';
import { svgPathToPolylines } from './svgPath';

/**
 * Pacdora's rigid "box with lid" (model 366010, telescope lid & base) from its own dieline file:
 * 7.0866 × 3.937 × 1.5748 in (inside and manufacture size alike) with 0.0787 in (2 mm) board.
 */
const params: BoxParams = {
    style: 'rigid-lid-base',
    length: 180,
    width: 100,
    depth: 40,
    thickness: 2,
    unit: 'mm',
    construction: 'rigid',
    rigid: { boardThickness: 2, turnIn: 15, lidClearance: 1.4 },
};
const result = generateDieline(params);
const panel = (id: string) => {
    const p = result.panels.find((q) => q.id === id);
    if (!p) throw new Error(`no panel ${id}`);
    return p;
};
const size = (id: string) => {
    const b = bounds([panel(id).polygon]);
    return [b.width, b.height];
};
const near = (got: number[], want: number[], tol = 0.01) =>
    got.forEach((v, i) => expect(Math.abs(v - want[i]), `${got} vs ${want}`).toBeLessThan(tol));

/** How far a point is from the nearest cut line. */
const offCut = (p: Pt, cutPath: string) =>
    Math.min(
        ...cutPath
            .split('M')
            .filter((s) => s.trim())
            .flatMap((s) => {
                const n = s.match(/-?[\d.]+/g)!.map(Number);
                const pts = Array.from({ length: n.length / 2 }, (_, i) => ({ x: n[2 * i], y: n[2 * i + 1] }));
                if (s.includes('Z')) pts.push(pts[0]);
                return pts.slice(1).map((b, i) => {
                    const a = pts[i];
                    const [dx, dy] = [b.x - a.x, b.y - a.y];
                    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
                    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
                });
            }),
    );

describe('rigid lid & base, matched to Pacdora 366010', () => {
    it('keeps the measured corner cut and outward bleed on the 500 × 300 × 20 wrap', () => {
        const custom = generateDieline({ ...params, rigidCoreProfile: 366010, length: 500, width: 300, depth: 20 });
        const lid = custom.partPaths?.lid;
        expect(lid).toBeDefined();
        expect(lid!.cutPath).toBeTruthy();
        expect(lid!.bleedPath).toBeTruthy();
        const cut = svgPathToPolylines(lid!.cutPath)[0].pts;
        const bleed = svgPathToPolylines(lid!.bleedPath)[0].pts;
        // Default reference offsets, translated to the resized face and paper edges.
        expect(cut).toEqual(expect.arrayContaining([
            { x: 17.1, y: 41.4 }, { x: 25.4, y: 32.9 }, { x: 38.4, y: 14.1 },
        ]));
        expect(bleed).toEqual(expect.arrayContaining([
            { x: -3, y: 38.9 }, { x: 22.4, y: 38.4 }, { x: 22.4, y: -0.9 },
        ]));
        expect(lid!.creasePaths.map(path => svgPathToPolylines(path)[0].pts)).toContainEqual([
            { x: 25.4, y: 15 }, { x: 39.075, y: 15 },
        ]);
    });

    it('lays out four sheets in Pacdora order, each named', () => {
        expect(result.parts).toEqual(['base-board', 'base', 'lid-board', 'lid']);
        expect(result.sheetLabels?.map((l) => l.text)).toEqual([
            'Hard board paper of bottom box',
            'Wrapping paper of bottom box',
            'Hard board paper of top box',
            'Wrapping paper of top box',
        ]);
    });

    it('has its four sheet sizes', () => {
        const sheets = ['base-board', 'base', 'lid-board', 'lid'].map((part) => extractPart(result, part).overallSize);
        near(
            sheets.flatMap((s) => [s.width, s.height]),
            [260, 180, 300.95, 220.95, 269.8, 189.8, 310.75, 230.75],
        );
    });

    it('cuts the boards to its size', () => {
        near(size('base-board-floor'), [180, 100]);
        near(size('base-board-back'), [184, 40]);
        near(size('base-board-left'), [40, 100]);
        near(size('lid-board-top'), [185.8, 105.8]);
        near(size('lid-board-back'), [189.8, 42]);
        near(size('lid-board-left'), [42, 105.8]);
    });

    /** Corners of its wrap's top left quarter, from the corner of the bottom (top): x to the right, y down. */
    const QUARTER = (h: number) => [
        // The short wall's side, its step in over the rim, the far end of its turn-in.
        [-h, 1],
        [-h - 0.5, 1],
        [-h - 2.6, 1.5],
        [-h - 17.1, 1.5],
        // The relief at the bottom's corner, then the ear and its turn-in.
        [-1.7, 1],
        [-0.7, 0],
        [-1.265, -0.9],
        [-15, -7.5],
        [-15, -h - 15],
        [-2, -h - 15],
        // The slot, down to its round end, and the long wall's turn-in.
        [-2, -h - 3],
        [-0.8, -h - 1.4],
        [0, -h - 1],
        [0.8, -h - 1.4],
        [2, -h - 3],
        [2, -h - 17.1],
    ];
    it.each([
        ['base', 'base-bottom', 41.3],
        ['lid', 'lid-top', 43.3],
    ] as const)('cuts the %s wrap along its lines', (part, face, h) => {
        const sheet = extractPart(result, part);
        const b = bounds([sheet.panels.find((p) => p.id === face)!.polygon]);
        for (const [x, y] of QUARTER(h)) {
            expect(offCut({ x: b.minX + x, y: b.minY + y }, sheet.cutPath), `${x}, ${y}`).toBeLessThan(0.02);
            expect(offCut({ x: b.maxX - x, y: b.maxY - y }, sheet.cutPath), `${x}, ${y} across`).toBeLessThan(0.02);
        }
    });

    it('marks the inside size on the base board', async () => {
        const { pickBasicDimensions } = await import('../../components/editor/dielineAnnotations');
        expect(pickBasicDimensions(result, 'outside', params).map((d) => +d.valueMm.toFixed(2))).toEqual([180, 100, 40]);
    });

});
