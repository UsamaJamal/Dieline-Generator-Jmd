import { Box3, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline, rigidSizes } from '../dieline';
import { buildAssembly, LID_LIFT_EXTRA, MAGNETIC_OPEN_DEG, type AssemblyPiece } from './assembly';
import { foldShape, foldedBounds } from './foldShape';
import { buildFoldTree, nodeFoldAngleDeg, type FoldNode } from './foldTree';

function worldBounds(piece: AssemblyPiece): Box3 {
    const local = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
    return local.applyMatrix4(new Matrix4().makeTranslation(new Vector3(...piece.position)));
}

function panelBounds(piece: AssemblyPiece, id: string): Box3 {
    const panel = piece.result.panels.find((q) => q.id === id)!;
    const shape = foldShape(piece.result.panels, piece.fold);
    const box = new Box3();
    for (const q of panel.polygon) {
        box.expandByPoint(shape.place(id, q).point.applyQuaternion(piece.orientation).add(new Vector3(...piece.position)));
    }
    return box;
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
    it('draws no line under the wrapped corners of the 36201102 sleeve, and leaves the other drawers as they are', () => {
        const drawer = (style: BoxParams['style']): BoxParams => ({ ...rigid, style, length: 100, width: 100, depth: 25, rigid: { boardThickness: 2, turnIn: 15, lidClearance: 1.5 } });
        const faces = (style: BoxParams['style']) => buildAssembly(style, generateDieline(drawer(style)), 1, 2).find((piece) => piece.key === 'sleeve')!.result.panels.filter((panel) => /^sleeve-face-/.test(panel.id));
        // Floor and top keep the line on their outside face only; the sides have none where they meet them.
        expect(faces('rigid-square-drawer').map((panel) => panel.wrappedEdges?.map((edge) => edge.outside))).toEqual([[true, true], [false, false], [true, true], [false]]);
        expect(faces('rigid-drawer').some((panel) => panel.wrappedEdges)).toBe(false);
    });

    it('lines the rigid boxes compared with Pacdora on their outside faces only, and leaves the others as they are', () => {
        const flags = (style: BoxParams['style'], length: number, width: number, depth: number) =>
            buildAssembly(style, generateDieline({ ...rigid, style, length, width, depth, rigid: { boardThickness: 2, turnIn: 15, lidClearance: 1.5 } }), 0.5, 2).map((piece) => !!piece.outsideLinesOnly);
        for (const [style, l, w, h] of [
            ['rigid-flip-top-luxury', 254, 200, 100],
            ['rigid-box-with-lid', 279, 189, 114],
            ['rigid-luxury-360090', 208.6, 158.6, 42],
            ['rigid-luxury-360151', 111.6, 107.6, 107.6],
            ['rigid-square-drawer', 100, 100, 25],
            ['rigid-book-handle', 184, 104, 42],
            ['rigid-lotion-flip-top', 184, 104, 42.15],
        ] as const) expect(new Set(flags(style, l, w, h)), style).toEqual(new Set([true]));
        expect(flags('rigid-drawer', 180, 120, 45)).not.toContain(true);
    });

    it('203010: the base folds up first, then the lid on its right stands up, folds and turns over the base', () => {
        // The order seen on Pacdora's 3D at 322 x 204 x 102 on 3 mm (docs/pacdora-reverse-engineering/lock-end-203010.md).
        const params: BoxParams = { style: 'lock-end', length: 322, width: 204, depth: 102, thickness: 3, unit: 'mm', construction: 'folding' };
        const at = (p: number) => buildAssembly(params.style, generateDieline(params), p, 3);
        for (const p of [0, 0.2, 0.4, 0.6, 0.8]) {
            const [base, lid] = at(p);
            expect(worldBounds(lid).min.x, `lid on the right at ${p}`).toBeGreaterThan(worldBounds(base).max.x);
        }
        expect(at(0.2)[0].fold).toBeGreaterThan(0);
        expect(at(0.4).map((piece) => piece.fold)).toEqual([1, 0]);
        expect(at(0.6)[1].fold).toBeGreaterThan(0);
        expect(at(0.8)[1].fold).toBe(1);
        const [base, lid] = at(1).map(worldBounds);
        expect(lid.min.x).toBeLessThan(base.min.x);
        expect(lid.max.x).toBeGreaterThan(base.max.x);
        expect(worldBounds(at(0.95)[1]).min.y).toBeGreaterThan(base.max.y);
    });

    // Read by eye on Pacdora's 3D at the slider's whole percents, 100.6 x 60.6 x 21.1 on 0.5 mm, 31 December 2026.
    it.each<[number, Record<string, number>]>([
        [0.1, { 'floor-left-back': 90, 'middle-left': 0, 'side-left': 0, 'tray-ear-left-back': 90, 'tray-lock-left-back': -90, 'tray-side-left': 0, 'tray-end-back': 0 }],
        [0.14, { 'middle-left': 45, 'side-left': 0, 'tray-side-left': 45 }],
        [0.19, { 'middle-left': 90, 'side-left': 0, 'tray-side-left': 90, 'tray-rim-left': 0, 'tray-inner-left': 0 }],
        [0.24, { 'side-left': 45, 'top-left': 0, 'tray-rim-left': 45, 'tray-inner-left': 45 }],
        [0.29, { 'side-left': 90, 'top-left': 0, 'tray-rim-left': 90, 'tray-inner-left': 90, 'tray-end-back': 0, 'tray-end-tab-back': 0 }],
        [0.34, { 'top-left': 45, 'glue-left': 90, 'tray-end-tab-back': -45, 'tray-end-back': 0 }],
        [0.38, { 'top-left': 72, 'tray-end-tab-back': -90, 'tray-end-back': 0 }],
        [0.43, { 'tray-end-back': 45, 'tray-end-rim-back': 0 }],
        [0.48, { 'tray-end-back': 90, 'tray-end-rim-back': 0 }],
        [0.52, { 'tray-end-rim-back': 45, 'tray-end-inner-back': 0 }],
        [0.57, { 'tray-end-rim-back': 90, 'tray-end-inner-back': 0 }],
        [0.62, { 'top-left': 90, 'window-left': 90, 'tray-end-inner-back': 45 }],
        [0.67, { 'window-left': 90, 'tray-end-inner-back': 90 }],
        [0.76, { 'window-left': 160 }],
        [0.81, { 'window-left': 180 }],
    ])('184130 folds as on the page at %d of the slider', (p, angles) => {
        const params: BoxParams = { style: 'rotating-gift', length: 100.6, width: 60.6, depth: 21.1, thickness: 0.5, unit: 'mm', construction: 'folding' };
        const pieces = buildAssembly(params.style, generateDieline(params), p, 0.5);
        for (const [id, seen] of Object.entries(angles)) {
            const piece = pieces.find(({ result }) => result.panels.some((panel) => panel.id === id))!, nodes: FoldNode[] = [];
            const walk = (list: FoldNode[]) => list.forEach((node) => { nodes.push(node); walk(node.children); });
            walk(buildFoldTree(piece.result.panels));
            const angle = nodeFoldAngleDeg(nodes.find((node) => node.panel.id === id)!, piece.fold);
            // Flat, upright or shut within 5 degrees; on its way, where the page was read by eye, within 25.
            expect(Math.abs(angle - seen), `${id}: ${angle}, on the page ${seen}`).toBeLessThan(seen % 90 === 0 ? 5 : 25);
        }
    });

    it.each([[100.6, 60.6, 21.1, 0.5], [100.6, 60.6, 21.1, 3], [40.6, 30.6, 15.6, 0.5], [400.6, 300.6, 100.1, 0.5], [420, 320, 150, 5]])('184130, %d x %d x %d on %d mm: the tray folds beside the box on the right, is lifted straight up, then slid across onto the middle wall', (length, width, depth, thickness) => {
        const params: BoxParams = { style: 'rotating-gift', length, width, depth, thickness, unit: 'mm', construction: 'folding' };
        const result = generateDieline(params), at = (p: number) => buildAssembly(params.style, result, p, thickness), tray = (p: number) => at(p)[1].position;
        for (const p of [0, 0.1, 0.2, 0.4, 0.6, 0.8, 0.9]) {
            const [box, piece] = at(p);
            expect(worldBounds(piece).min.x, `tray on the right at ${p}`).toBeGreaterThan(worldBounds(box).max.x);
        }
        // It lies still up to 0.8, goes up evenly to 0.905 and across evenly from there, without a drop at the end.
        const step = 2 / 21, end = tray(1);
        for (const p of [0, 0.3, 0.67, 0.76, 0.8]) expect(tray(p)).toEqual(tray(0));
        expect(tray(9 * step)[0]).toBeCloseTo(tray(0)[0], 6);
        expect(tray(9 * step)[1]).toBeCloseTo((tray(0)[1] + end[1]) / 2, 6);
        for (const p of [9.5 * step, 0.94, 0.97]) expect(tray(p)[1], `height at ${p}`).toBeCloseTo(end[1], 6);
        expect(tray(10 * step)[0]).toBeCloseTo((tray(0)[0] + end[0]) / 2, 6);
        const [outer, inner] = at(1).map(worldBounds), panel = Math.hypot(width / 2, depth) + 15;
        expect(outer.max.x - outer.min.x).toBeCloseTo(2 * panel, 0);
        expect((outer.min.x + outer.max.x) / 2).toBeCloseTo(0, 1);
        // On the middle wall, in the opening the two windows leave.
        expect((inner.min.x + inner.max.x) / 2).toBeCloseTo(0, 1);
        expect(inner.min.y).toBeGreaterThan(panel);
        expect(inner.max.x - inner.min.x).toBeLessThan(2 * (panel - 15 + thickness));
        // On its way it stays clear of the box.
        for (let p = 0.8; p <= 1; p += 0.01) {
            const [b, t] = at(p).map(worldBounds);
            if (t.min.x < b.max.x) expect(t.min.y, `at ${p}`).toBeGreaterThan(b.max.y);
        }
    });

    it('slides the 36201102 drawer one and a half lengths out to the right, evenly along the slider', () => {
        const params: BoxParams = { ...rigid, style: 'rigid-square-drawer', length: 100, width: 100, depth: 25, rigid: { boardThickness: 2, turnIn: 15, lidClearance: 1.5 } };
        const at = (p: number) => buildAssembly(params.style, generateDieline(params), p, 2).find((piece) => piece.key === 'drawer')!.position[0] - buildAssembly(params.style, generateDieline(params), 1, 2).find((piece) => piece.key === 'drawer')!.position[0];
        // Read on Pacdora at 100 x 100 x 25: 1.5 L fully open, about 32 mm at 0.77.
        expect(Math.abs(at(0) - 150)).toBeLessThan(2);
        expect(at(0.77)).toBeCloseTo(0.23 * at(0), 4);
        expect(at(0.5)).toBeCloseTo(at(0) / 2, 4);
    });

    it.each([42, 120])('361030, %d mm high: the inner lid lies down first, then the cover comes over, then its flap shuts on the front', (depth) => {
        // The order seen on Pacdora's 3D at every eighth of the slider (184 x 104 x 42, docs/pacdora-reverse-engineering/rigid-book-handle-361030.md).
        const params: BoxParams = { ...rigid, style: 'rigid-book-handle', length: 184, width: 104, depth, rigid: { boardThickness: 2, turnIn: 20 } };
        const at = (p: number) => {
            const pieces = buildAssembly(params.style, generateDieline(params), p, 2);
            const find = (key: string) => pieces.find((piece) => piece.key === key)!;
            const angle = (id: string) => find('lid').result.panels.find((panel) => panel.id === id)!.foldAngle;
            return { tray: worldBounds(find('base')), inner: worldBounds(find('interior-wrap')), cover: worldBounds(find('lid')), top: angle('lid-top'), flap: angle('lid-flap') };
        };
        const [open, laid, over, shut] = [0, 0.25, 0.7, 1].map(at);
        // Open: both lids stand up behind the tray, which stands still.
        expect([open.top, open.flap]).toEqual([0, 0]);
        expect(open.inner.max.y).toBeGreaterThan(open.tray.max.y + 90);
        expect([laid.top, laid.flap]).toEqual([0, 0]);
        expect(laid.inner.max.y).toBeLessThan(laid.tray.max.y + 1);
        expect([over.top, over.flap]).toEqual([90, 0]);
        expect([shut.top, shut.flap]).toEqual([90, 90]);
        for (const { tray } of [laid, over, shut]) expect(tray.min.distanceTo(open.tray.min)).toBeLessThan(1e-6);
        // Shut, the cover is round the tray: over its top, behind its back and before its front.
        expect(shut.cover.max.y).toBeGreaterThan(shut.tray.max.y);
        expect(shut.cover.max.z).toBeGreaterThan(shut.tray.max.z);
        expect(shut.cover.min.z).toBeLessThan(shut.tray.min.z);
    });

    it.each([['the default', 42.15], ['a high box, its wrap in two sheets', 120]])('36101108: the cover comes over with its flap turning down at the same time (%s)', (_name, depth) => {
        // The order seen on Pacdora's 3D (184 x 104 x 42.15, docs/pacdora-reverse-engineering/rigid-flip-top-lotion-36101108.md).
        const params: BoxParams = { ...rigid, style: 'rigid-lotion-flip-top', length: 184, width: 104, depth, rigid: { boardThickness: 2, turnIn: 20 } };
        const at = (p: number) => {
            const pieces = buildAssembly(params.style, generateDieline(params), p, 2);
            const find = (key: string) => pieces.find((piece) => piece.key === key)!;
            const angle = (id: string) => find('lid').result.panels.find((panel) => panel.id === id)!.foldAngle;
            return { tray: worldBounds(find('base')), floor: worldBounds(find('liner')), cover: worldBounds(find('lid')), top: angle('lid-top'), flap: angle('lid-flap') };
        };
        const [open, half, shut] = [0, 0.5, 1].map(at);
        expect([open, half, shut].map(({ top, flap }) => [top, flap])).toEqual([[0, 0], [45, 45], [90, 90]]);
        // The tray stands still, its paper on the floor inside it.
        expect(shut.tray.min.distanceTo(open.tray.min)).toBeLessThan(1e-6);
        expect(open.floor.max.y).toBeLessThan(open.tray.min.y + 6);
        expect(open.floor.min.x).toBeGreaterThan(open.tray.min.x);
        // Open, the cover stands up behind the tray with its flap in line; shut, it is round the tray.
        expect(open.cover.max.y).toBeGreaterThan(open.tray.max.y + 104 + depth - 5);
        expect(shut.cover.max.y).toBeGreaterThan(shut.tray.max.y);
        expect(shut.cover.max.y).toBeLessThan(shut.tray.max.y + 8);
        expect(shut.cover.max.z).toBeGreaterThan(shut.tray.max.z);
        expect(shut.cover.min.z).toBeLessThan(shut.tray.min.z);
    });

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
        // The back wall closes the positive X end. Open, the drawer has slid most of
        // the way out but stays engaged in the sleeve (g60 3D audit).
        expect(open[1].position[0] - closed[1].position[0]).toBeLessThan(-100);
        expect(worldBounds(open[1]).max.x).toBeGreaterThan(worldBounds(open[0]).min.x);
        expect(worldBounds(open[1]).min.x).toBeLessThan(worldBounds(open[0]).min.x);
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

    // 3D audit 2026-12-24 (group 65): ground contact and clip checks at the
    // Pacdora default sizes. Bounds are panel planes; a plate hangs one
    // board below its plane, so a resting box's lowest plane is `board`.
    it('150083 flip rectangle: lock strips and tabs do not fin above the lid', () => {
        const params: BoxParams = { style: 'flip-top-rectangle-150083', length: 150, width: 150, depth: 80, thickness: 0.5, unit: 'mm', construction: 'folding' };
        const result = generateDieline(params);
        const [closed] = buildAssembly(params.style, result, 1, 0.5);
        const b = worldBounds(closed);
        expect(b.min.y).toBeCloseTo(0.5, 3);
        // Lid top plane at depth + board; nothing stands above it.
        expect(b.max.y).toBeLessThanOrEqual(80.5 + 0.01);
        expect(closed.result.panels.some((p) => p.id.endsWith('-lockstrip'))).toBe(true);
        expect(closed.result.panels.some((p) => p.id.endsWith('-locktab'))).toBe(true);
        // The 2D dieline itself is untouched by the 3D split.
        expect(result.panels.some((p) => p.id.includes('lock'))).toBe(false);
        // Pacdora live mid: tray formed, lid tray upright behind it with
        // its return flaps already flat, not yet flipped over the tray.
        const [mid] = buildAssembly(params.style, result, 0.55, 0.5);
        expect(worldBounds(mid).max.y).toBeGreaterThan(200);
        expect(mid.result.panels.find((q) => q.id === 'lid-return-left')!.foldStage![1]).toBeLessThanOrEqual(0.55);
        expect(mid.result.panels.find((q) => q.id === 'lid')!.foldStage![0]).toBeGreaterThanOrEqual(0.55);
    });

    it('150040 FEFCO 0421: tray rests on its base, not floated on lock tab tips', () => {
        const params: BoxParams = { style: 'fefco-0421', length: 310, width: 203.5, depth: 62, thickness: 1.5, unit: 'mm', construction: 'corrugated' };
        const result = generateDieline(params);
        for (const progress of [0, 0.5, 1]) {
            const [piece] = buildAssembly(params.style, result, progress, 1.5);
            const b = worldBounds(piece);
            // Base plane on the table (board), lock tabs in their slots below it.
            expect(b.min.y).toBeGreaterThanOrEqual(1.5 - 0.01);
            if (progress === 1) {
                expect(b.max.y).toBeCloseTo(62 + 1.5, 1);
                expect(b.max.x - b.min.x).toBeCloseTo(203.5, 1);
            }
        }
        // Pacdora live mid: tray complete (doubled end walls down inside)
        // with the hinged lid still upright, closing only late.
        const [mid] = buildAssembly(params.style, result, 0.55, 1.5);
        expect(worldBounds(mid).max.y).toBeGreaterThan(250);
        expect(mid.result.panels.find((q) => q.id === 'inner-top')!.foldStage![1]).toBeLessThanOrEqual(0.6);
        expect(mid.result.panels.find((q) => q.id === 'lid')!.foldStage![0]).toBeGreaterThanOrEqual(0.8);
    });

    it('112060 christmas heart: never sinks below the table while folding', () => {
        const params: BoxParams = { style: 'christmas-heart-112060', length: 120, width: 120, depth: 120, thickness: 0.5, unit: 'mm', construction: 'folding' };
        const result = generateDieline(params);
        for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
            const [piece] = buildAssembly(params.style, result, progress, 0.5);
            expect(worldBounds(piece).min.y).toBeGreaterThanOrEqual(0.5 - 0.01);
        }
        const [closed] = buildAssembly(params.style, result, 1, 0.5);
        const b = worldBounds(closed);
        expect(b.max.x - b.min.x).toBeCloseTo(120, 1);
        // Hearts stand upright over the lid (120 wall + 45 heart).
        expect(b.max.y).toBeCloseTo(165.5, 1);
        // Pacdora live mid: tuck flaps already in, lid flaps and hearts
        // still upright on the tube walls.
        const [mid] = buildAssembly(params.style, result, 0.55, 0.5);
        const midBounds = worldBounds(mid);
        expect(midBounds.max.y).toBeGreaterThan(210);
        expect(midBounds.max.x - midBounds.min.x).toBeCloseTo(120, 1);
        expect(mid.result.panels.find((q) => q.id === 'tuck-side-1')!.foldStage![1]).toBeLessThanOrEqual(0.55);
        expect(mid.result.panels.find((q) => q.id === 'lid-front')!.foldStage![0]).toBeGreaterThanOrEqual(0.55);
    });

    it('360210 long sleeve drawer: drawer rests on the sleeve inner floor', () => {
        const params: BoxParams = {
            style: 'long-sleeve-drawer', length: 304, width: 84, depth: 84, thickness: 2, unit: 'mm',
            construction: 'rigid', rigid: { boardThickness: 2, turnIn: 30, lidClearance: 1 }, flapSizes: { standard: true },
        };
        const result = generateDieline(params);
        const closed = buildAssembly(params.style, result, 1, 2);
        const sleeve = worldBounds(closed.find((p) => p.key === 'sleeve')!);
        const drawer = worldBounds(closed.find((p) => p.key === 'drawer')!);
        expect(sleeve.min.y).toBeCloseTo(2, 3);
        // One board above the sleeve underside: on its inner floor, clear of
        // the sleeve top, centred across the sleeve.
        expect(drawer.min.y).toBeCloseTo(sleeve.min.y + 2, 3);
        expect(drawer.max.y).toBeLessThan(sleeve.max.y);
        expect((drawer.min.z + drawer.max.z) / 2).toBeCloseTo((sleeve.min.z + sleeve.max.z) / 2, 3);
        // Shut: 30 mm of drawer showing at the pull end, far ends flush.
        expect(drawer.min.x).toBeCloseTo(sleeve.min.x, 1);
        expect(drawer.max.x - sleeve.max.x).toBeCloseTo(30, 1);
        const open = buildAssembly(params.style, result, 0, 2);
        const openDrawer = worldBounds(open.find((p) => p.key === 'drawer')!);
        expect(openDrawer.min.x).toBeGreaterThan(sleeve.max.x - 80);
        expect(openDrawer.min.y).toBeCloseTo(drawer.min.y, 3);
        // Pacdora live mid: drawer half out of the sleeve mouth.
        const mid = buildAssembly(params.style, result, 0.55, 2);
        const midDrawer = worldBounds(mid.find((p) => p.key === 'drawer')!);
        const exposed = midDrawer.max.x - sleeve.max.x;
        expect(exposed).toBeGreaterThan(304 * 0.44);
        expect(exposed).toBeLessThan(304 * 0.56);
    });

    it('181220 polygonal lid: lid rests on the table while flat, caps the base shut', () => {
        const params: BoxParams = { style: 'polygonal-lid-181220', length: 60, width: 60, depth: 180, thickness: 0.5, unit: 'mm', construction: 'folding' };
        const result = generateDieline(params);
        for (const progress of [0, 0.5, 1]) {
            const pieces = buildAssembly(params.style, result, progress, 0.5);
            for (const piece of pieces) {
                expect(worldBounds(piece).min.y).toBeGreaterThanOrEqual(0.5 - 0.01);
            }
        }
        const closed = buildAssembly(params.style, result, 1, 0.5);
        const base = worldBounds(closed.find((p) => p.key === 'base')!);
        const lid = worldBounds(closed.find((p) => p.key === 'lid')!);
        expect(base.min.y).toBeCloseTo(0.5, 3);
        expect(lid.max.y).toBeCloseTo(base.max.y + 0.5, 1);
        expect(lid.min.y).toBeLessThan(base.max.y);
        expect(lid.max.x - lid.min.x).toBeGreaterThan(base.max.x - base.min.x);
        // Pacdora live mid: lid hovering above the base, centred over it,
        // not beside it on the table and not yet descended.
        const mid = buildAssembly(params.style, result, 0.55, 0.5);
        const midBase = worldBounds(mid.find((p) => p.key === 'base')!);
        const midLid = worldBounds(mid.find((p) => p.key === 'lid')!);
        expect(midLid.min.y).toBeGreaterThan(midBase.max.y);
        expect(Math.abs((midLid.min.x + midLid.max.x) / 2 - (midBase.min.x + midBase.max.x) / 2)).toBeLessThan(10);
    });
});

