import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { buildAssembly } from '../three/assembly';
import { foldShape, foldedBounds } from '../three/foldShape';
import { bounds } from './geometry';
import { generateDieline } from './index';

/**
 * Pacdora's magnetic gift box (model 36101102), read off its .ai sheets at 11.8898 × 8.4646 × 2.9921 in
 * manufacture size: the tray board 302 × 215 × 76 mm, 2 mm thick. Our sizes are inside sizes.
 */
const box = (over: Partial<BoxParams> = {}, board = 2): BoxParams => ({
    ...{ style: 'rigid-magnetic-gift', length: 298, width: 211, depth: 74, thickness: board, unit: 'mm', construction: 'rigid' },
    rigid: { boardThickness: board, turnIn: 30, lidClearance: 1.5 },
    ...over,
});
const result = generateDieline(box());
const sheet = (part: string) => bounds(result.panels.filter((p) => p.part === part).map((p) => p.polygon));
const length = (d: string) =>
    d.split('M').filter((s) => s.trim()).reduce((total, s) => {
        const n = s.replace(/[LZ]/g, ' ').trim().split(/[\s,]+/).map(Number);
        const pts = n.flatMap((v, i) => (i % 2 ? [] : [[v, n[i + 1]]]));
        if (s.includes('Z')) pts.push(pts[0]);
        return total + pts.slice(1).reduce((t, q, i) => t + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0);
    }, 0);

describe('magnetic gift box, matched to Pacdora 36101102', () => {
    it('lays out the six sheets in Pacdora order, each named', () => {
        expect(result.sheetLabels?.map((l) => l.text)).toEqual([
            'Hard board paper of interior box',
            'Outside - Wrapping paper of interior box',
            'Inside - Wrapping paper of interior box',
            'Hard board paper of cover box',
            'Outside - Wrapping paper of cover box',
            'Inside - Wrapping paper of cover box',
        ]);
    });

    it.each([
        ['base-board', 454, 367],
        ['base', 617.8, 530.8],
        ['liner', 297, 210],
        ['lid-board', 308, 601],
        ['lid', 372.6, 665.6],
        ['lid-liner', 292.6, 321.3],
    ])('cuts %s to the size in the file', (part, width, height) => {
        expect(sheet(part).width).toBeCloseTo(width, 1);
        expect(sheet(part).height).toBeCloseTo(height, 1);
    });

    it('creases the cover where the file does', () => {
        const top = sheet('lid-board').minY;
        const at = result.panels.filter((p) => p.part === 'lid-board' && p.hinge).map((p) => p.hinge!.a.y - top);
        [380.5, 299, 78.5].forEach((y, i) => expect(at[i]).toBeCloseTo(y, 2));
    });

    it('seats three magnets in the tray front and marks them on the flap', () => {
        const front = result.panels.find((p) => p.id === 'base-board-front')!;
        const board = sheet('base-board');
        const seats = front.holes!.map((h) => bounds([h]));
        expect(seats.map((b) => b.minX + b.width / 2 - board.minX).map((v) => Math.round(v * 10) / 10)).toEqual([103.5, 227, 350.5]);
        for (const b of seats) expect(b.minY + b.height / 2 - board.minY).toBeCloseTo(313.5, 1);
        const cover = sheet('lid-board');
        expect(result.panels.find((p) => p.id === 'lid-board-flap')!.slits!.map((s) => Math.round((s.a.x - cover.minX) * 10) / 10)).toEqual([27.5, 154, 280.5]);
    });

    it('has the same length of cuts and creases as the file', () => {
        expect(Math.abs(length(result.cutPath) - (2270.29 + 2420.83 + 1014 + 1854 + 1991.97 + 1227.8))).toBeLessThan(1);
        expect(Math.abs(result.creasePaths.reduce((t, d) => t + length(d), 0) - (1034 + 4504.55 + 900 + 4768.2 + 585.2))).toBeLessThan(1);
    });

    it('gives the board pieces to cut', () => {
        expect(result.chipboard?.map((c) => [c.width, c.height, c.quantity])).toEqual([
            [454, 367, 1],
            [308, 601, 1],
        ]);
    });

    it.each([[20, 20, 20], [60, 200, 20], [600, 400, 200]])('draws a %i × %i × %i box without broken panels', (l, w, d) => {
        for (const board of [1, 3]) {
            const r = generateDieline(box({ length: l, width: w, depth: d }, board));
            for (const p of r.panels) for (const q of p.polygon) expect(Number.isFinite(q.x + q.y)).toBe(true);
            const front = bounds([r.panels.find((p) => p.id === 'base-board-front')!.polygon]);
            for (const hole of r.panels.find((p) => p.id === 'base-board-front')!.holes!) {
                const b = bounds([hole]);
                expect(b.minX).toBeGreaterThan(front.minX);
                expect(b.minX + b.width).toBeLessThan(front.minX + front.width);
                expect(b.minY).toBeGreaterThan(front.minY);
                expect(b.minY + b.height).toBeLessThan(front.minY + front.height);
            }
        }
    });
});

