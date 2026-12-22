import { Box3, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline, rigidSizes } from '../dieline';
import { buildAssembly, LID_LIFT_EXTRA, MAGNETIC_OPEN_DEG, type AssemblyPiece } from './assembly';
import { foldedBounds } from './foldShape';

function worldBounds(piece: AssemblyPiece): Box3 {
    const local = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
    return local.applyMatrix4(new Matrix4().makeTranslation(new Vector3(...piece.position)));
}

const rigid: BoxParams = {
    style: 'rigid-lid-base',
    length: 200,
    width: 150,
    depth: 60,
    thickness: 2,
    unit: 'mm',
    construction: 'rigid',
    rigid: { boardThickness: 2, turnIn: 18, lidDepth: 30, lidClearance: 1.5 },
};

describe('3D assembly', () => {
    it('folds the FEFCO 0300 trays and places the larger lid over the base', () => {
        const params: BoxParams = { style: 'fefco-0300', length: 300, width: 200, depth: 60, thickness: 1, unit: 'mm', construction: 'folding' };
        const result = generateDieline(params);
        const flat = buildAssembly(params.style, result, 0, params.thickness);
        const closed = buildAssembly(params.style, result, 1, params.thickness);
        expect(flat.map((piece) => piece.key)).toEqual(['base', 'lid']);
        expect(flat.map((piece) => piece.fold)).toEqual([0, 0]);
        expect(closed.map((piece) => piece.fold)).toEqual([1, 1]);
        const base = worldBounds(closed[0]);
        const lid = worldBounds(closed[1]);
        expect(lid.min.x).toBeLessThan(base.min.x);
        expect(lid.max.x).toBeGreaterThan(base.max.x);
        expect(lid.min.z).toBeLessThan(base.min.z);
        expect(lid.max.z).toBeGreaterThan(base.max.z);
        expect(lid.max.y).toBeCloseTo(base.max.y + 0.05, 3);
        expect(lid.min.y).toBeLessThan(base.max.y);
    });
    it('folding boxes are one centred piece standing on the ground', () => {
        const result = generateDieline({
            style: 'mailer',
            length: 220,
            width: 160,
            depth: 70,
            thickness: 1.5,
            unit: 'mm',
            construction: 'corrugated',
        });
        const [piece, ...rest] = buildAssembly('mailer', result, 1, 1.5);
        expect(rest).toHaveLength(0);
        const b = worldBounds(piece);
        // Centerline foldPlane puts the neutral plane at thickness / 2 so the outer bottom sits at y = 0.
        expect(b.min.y).toBeCloseTo(0.75, 3);
        expect((b.min.x + b.max.x) / 2).toBeCloseTo(0, 3);
        expect((b.min.z + b.max.z) / 2).toBeCloseTo(0, 3);
    });

    it('closes the rigid lid over the base and lifts it when opened', () => {
        const result = generateDieline(rigid);
        const s = rigidSizes(rigid);
        const closed = buildAssembly('rigid-lid-base', result, 1, s.board);
        expect(closed.map((p) => p.key)).toEqual(['base', 'lid']);

        const base = worldBounds(closed[0]);
        const lid = worldBounds(closed[1]);

        // Full-depth lid: round the base, its top board on the base's walls, down to the ground.
        expect(lid.min.x).toBeLessThan(base.min.x);
        expect(lid.max.z).toBeGreaterThan(base.max.z);
        expect(lid.max.y).toBeCloseTo(base.max.y + s.board, 3);
        expect(lid.min.y).toBeCloseTo(base.min.y, 3);
        // Inside the lid's board there is room for the wrapped base.
        expect(lid.max.x - lid.min.x - 2 * s.board).toBeGreaterThan(base.max.x - base.min.x);

        // A rigid box is always put together: opening only lifts the lid clear.
        const open = buildAssembly('rigid-lid-base', result, 0, s.board);
        expect(open.map((p) => p.fold)).toEqual([1, 1]);
        expect(open[0].position).toEqual(closed[0].position);
        expect(worldBounds(open[1]).min.y - lid.min.y).toBeCloseTo(lid.max.y - lid.min.y + LID_LIFT_EXTRA, 3);
    });

    it('slides the drawer and its liner through the open end of the sleeve (−X)', () => {
        const result = generateDieline({ ...rigid, style: 'rigid-drawer' });
        const closed = buildAssembly('rigid-drawer', result, 1, 2);
        const open = buildAssembly('rigid-drawer', result, 0, 2);
        expect(closed.map((p) => p.key)).toEqual(['sleeve', 'drawer', 'liner']);
        // The sleeve stays put; drawer and liner move together, along X only.
        expect(open[0].position).toEqual(closed[0].position);
        // The back wall closes the positive X end. The open drawer clears the mouth.
        expect(open[1].position[0] - closed[1].position[0]).toBeLessThan(-100);
        expect(worldBounds(open[1]).max.x).toBeLessThan(worldBounds(open[0]).min.x);
        expect(open[2].position[0] - closed[2].position[0]).toBeCloseTo(open[1].position[0] - closed[1].position[0], 6);
        expect(open[1].position[2]).toBeCloseTo(closed[1].position[2], 6);
        // Closed, the drawer is inside the sleeve (sides, floor and top).
        const sleeve = worldBounds(closed[0]);
        const drawer = worldBounds(closed[1]);
        expect(drawer.min.y).toBeGreaterThan(sleeve.min.y);
        expect(drawer.max.y).toBeLessThan(sleeve.max.y);
        expect(drawer.min.z).toBeGreaterThan(sleeve.min.z);
        expect(drawer.max.z).toBeLessThan(sleeve.max.z);
    });

    it('stands the two neck pieces on the base floor and shows a band of neck under the lid', () => {
        const result = generateDieline({ ...rigid, style: 'rigid-shoulder', rigid: { ...rigid.rigid!, shoulderHeight: 18 } });
        const pieces = buildAssembly('rigid-shoulder', result, 1, 2);
        expect(pieces.map((p) => p.key)).toEqual(['base', 'sleeve-a', 'sleeve-b', 'lid']);
        // The parts are designed together on one sheet: every piece is painted from it.
        expect(pieces.map((p) => p.surface)).toEqual(['main', 'main', 'main', 'main']);
        expect(pieces[0].result.overallSize).toEqual(result.overallSize);
        const base = worldBounds(pieces[0]);
        const neckA = worldBounds(pieces[1]);
        const neckB = worldBounds(pieces[2]);
        const lid = worldBounds(pieces[3]);
        // On the base floor (its inner face at y = board), inside the base walls, rising above them.
        for (const neck of [neckA, neckB]) {
            expect(neck.min.y).toBeCloseTo(2, 1);
            expect(neck.min.x).toBeGreaterThan(base.min.x);
            expect(neck.max.x).toBeLessThan(base.max.x);
            expect(neck.max.y).toBeGreaterThan(base.max.y);
        }
        // The lid covers the neck's top and leaves the set band of neck showing above the base.
        expect(lid.max.y).toBeGreaterThan(neckA.max.y);
        expect(lid.min.y - base.max.y).toBeCloseTo(18, 1);
        expect(lid.min.x).toBeLessThan(neckA.min.x);
        // Opening lifts the lid.
        expect(worldBounds(buildAssembly('rigid-shoulder', result, 0, 2)[3]).min.y).toBeGreaterThan(lid.min.y + 18);
    });

    it('wraps the book cover under, beside and over the tray, and opens only the front cover', () => {
        const result = generateDieline({ ...rigid, style: 'rigid-book' });
        const closed = buildAssembly('rigid-book', result, 1, 2);
        const open = buildAssembly('rigid-book', result, 0, 2);
        expect(closed.map((p) => p.key)).toEqual(['base', 'liner', 'lid']);
        const tray = worldBounds(closed[0]);
        const cover = worldBounds(closed[2]);
        // Bounds are board surfaces: the back board (0..2 mm) lies on the ground, its inner face at
        // 2 mm; the tray's outer bottom stands on it (its floor board 2..4 mm).
        expect(cover.min.y).toBeCloseTo(2, 1);
        expect(tray.min.y).toBeCloseTo(4, 1);
        expect(cover.max.y).toBeGreaterThan(tray.max.y);
        expect(cover.max.y - tray.max.y).toBeLessThan(5);
        // The tray sits within the cover's footprint.
        expect(tray.min.x).toBeGreaterThan(cover.min.x - 0.01);
        expect(tray.max.x).toBeLessThan(cover.max.x + 0.01);
        // Open: the tray stays, the front cover swings up well above the box.
        expect(open[0].position).toEqual(closed[0].position);
        expect(worldBounds(open[2]).max.y).toBeGreaterThan(cover.max.y + 100);
        expect(open[2].result.panels.find((p) => p.id === 'lid-spine')?.foldAngle).toBe(90);
    });

    it('swings the magnetic lid open on its hinge', () => {
        const result = generateDieline({ ...rigid, style: 'rigid-magnetic' });
        const magClosed = buildAssembly('rigid-magnetic', result, 1, 2);
        const magOpen = buildAssembly('rigid-magnetic', result, 0, 2);
        const closedLid = magClosed.find((p) => p.key === 'lid')!;
        const openLid = magOpen.find((p) => p.key === 'lid')!;
        expect(openLid.position).toEqual(closedLid.position);
        expect(magOpen.find((p) => p.key === 'base')?.position).toEqual(magClosed.find((p) => p.key === 'base')?.position);
        expect(closedLid.result.panels.find((p) => p.id === 'lid-bottom')?.parentId).toBeUndefined();
        expect(closedLid.result.panels.find((p) => p.id === 'lid-back')?.parentId).toBe('lid-bottom');
        expect(closedLid.result.panels.find((p) => p.id === 'lid-top')?.foldAngle).toBe(90);
        expect(openLid.result.panels.find((p) => p.id === 'lid-top')?.foldAngle).toBe(90 - MAGNETIC_OPEN_DEG);
    });
});
