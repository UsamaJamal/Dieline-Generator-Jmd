import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import products from '../../fixtures/products.json';
import type { BoxParams, Panel } from '../../types/design';
import { generateDieline, rigidSizes, withBoard } from '../dieline';
import { buildAssembly, type AssemblyPiece } from './assembly';
import { buildFoldTree, panelMatrices, toWorld } from './foldTree';
import { panelLayers } from './layers';
import { PAPER_MM, rigidPlate, SINK_MM } from './rigidSkin';

/** The space a closed piece's plates take up, boards and paper, in the world. */
function solid(piece: AssemblyPiece, board: number, only: (panel: Panel) => boolean = () => true): Box3 {
    const panels = piece.result.panels;
    const matrices = panelMatrices(buildFoldTree(panels), piece.fold);
    const layers = panelLayers(panels);
    const box = new Box3();
    for (const panel of panels.filter(only)) {
        // Mirror FoldedBox's printed drawer floor and wrap paper offsets.
        const plate = rigidPlate(panel, piece.skin!, board, layers.get(panel.id) ?? 0, 1);
        const corner = panel.id.startsWith('drawer-flap-');
        const paper = piece.skin === 'standing' && (corner || /^drawer-(top|bottom|left|right)-(gap|tab|tip)$/.test(panel.id));
        const { at, thickness } = panel.wrapFloorDepth !== undefined ? { at: 0, thickness: panel.wrapFloorDepth }
            : paper ? { ...plate, at: corner ? 0.01 : -0.01 } : plate;
        for (const y of [at, at + thickness]) {
            for (const q of panel.polygon) {
                const point = toWorld(q)
                    .add(new Vector3(0, y, 0))
                    .applyMatrix4(matrices.get(panel.id)!);
                if (piece.scale) point.multiply(new Vector3(...piece.scale));
                box.expandByPoint(point.applyQuaternion(piece.orientation).add(new Vector3(...piece.position)));
            }
        }
    }
    return box;
}

const seeded = (slug: string) => (products as unknown as { slug: string; params: BoxParams }[]).find((p) => p.slug === slug)!.params;

function closed(slug: string, board: number) {
    const params = { ...seeded(slug), ...withBoard(seeded(slug), board) } as BoxParams;
    const pieces = buildAssembly(params.style, generateDieline(params), 1, board);
    const outside = new Box3();
    for (const piece of pieces) outside.union(solid(piece, board));
    const size = outside.getSize(new Vector3());
    const part = (key: string) => solid(pieces.find((p) => p.key === key)!, board);
    return { params, pieces, size: [size.x, size.z, size.y], outside, part };
}

const near = (got: number[], want: number[]) => got.forEach((v, i) => expect(v).toBeCloseTo(want[i], 1));