describe('magnetic gift box in 3D', () => {
    const world = (params: BoxParams, p: number) => {
        const pieces = buildAssembly(params.style, generateDieline(params), p, params.rigid!.boardThickness);
        const piece = (key: string) => pieces.find((q) => q.key === key)!;
        /** Where a piece's outer faces are. */
        const part = (key: string) => foldedBounds(piece(key).result.panels, 1, piece(key).orientation).translate(new Vector3(...piece(key).position));
        /** Where one face of the cover is. */
        const face = (id: string) => {
            const { result: sheet, position } = piece('lid');
            const shape = foldShape(sheet.panels, 1);
            const points = sheet.panels.find((q) => q.id === id)!.polygon.map((q) => shape.place(id, q).point.add(new Vector3(...position)));
            return new Box3().setFromPoints(points);
        };
        return { pieces, part, face };
    };
    const high = (b: Box3) => b.max.y - b.min.y;

    for (const board of [1.5, 2, 3]) {
        it(`closes without a gap, with ${board} mm board`, () => {
            const { part } = world(box({}, board), 1);
            const [cover, tray] = [part('lid'), part('base')];
            expect(cover.min.y).toBeCloseTo(0, 2);
            // The top's board lies on the tray's rim (with the papers between them)…
            expect(cover.max.y - board - tray.max.y).toBeGreaterThan(0);
            expect(cover.max.y - board - tray.max.y).toBeLessThan(1);
            // …and the flap comes down to the bottom board.
            const flat = world(box({}, board), 1).pieces.find((q) => q.key === 'lid')!.result;
            const flap = bounds([flat.panels.find((q) => q.id === 'lid-flap')!.polygon]).height;
            expect(high(cover) - flap - board).toBeGreaterThanOrEqual(0);
            expect(high(cover) - flap - board).toBeLessThan(0.3);
            // The tray is inside the cover, front and back.
            expect(tray.max.z).toBeLessThan(cover.max.z - board + 0.01);
            expect(tray.min.z).toBeGreaterThan(cover.min.z + board - 0.01);
        });
    }

    it('opens the top about the spine until it leans back, the tray staying where it is', () => {
        const [open, upright, closed] = [0, 0.5, 1].map((p) => world(box(), p));
        expect(open.part('base')).toEqual(closed.part('base'));
        const back = closed.part('lid').min.z;
        // Half way the top stands about straight up on the spine; open it leans back past it.
        expect(Math.abs(upright.face('lid-top').min.z - back)).toBeLessThan(1);
        expect(Math.abs(upright.face('lid-top').max.z - back)).toBeLessThan(1);
        expect(open.face('lid-top').min.z).toBeLessThan(back - 80);
        expect(high(open.part('lid'))).toBeGreaterThan(270);
    });

    it('lays the inside papers on the cover at every step', () => {
        for (const p of [0, 0.4, 0.8, 1]) {
            const { pieces, part } = world(box(), p);
            expect(pieces.map((q) => q.key)).toEqual(['base', 'liner', 'lid', 'lid-liner-top', 'lid-liner-flap', 'lid-liner-spine']);
            const cover = part('lid');
            for (const key of ['lid-liner-top', 'lid-liner-flap', 'lid-liner-spine']) expect(cover.clone().expandByScalar(2.5).containsBox(part(key))).toBe(true);
        }
    });
});