describe('3D audit g70: 151240 / 36601009 / 36101109 / 311030 / 188260', () => {
    const scaledBounds = (piece: AssemblyPiece) => {
        const local = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
        if (piece.scale) local.applyMatrix4(new Matrix4().makeScale(...piece.scale));
        return local.applyMatrix4(new Matrix4().makeTranslation(new Vector3(...piece.position)));
    };
    const gen = (params: BoxParams) => generateDieline(params);

    it('151240: halves lie side by side flat, then nest concentric one board apart', { timeout: 120_000 }, () => {
        const params: BoxParams = { style: 'four-sided-corner-flip-top', length: 120, width: 120, depth: 120, thickness: 0.5, unit: 'mm', construction: 'folding' };
        const result = gen(params);
        const open = buildAssembly(params.style, result, 0, 0.5).map(scaledBounds);
        // Flat halves do not overlap in x (neither hides the other).
        expect(open[0].max.x).toBeLessThan(open[1].min.x);
        const closed = buildAssembly(params.style, result, 1, 0.5);
        const [inner, outer] = closed.map(scaledBounds);
        // Nested: outer footprint one board beyond inner on every side, lids stacked.
        expect(outer.min.x).toBeCloseTo(inner.min.x - 0.5, 1);
        expect(outer.max.x).toBeCloseTo(inner.max.x + 0.5, 1);
        expect(outer.max.y).toBeCloseTo(inner.max.y + 0.5, 1);
        // Plain cube closed (Pacdora): tuck folds under the lid and the lid
        // wings are inside the nested walls, not bands down the faces.
        for (const piece of closed) {
            expect(piece.surface).toBe('main');
            expect(piece.result.panels.some((panel) => /-lid-wing/.test(panel.id))).toBe(false);
            expect(piece.result.panels.find((panel) => panel.id.endsWith('-tuck'))?.foldAngle).toBe(180);
        }
        expect(inner.min.y).toBeCloseTo(0.5, 1);
        // Mid: tray and lid upright side by side, not yet nested.
        const mid = buildAssembly(params.style, result, 0.55, 0.5).map(scaledBounds);
        expect(mid[0].max.x).toBeLessThan(mid[1].min.x);
        expect(mid[0].max.y).toBeGreaterThan(60);
    });

    it('36601009: telescope lid covers the base to the ground closed, lifts clear open', { timeout: 120_000 }, () => {
        const params: BoxParams = { style: 'lotion-lid-36601009', length: 180, width: 100, depth: 40, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 15, lidClearance: 1.4 } };
        const result = gen(params);
        const closed = buildAssembly(params.style, result, 1, 2);
        const base = scaledBounds(closed.find((p) => p.key === 'base')!);
        const lid = scaledBounds(closed.find((p) => p.key === 'lid')!);
        expect(lid.min.y).toBeCloseTo(0, 1);
        expect(lid.max.y).toBeCloseTo(base.max.y + 2, 0);
        expect(lid.min.x).toBeLessThan(base.min.x);
        expect(lid.max.z).toBeGreaterThan(base.max.z);
        const open = buildAssembly(params.style, result, 0, 2);
        expect(scaledBounds(open.find((p) => p.key === 'lid')!).min.y).toBeGreaterThan(base.max.y);
        // Mid: lid still lifted clear above the base (Pacdora live).
        const mid = buildAssembly(params.style, result, 0.55, 2);
        expect(scaledBounds(mid.find((p) => p.key === 'lid')!).min.y).toBeGreaterThan(base.max.y);
    });

    it('36101109: flap drops down the front closed, top leans back open', { timeout: 120_000 }, () => {
        const params: BoxParams = { style: 'rigid-flip-magnetic', length: 184, width: 130, depth: 40.15, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 30.3, lidDepth: 44.65, lidClearance: 1.5, magnet: true } };
        const result = gen(params);
        const closed = buildAssembly(params.style, result, 1, 2);
        const lid = scaledBounds(closed.find((p) => p.key === 'lid')!);
        const flapLiner = scaledBounds(closed.find((p) => p.key === 'lid-liner-flap')!);
        // Flap liner flat against the tray front (z ~65.5), part-way down.
        expect(flapLiner.min.z).toBeCloseTo(65.5, 0);
        expect(flapLiner.min.y).toBeGreaterThan(5);
        expect(flapLiner.max.y).toBeCloseTo(lid.max.y, 0);
        const open = buildAssembly(params.style, result, 0, 2);
        expect(scaledBounds(open.find((p) => p.key === 'lid')!).min.z).toBeLessThan(-100);
    });

    it('311030: stepped double divider, straps folded back not floating across', { timeout: 120_000 }, () => {
        const params: BoxParams = { style: 'divider-folds', length: 202, width: 154, depth: 52, thickness: 3, unit: 'mm', construction: 'corrugated' };
        const result = gen(params);
        const [piece] = buildAssembly(params.style, result, 1, 3);
        const b = scaledBounds(piece);
        const size = b.getSize(new Vector3());
        expect(size.x).toBeCloseTo(412, 0);
        expect(size.y).toBeCloseTo(53.5, 0);
        expect(size.z).toBeCloseTo(154, 0);
        expect(b.min.y).toBeCloseTo(1.5, 1);
        for (const id of ['strap-front', 'strap-back']) {
            expect(piece.result.panels.find((p) => p.id === id)?.foldAngle).toBe(180);
        }
        // Open H sheet rests on the table; at mid the bases stay level and
        // symmetric (V trough), neither hanging below the divider.
        const open = buildAssembly(params.style, result, 0, 3)[0];
        expect(scaledBounds(open).min.y).toBeCloseTo(1.5, 1);
        expect(scaledBounds(open).getSize(new Vector3()).x).toBeCloseTo(516, 0);
        const mid = buildAssembly(params.style, result, 0.55, 3)[0];
        const baseY = (id: string) => foldedBounds(mid.result.panels.filter((p) => p.id === id), 0.55, mid.orientation);
        expect(baseY('base-left').min.y).toBeCloseTo(baseY('base-right').min.y, 1);
        expect(baseY('base-left').max.y).toBeCloseTo(baseY('base-right').max.y, 1);
        expect(scaledBounds(mid).min.y).toBeCloseTo(1.5, 1);
    });

    it('188260: tall square lid shut on top, nothing under the table mid-fold', { timeout: 120_000 }, () => {
        const params: BoxParams = { style: 'square-lid-base', length: 120, width: 120, depth: 161, thickness: 0.5, unit: 'mm', construction: 'folding' };
        const result = gen(params);
        const closed = scaledBounds(buildAssembly(params.style, result, 1, 0.5)[0]);
        expect(closed.max.y).toBeCloseTo(161.5, 0);
        expect(closed.max.x - closed.min.x).toBeCloseTo(120, 0);
        for (const p of [0, 0.3, 0.55, 0.8, 1]) {
            expect(scaledBounds(buildAssembly(params.style, result, p, 0.5)[0]).min.y).toBeGreaterThanOrEqual(0);
        }
    });
});