describe('outside size of a closed rigid box in 3D', () => {
    for (const b of [1.5, 2, 2.5, 3]) {
        it(`counts each ${b} mm board once`, () => {
            const lidBase = closed('rigid-lid-base', b);
            const lid = rigidSizes(lidBase.params).lid;
            // Both wraps are cut 0.15 mm longer than their boards and 1.3 mm higher than the walls, the lid on top.
            near(lidBase.size, [lid.length + 0.15, lid.width + 0.15, lidBase.params.depth + b + 1.3]);

            const magnetic = closed('rigid-magnetic', b);
            // Six-part magnetic DXF wrap, not the old three-board cover.
            // Side double creases are 2.4 mm each. The bottom is 0.3 mm wider than the top.
            const { base } = rigidSizes(magnetic.params);
            near(magnetic.size, [base.length + 6.6 + 2 * 2.4, base.width + 5.8, base.height + 5.55]);
            expect(magnetic.part('base').min.y).toBeCloseTo(b + 0.05, 5);
            expect(magnetic.part('base').max.y).toBeLessThan(magnetic.part('li-top').min.y);
            expect(magnetic.part('base').max.z).toBeLessThan(magnetic.part('li-front').min.z);
            expect(magnetic.part('base').min.z).toBeGreaterThan(magnetic.part('li-back').max.z);
            const tray = magnetic.pieces.find((p) => p.key === 'base')!;
            expect(tray.result.panels.find((p) => p.id === 'drawer-top-tab')?.side).toBe('inside');

            const drawer = closed('rigid-drawer', b);
            const { length: L, width: W, depth: D } = drawer.params;
            // Printed tray allowances are 0.7 mm across the base and 0.3 mm on the walls.
            // Closed sleeve allows 0.3 mm play per side and one board of recess at the mouth.
            near(drawer.size, [L + 0.7 + 2 * b + 0.3, W + 0.7 + 2 * b + 0.6, D + 0.3 + 2 * b + 0.6]);
            expect(drawer.part('drawer').max.x).toBeLessThan(drawer.part('sleeve').max.x - b);

            const shoulder = closed('rigid-shoulder', b);
            near(shoulder.size.slice(0, 2), [shoulder.params.length + 2 * b + 0.7, shoulder.params.width + 2 * b + 0.7]);

            const book = closed('rigid-book', b);
            const s = rigidSizes(book.params);
            // Two covers and the tray's floor; the spine stands behind the cover boards.
            near(book.size, [s.lid.length, s.lid.width + b, book.params.depth + 3 * b]);

            for (const box of [lidBase, magnetic, drawer, shoulder, book]) expect(box.outside.min.y).toBeCloseTo(0, 1);
        });
    }

    it('grows with the board: 3 mm instead of 2 mm', () => {
        const [a, b] = [closed('rigid-magnetic', 2).size, closed('rigid-magnetic', 3).size];
        near([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [2, 2, 1]);
    });

    it('keeps the pieces inside one another', () => {
        for (const b of [1.5, 3]) {
            const drawer = closed('rigid-drawer', b);
            const boards = (key: string) => solid(drawer.pieces.find((p) => p.key === key)!, b, (p) => p.side === 'outside');
            const [tray, sleeve] = [boards('drawer'), boards('sleeve')];
            expect(tray.min.y).toBeGreaterThan(sleeve.min.y + b);
            expect(tray.max.y).toBeLessThan(sleeve.max.y - b);
            expect(tray.min.z).toBeGreaterThan(sleeve.min.z + b);

            const lidBase = closed('rigid-lid-base', b);
            expect(lidBase.part('base').max.x).toBeLessThan(lidBase.part('lid').max.x - b);
            expect(lidBase.part('base').max.y).toBeLessThanOrEqual(lidBase.part('lid').max.y - b + 0.01);

            const shoulder = closed('rigid-shoulder', b);
            expect(shoulder.part('sleeve-a').max.x).toBeLessThan(shoulder.part('base').max.x - b + 0.01);
        }
    });
});

describe('rigidPlate', () => {
    const wall = { side: 'outside', foldAngle: 90, parentId: 'floor' } as const;
    const turnIn = { side: 'inside', foldAngle: 180, parentId: 'wall' } as const;

    it('puts the board inside a sheet drawn to the outside, and the turn-in on its inner face', () => {
        expect(rigidPlate(wall, 'outside', 2, 0, 1)).toEqual({ thickness: 2, at: 0 });
        // Face down: its own inside normal points back out, so further in is negative.
        expect(rigidPlate(turnIn, 'outside', 2, 0, 1)).toEqual({ thickness: PAPER_MM, at: SINK_MM - 2 - PAPER_MM });
        expect(rigidPlate(turnIn, 'outside', 2, 0, 0).at).toBe(0);
    });

    it('puts the board outside a sheet drawn to the inside', () => {
        expect(rigidPlate(wall, 'inside', 2, 0, 1)).toEqual({ thickness: 2, at: -2 });
        expect(rigidPlate(turnIn, 'inside', 2, 0, 1)).toEqual({ thickness: PAPER_MM, at: SINK_MM - PAPER_MM });
    });
});
