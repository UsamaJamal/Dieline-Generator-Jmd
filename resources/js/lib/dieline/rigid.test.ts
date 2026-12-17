import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { foldedBounds } from '../three/foldShape';
import { bounds } from './geometry';
import { area, distance, extractPart, generateDieline, mergeSegments, rigidSizes, union, validateParams, WRAP_MM, type Segment } from './index';

/** Same as the seeded "Rigid Lid & Base" product. */
const params: BoxParams = {
    style: 'rigid-lid-base',
    length: 200,
    width: 150,
    depth: 60,
    thickness: 2,
    unit: 'mm',
    construction: 'rigid',
    rigid: { boardThickness: 2, turnIn: 15, lidDepth: 30, lidClearance: 1.5 },
};

const result = generateDieline(params);
const sizes = rigidSizes(params);

function pathToSegments(d: string): Segment[] {
    const segs: Segment[] = [];
    for (const sub of d.split('M').filter((s) => s.trim())) {
        const closed = sub.includes('Z');
        const nums = sub.replace(/[LZ]/g, ' ').trim().split(/\s+/).map(Number);
        const pts = [];
        for (let i = 0; i < nums.length; i += 2) pts.push({ x: nums[i], y: nums[i + 1] });
        if (closed) pts.push(pts[0]);
        for (let i = 0; i < pts.length - 1; i++) segs.push({ a: pts[i], b: pts[i + 1] });
    }
    return segs;
}
const length = (segs: Segment[]) => segs.reduce((s, x) => s + distance(x.a, x.b), 0);

describe('rigid lid & base sizes', () => {
    it('derives the chipboard trays from the inside size', () => {
        // Base board: the inside size plus a board each side, its walls the depth (as Pacdora's file).
        expect(sizes.base).toEqual({ length: 204, width: 154, height: 60 });
        // Full-depth lid: one board taller, so its top lies on the base's walls.
        expect(sizes.lid.height).toBe(62);
        // lid inside = base inside + 2 × (board + wrap) + clearance
        expect(sizes.lid.length - 2 * sizes.board).toBeCloseTo(200 + 2 * (2 + WRAP_MM) + 1.5, 6);
    });

    it('leaves the clearance between the wrapped base and the lid', () => {
        const lidInside = sizes.lid.length - 2 * sizes.board;
        const baseWithWrap = sizes.base.length + 2 * WRAP_MM;
        expect(lidInside - baseWithWrap).toBeCloseTo(1.5, 6);
    });

    it.each([
        { board: 1.5, clearance: 1 },
        { board: 2, clearance: 1.5 },
        { board: 3, clearance: 2 },
    ])('respects product manufacturing settings for $board mm board and $clearance mm clearance', ({ board, clearance }) => {
        const tuned = rigidSizes({ ...params, rigid: { ...params.rigid!, boardThickness: board, lidClearance: clearance } });
        const lidInside = tuned.lid.length - 2 * tuned.board;
        const baseWithWrap = tuned.base.length + 2 * WRAP_MM;
        expect(lidInside - baseWithWrap).toBeCloseTo(clearance, 6);
    });

    it('lists the chipboard blanks to cut', () => {
        // One-piece trays: floor (top) with a wall each side.
        expect(result.chipboard).toEqual([
            { part: 'base-board', name: 'Base board (one piece)', width: 200 + 2 * 60, height: 150 + 2 * 60, quantity: 1 },
            { part: 'lid-board', name: 'Lid board (one piece)', width: 205.9 + 2 * 62, height: 155.9 + 2 * 62, quantity: 1 },
        ]);
    });
});

describe('rigid lid & base dielines', () => {
    it('has a board and a wrap for the base and for the lid, each with one root', () => {
        expect(result.parts).toEqual(['base-board', 'base', 'lid-board', 'lid']);
        for (const part of result.parts!) {
            const panels = result.panels.filter((p) => p.part === part);
            expect(
                panels.filter((p) => !p.parentId),
                part,
            ).toHaveLength(1);
        }
    });

    it('never overlaps panels and never cuts along a crease', () => {
        const total = result.panels.reduce((s, p) => s + area(p.polygon), 0);
        const merged = union(result.panels.map((p) => p.polygon)).reduce((s, p) => s + area(p), 0);
        expect(merged).toBeCloseTo(total, 0);
        const cuts = pathToSegments(result.cutPath);
        for (const p of result.panels.filter((x) => x.hinge)) {
            expect(length(mergeSegments(cuts, [p.hinge!])), p.id).toBeCloseTo(length(mergeSegments(cuts)), 3);
        }
    });

    it('wraps each tray (Pacdora: the wrap half its 0.15 mm paper over the board each side, its walls 1.3 mm higher)', () => {
        for (const [part, size] of [
            ['base', sizes.base],
            ['lid', sizes.lid],
        ] as const) {
            const box = foldedBounds(extractPart(result, part).panels, 1);
            expect(box.max.x - box.min.x, part).toBeCloseTo(size.length + 0.15, 3);
            expect(box.max.z - box.min.z, part).toBeCloseTo(size.width + 0.15, 3);
            expect(box.max.y - box.min.y, part).toBeCloseTo(size.height + 1.3, 3);
        }
    });

    it('cuts each board as Pacdora does: floor the inside size, long walls a board past it each end', () => {
        const size = (id: string) => {
            const b = bounds([result.panels.find((p) => p.id === id)!.polygon]);
            return [+b.width.toFixed(3), +b.height.toFixed(3)];
        };
        expect(size('base-board-floor')).toEqual([200, 150]);
        expect(size('base-board-back')).toEqual([204, 60]);
        expect(size('base-board-left')).toEqual([60, 150]);
        expect(size('lid-board-top')).toEqual([205.9, 155.9]);
        expect(size('lid-board-back')).toEqual([209.9, 62]);
    });

    it('extracts a part as its own dieline at the origin', () => {
        const lid = extractPart(result, 'lid');
        expect(lid.panels.every((p) => p.part === 'lid')).toBe(true);
        expect(Math.min(...lid.panels.flatMap((p) => p.polygon.map((q) => q.x)))).toBe(0);
        expect(lid.chipboard?.every((c) => c.part === 'lid')).toBe(true);
        expect(extractPart(result, null)).toBe(result);
    });

    it('validates rigid settings', () => {
        expect(validateParams(params)).toEqual([]);
        expect(validateParams({ ...params, rigid: { ...params.rigid!, turnIn: 70 } })).toHaveLength(1);
        expect(validateParams({ ...params, rigid: { ...params.rigid!, boardThickness: 9 } })).toHaveLength(1);
        // inches: 0.7 in turn-in is 17.8 mm, fine
        expect(
            validateParams({ ...params, unit: 'in', length: 8, width: 6, depth: 2.4, thickness: 0.08, rigid: { boardThickness: 0.08, turnIn: 0.7 } }),
        ).toEqual([]);
    });

    it('matches the snapshot', () => {
        expect(result).toMatchSnapshot();
    });
});