describe('3D audit g55', () => {
    // 3D audit g55: the five Pacdora boxes at their catalogue defaults.
    const g55: [string, BoxParams][] = [
        ['36021001', { style: 'drawer-gift-36021001', length: 185, width: 133, depth: 100, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 25, lidClearance: 2 } }],
        ['36011001', { style: 'rigid-open-gift', length: 184, width: 104, depth: 42, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 15 }, rigidCoreProfile: 36011001, flapSizes: { standard: true } }],
        ['36601008', { style: 'rigid-lid-base', length: 180, width: 120, depth: 55, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 15, lidClearance: 1.4 }, rigidCoreProfile: 36601008 }],
        ['36018007', { style: 'rigid-shoulder', length: 230, width: 220, depth: 60, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 20, lidDepth: 25, shoulderHeight: 23 }, rigidCoreProfile: 36018007 }],
        ['156200', { style: 'flip-top-handle', length: 305, width: 205.5, depth: 100.5, thickness: 1.5, unit: 'mm', construction: 'corrugated' }],
    ];
    const g55Assembly = (index: number, progress: number) => {
        const [, params] = g55[index];
        return buildAssembly(params.style, generateDieline(params), progress, params.thickness);
    };

    it('36021001 rests on the ground and hides the wrap seam/side flaps', () => {
        for (const progress of [1, 0]) {
            const pieces = g55Assembly(0, progress);
            const caseWrap = pieces.find((p) => p.key === 'case')!;
            expect(worldBounds(caseWrap).min.y).toBeCloseTo(0, 1);
            for (const piece of pieces) {
                expect(piece.result.panels.some((panel) => /-(turnin|side-flap-\d+)$/.test(panel.id))).toBe(false);
            }
        }
        // Closed the drawer stands proud of the case mouth; open it slides out.
        const closed = g55Assembly(0, 1);
        const open = g55Assembly(0, 0);
        const drawerX = (pieces: AssemblyPiece[]) => worldBounds(pieces.find((p) => p.key === 'drawer')!).min.x;
        const caseX = worldBounds(closed.find((p) => p.key === 'case')!).min.x;
        expect(drawerX(closed)).toBeLessThan(caseX - 25);
        expect(drawerX(open)).toBeLessThan(drawerX(closed) - 100);
        // Pacdora live: mid-slider the drawer is already slid out; it
        // slides back in only over the last part of the travel.
        expect(drawerX(g55Assembly(0, 0.55))).toBeCloseTo(drawerX(open), 6);
        const slidingIn = drawerX(g55Assembly(0, 0.85));
        expect(slidingIn).toBeGreaterThan(drawerX(open));
        expect(slidingIn).toBeLessThan(drawerX(closed));
    });

    it('36011001 peaked flap lies over the tray front and swings open', () => {
        const closed = g55Assembly(1, 1);
        const tray = worldBounds(closed[0]);
        const cover = worldBounds(closed[1]);
        expect(cover.max.z).toBeGreaterThan(tray.max.z);
        expect(cover.max.y).toBeGreaterThan(tray.max.y);
        expect(worldBounds(g55Assembly(1, 0)[1]).max.y).toBeGreaterThan(cover.max.y + 100);
        // Pointed flap form: straight shoulders, centre point 21 mm lower,
        // with the magnet circle in it; not a flat-clamped rectangle.
        const flap = closed[1].result.panels.find((panel) => panel.id === 'lid-flap')!;
        const ys = flap.polygon.map((q) => q.y);
        const tip = flap.polygon[ys.indexOf(Math.min(...ys))];
        expect(tip.x).toBeCloseTo((flap.polygon[0].x + flap.polygon[4].x) / 2, 6);
        expect(flap.polygon[1].y - tip.y).toBeCloseTo(21, 6);
        expect(flap.polygon[3].y).toBeCloseTo(flap.polygon[1].y, 6);
        expect(flap.holes).toHaveLength(1);
        const magnet = flap.holes![0];
        expect(Math.max(...magnet.map((q) => q.x)) - Math.min(...magnet.map((q) => q.x))).toBeCloseTo(15, 6);
        expect((Math.min(...magnet.map((q) => q.x)) + Math.max(...magnet.map((q) => q.x))) / 2).toBeCloseTo(tip.x, 6);
        // Magnet closure timing: flap is let go at mid, folds down only
        // at the very end of closing; closed, its pointed edge is seamed
        // on the tray front, point below the shoulders.
        const flapAngle = (progress: number) =>
            g55Assembly(1, progress)[1].result.panels.find((panel) => panel.id === 'lid-flap')!.foldAngle;
        expect(flapAngle(1)).toBe(90);
        expect(flapAngle(0.55)).toBe(45);
        expect(flapAngle(0)).toBe(45);
        expect(closed[1].seam).toHaveLength(3);
        expect(closed[1].seam![1][1]).toBeLessThan(closed[1].seam![0][1] - 20);
        expect(closed[1].seam![1][2]).toBeGreaterThan(tray.max.z);
        expect(g55Assembly(1, 0.55)[1].seam).toBeUndefined();
    });

    it('36601008 full-depth lid closes to the ground over the base', () => {
        const closed = g55Assembly(2, 1);
        const base = worldBounds(closed[0]);
        const lid = worldBounds(closed[1]);
        expect(lid.min.y).toBeCloseTo(0, 1);
        expect(lid.max.y).toBeCloseTo(base.max.y + 2, 1);
        expect(worldBounds(g55Assembly(2, 0)[1]).min.y).toBeGreaterThan(base.max.y);
        // Pacdora live: at mid-slider the lid has lifted off clear above
        // the base; it descends only in the last part of the travel.
        expect(worldBounds(g55Assembly(2, 0.55)[1]).min.y).toBeGreaterThan(base.max.y);
        const descending = worldBounds(g55Assembly(2, 0.85)[1]).min.y;
        expect(descending).toBeGreaterThan(lid.min.y);
        expect(descending).toBeLessThan(base.max.y);
        // The generic lid-and-base (no 36601008 profile) is unchanged:
        // mid-slider its lid still overlaps the base.
        const generic = generateDieline(rigid);
        const genericBase = worldBounds(buildAssembly('rigid-lid-base', generic, 1, 2)[0]);
        expect(worldBounds(buildAssembly('rigid-lid-base', generic, 0.55, 2)[1]).min.y).toBeLessThan(genericBase.max.y);
    });

    it('36018007 closed is plain: lid rim flush on the base top, chamfered frame concealed inside', () => {
        // Pacdora live (recheck 2026-12-26): closed, no frame band shows
        // between base and lid — the chamfered interior frame is visible
        // only while the lid is lifted (mid-slider). The band (23) is the
        // lid depth (25) less its board, so the rim meets the base top.
        const closed = g55Assembly(3, 1);
        const base = worldBounds(closed[0]);
        const lid = worldBounds(closed[3]);
        expect(base.min.y).toBeCloseTo(0, 1);
        expect(lid.min.y - base.max.y).toBeCloseTo(0, 1);
        for (const sleeve of [closed[1], closed[2]]) {
            const frame = worldBounds(sleeve);
            // The frame rises past the base top into the lid, inset from
            // both trays, so base and lid walls conceal it (chamfers too)
            // for its whole height above the base rim.
            expect(frame.max.y).toBeGreaterThan(base.max.y);
            expect(frame.max.y).toBeLessThan(lid.max.y);
            expect(frame.min.x).toBeGreaterThan(base.min.x);
            expect(frame.max.x).toBeLessThan(base.max.x);
            expect(frame.min.z).toBeGreaterThan(base.min.z);
            expect(frame.max.z).toBeLessThan(base.max.z);
            // Both corner faces are diagonal: each spans a board in both
            // plan axes, where a square corner would span one axis only.
            for (const id of [`${sleeve.key}-chamfer-corner`, `${sleeve.key}-chamfer-end`]) {
                const chamfer = panelBounds(sleeve, id);
                expect(chamfer.max.x - chamfer.min.x).toBeCloseTo(2, 1);
                expect(chamfer.max.z - chamfer.min.z).toBeCloseTo(2, 1);
                expect(chamfer.max.y - chamfer.min.y).toBeCloseTo(83, 1);
            }
            // The walls stop a board short of each corner for the chamfer.
            const long = panelBounds(sleeve, `${sleeve.key}-long`);
            expect(long.max.x - long.min.x).toBeLessThan(frame.max.x - frame.min.x);
        }
        // Mid-slider the lid is lifted clear of the frame top, so the
        // chamfered frame shows above the base rim there — and only there.
        const mid = g55Assembly(3, 0.5);
        expect(worldBounds(mid[3]).min.y).toBeGreaterThan(worldBounds(mid[1]).max.y);
        expect(worldBounds(mid[1]).max.y).toBeGreaterThan(base.max.y);
        expect(worldBounds(g55Assembly(3, 0)[3]).min.y).toBeGreaterThan(lid.max.y);
    });

    it('156200 closes with the handle concealed inside, under the lid', () => {
        // Pacdora live: the handle folds flat inside the box; nothing
        // stands above the lid front when closed.
        const [piece] = g55Assembly(4, 1);
        const box = worldBounds(piece);
        expect(box.min.y).toBeCloseTo(0.75, 1);
        expect(box.max.y).toBeCloseTo(104.3, 1);
        expect(box.max.x - box.min.x).toBeCloseTo(305, 0);
        const handle = panelBounds(piece, 'handle');
        const lidFront = panelBounds(piece, 'lid-front');
        // Flat at its hinge height, wholly inside the lid front and
        // below the lid top.
        expect(handle.max.y - handle.min.y).toBeCloseTo(0, 1);
        expect(handle.max.y).toBeLessThan(box.max.y);
        expect(handle.max.z).toBeLessThan(lidFront.max.z);
        expect(handle.min.z).toBeGreaterThan(box.min.z);
    });
});
