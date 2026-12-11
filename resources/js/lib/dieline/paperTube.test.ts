import { Box3, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { buildAssembly, TUBE_STEPS, type AssemblyPiece } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { foldShape } from '../three/foldShape';
import { isoDrawing } from '../three/thumbnail';
import { generateDieline, hasWidth, sizeText } from './index';
import { tubeSizes } from './styles/tube';

/** The Paper Tube Box product: 80 mm inside, 150 mm high, 1.5 mm chipboard. */
const PARAMS: BoxParams = {
    style: 'rigid-tube',
    length: 80,
    width: 80,
    depth: 150,
    thickness: 1.5,
    unit: 'mm',
    construction: 'rigid',
    rigid: { boardThickness: 1.5, turnIn: 10, lidDepth: 40, lidClearance: 0.5 },
};
const BOARD = 1.5;

const size = (pts: { x: number; y: number }[]) => {
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
};

/** World position of a sheet point of one assembly piece. */
function at(piece: AssemblyPiece, id: string, p: { x: number; y: number }) {
    return foldShape(piece.result.panels, piece.fold)
        .place(id, p)
        .point.applyQuaternion(piece.orientation)
        .add(new Vector3(...piece.position));
}

describe('paper tube dieline', () => {
    const result = generateDieline(PARAMS);
    const s = tubeSizes(PARAMS);
    const panel = (id: string) => result.panels.find((p) => p.id === id)!;

    it('is sized by its diameter and height: no width', () => {
        expect(hasWidth(PARAMS)).toBe(false);
        expect(sizeText(PARAMS)).toBe('Ø80 × 150 mm');
        expect(generateDieline({ ...PARAMS, width: 200 }).overallSize).toEqual(result.overallSize);
    });

    it('has the four printed sheets of a real tube: outer tube, inner tube, two caps', () => {
        expect(result.parts).toEqual(['tube', 'neck', 'lid-cap', 'base-cap']);
        expect(result.sheetLabels?.map((l) => l.text)).toEqual(['OUTER TUBE', 'INNER TUBE (NECK)', 'LID CAP', 'BASE CAP']);
    });

    it('wraps go once round their tubes (π × diameter) plus the overlap', () => {
        // Inner tube: 80 inside + 2 boards; outer tube: that + the slip fit + 2 boards.
        expect(2 * s.neck).toBeCloseTo(83, 6);
        expect(2 * s.outer).toBeCloseTo(86.5, 6);
        expect(size(panel('neck').polygon).w).toBeCloseTo(Math.PI * 83, 1);
        expect(size(panel('tube-lid').polygon).w).toBeCloseTo(Math.PI * 86.5, 1);
        expect(size(panel('tube-base').polygon).w).toBeCloseTo(Math.PI * 86.5, 1);
        for (const id of ['tube-lid-glue', 'tube-base-glue', 'neck-glue']) expect(size(panel(id).polygon).w).toBeCloseTo(8, 6);
    });

    it('stacks curled edge, lid, body, curled edge, with a cut (not a crease) between lid and body', () => {
        expect(size(panel('tube-lid').polygon).h).toBeCloseTo(40, 2);
        expect(size(panel('tube-lid-edge').polygon).h).toBeCloseTo(10, 2);
        expect(size(panel('tube-base-edge').polygon).h).toBeCloseTo(10, 2);
        const seam = Math.max(...panel('tube-lid').polygon.map((p) => p.y));
        expect(Math.min(...panel('tube-base').polygon.map((p) => p.y))).toBeCloseTo(seam, 6);
        // Every crease: [M, x1, y1, L, x2, y2] with the two ends at the same height at the seam.
        const flatAtSeam = result.creasePaths.filter((d) => {
            const [, y1, , y2] = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
            return Math.abs(y1 - seam) < 0.01 && Math.abs(y2 - seam) < 0.01;
        });
        expect(flatAtSeam).toEqual([]);
        // Outer tube: two curled edges and the overlap. Inner tube: the overlap and the neck line.
        expect(result.creasePaths.length).toBe(5);
    });

    it('the caps fit inside the outer tube, under the lid the neck stops short of the cap', () => {
        const { w, h } = size(panel('lid-cap').polygon);
        expect(w).toBeCloseTo(h, 2);
        expect(w).toBeLessThan(2 * (s.outer - BOARD));
        expect(w).toBeGreaterThan(2 * (s.outer - BOARD) - 1);
        // The caps end up 150 mm apart, the neck fills that but for a hair.
        expect(s.lidHeight + s.bodyHeight - 2 * (s.recess + BOARD)).toBeCloseTo(150, 6);
        expect(150 - s.neckHeight).toBeCloseTo(0.5, 6);
    });

    it('lists the boards to cut', () => {
        expect(result.chipboard?.map((c) => c.name)).toEqual([
            'Outer tube, lid (rolled)',
            'Outer tube, body (rolled)',
            'Inner tube (rolled)',
            'Lid cap (disc)',
            'Base cap (disc)',
        ]);
    });

    it('stays valid for small, squat, tall and thick tubes and in inches', () => {
        for (const [length, depth, thickness] of [
            [30, 60, 1],
            [200, 30, 2],
            [60, 400, 1.5],
            [120, 120, 3],
        ]) {
            const params = { ...PARAMS, length, width: length, depth, thickness, rigid: undefined };
            const t = tubeSizes(params);
            expect(t.lidHeight, `${length} × ${depth}`).toBeGreaterThan(t.recess + thickness);
            expect(t.bodyHeight, `${length} × ${depth}`).toBeGreaterThan(t.recess + thickness);
            expect(t.recess).toBeGreaterThanOrEqual(2 - 1e-9);
            expect(generateDieline(params).panels.length).toBe(10);
        }
        const inch = { ...PARAMS, length: 3, width: 3, depth: 6, thickness: 0.06, unit: 'in' as const, rigid: undefined };
        expect(tubeSizes(inch).neck * 2).toBeCloseTo(3.12 * 25.4, 4);
    });
});

describe('paper tube 3D', () => {
    const result = generateDieline(PARAMS);
    const s = tubeSizes(PARAMS);
    const assembly = (p: number) => Object.fromEntries(buildAssembly('rigid-tube', result, p, BOARD).map((piece) => [piece.key, piece]));
    const closed = assembly(1);
    const panel = (id: string) => result.panels.find((p) => p.id === id)!;
    const box = (piece: AssemblyPiece) => pieceWorldBounds(piece);

    it('rolls each wrap into a true cylinder whose two edges meet at the back', () => {
        for (const [key, id, radius] of [
            ['lid', 'tube-lid', s.outer],
            ['base', 'tube-base', s.outer],
            ['neck', 'neck', s.neck],
        ] as const) {
            const ring = panel(id).polygon;
            const x0 = Math.min(...ring.map((p) => p.x));
            const x1 = Math.max(...ring.map((p) => p.x));
            const y = ring[0].y;
            for (let i = 0; i <= 24; i++) {
                const q = at(closed[key], id, { x: x0 + ((x1 - x0) * i) / 24, y });
                expect(Math.hypot(q.x, q.z), `${id} ${i}`).toBeCloseTo(radius, 1);
            }
            expect(at(closed[key], id, { x: x0, y }).distanceTo(at(closed[key], id, { x: x1, y }))).toBeLessThan(0.05);
            // The middle of the sheet is the front, the seam the back.
            expect(at(closed[key], id, { x: (x0 + x1) / 2, y }).z).toBeCloseTo(radius, 1);
            expect(at(closed[key], id, { x: x0, y }).z).toBeCloseTo(-radius, 1);
        }
    });

    it('reads the right way round: the sheet top is up and its left is on the left', () => {
        const ring = panel('tube-base').polygon;
        const [x0, x1] = [Math.min(...ring.map((p) => p.x)), Math.max(...ring.map((p) => p.x))];
        const [y0, y1] = [Math.min(...ring.map((p) => p.y)), Math.max(...ring.map((p) => p.y))];
        const mid = (x0 + x1) / 2;
        expect(at(closed.base, 'tube-base', { x: mid - 20, y: y0 }).x).toBeLessThan(-10);
        expect(at(closed.base, 'tube-base', { x: mid, y: y0 }).y).toBeGreaterThan(at(closed.base, 'tube-base', { x: mid, y: y1 }).y);
    });

    it('closes flush: the lid sits on the body with the same outside, standing on the ground', () => {
        const lid = box(closed.lid);
        const base = box(closed.base);
        expect(base.min.y).toBeCloseTo(0, 1);
        expect(lid.min.y).toBeCloseTo(base.max.y, 2);
        expect(lid.max.x).toBeCloseTo(base.max.x, 2);
        // Wall heights plus the curl's own height at each end.
        expect(lid.max.y).toBeCloseTo(s.lidHeight + s.bodyHeight + 2 * s.curl, 1);
        expect(lid.max.x - lid.min.x).toBeCloseTo(86.5, 1);
    });

    it('stands the neck on the base cap, up inside the lid, and sets the caps in behind the edges', () => {
        const neck = box(closed.neck);
        const base = box(closed.base);
        const lid = box(closed.lid);
        // Bounds are the discs' inside faces.
        const floor = box(closed['base-cap']);
        const top = box(closed['lid-cap']);
        expect(floor.max.y - floor.min.y).toBeLessThan(0.01);
        expect(neck.min.y).toBeCloseTo(floor.max.y, 2);
        expect(top.min.y - neck.max.y).toBeCloseTo(0.5, 1);
        expect(top.min.y - floor.max.y).toBeCloseTo(150, 1);
        expect(neck.max.y).toBeGreaterThan(base.max.y + 25);
        expect(neck.max.x).toBeLessThan(base.max.x - BOARD);
        expect(top.max.y + BOARD).toBeLessThan(lid.max.y);
        expect(floor.min.y - BOARD).toBeGreaterThan(base.min.y);
        // Discs inside the tube's wall, print facing out.
        expect(floor.max.x).toBeLessThanOrEqual(s.outer - BOARD);
        const out = (piece: AssemblyPiece) => new Vector3(0, -1, 0).applyQuaternion(piece.orientation as Quaternion).y;
        expect(out(closed['lid-cap'])).toBeCloseTo(1, 6);
        expect(out(closed['base-cap'])).toBeCloseTo(-1, 6);
    });

    it('curls the edge over the board and down the inside, onto the cap', () => {
        const ring = panel('tube-lid-edge').polygon;
        const yTop = Math.min(...ring.map((p) => p.y));
        const x = ring[0].x + 30;
        const end = at(closed.lid, 'tube-lid-edge', { x, y: yTop });
        expect(Math.hypot(end.x, end.z)).toBeCloseTo(s.outer - 2 * s.curl, 1);
        // The cap's outer face.
        expect(end.y).toBeCloseTo(box(closed['lid-cap']).max.y + BOARD, 1);
    });

    it('shows the flat sheets apart when open, upright on the ground', () => {
        const open = Object.values(assembly(0));
        const boxes = open.map(box);
        const total = boxes.reduce((sum, b) => sum.union(b), new Box3());
        expect(total.min.y).toBeGreaterThan(-0.01);
        expect(total.max.z - total.min.z).toBeLessThan(0.01);
        // Lid and body are still one sheet, so they touch; nothing else does.
        for (let i = 0; i < open.length; i++) {
            for (let j = i + 1; j < open.length; j++) {
                if ([open[i].key, open[j].key].sort().join() === 'base,lid') continue;
                expect(boxes[i].intersectsBox(boxes[j]), `${open[i].key} / ${open[j].key}`).toBe(false);
            }
        }
    });

    it('never drops below the ground or jumps between two frames', { timeout: 30000 }, () => {
        let last = assembly(0);
        for (let p = 0; p <= 1.0001; p += 0.01) {
            const now = assembly(Math.min(1, p));
            for (const [key, piece] of Object.entries(now)) {
                expect(box(piece).min.y, `${key} at ${p.toFixed(2)}`).toBeGreaterThan(-0.05);
                const moved = box(piece).getCenter(new Vector3()).distanceTo(box(last[key]).getCenter(new Vector3()));
                expect(moved, `${key} at ${p.toFixed(2)}`).toBeLessThan(60);
            }
            last = now;
        }
    });

    /** A flat ring or disc through a hole must clear it: radial gap between two pieces that share heights. */
    it('puts nothing through a wall on the way: caps and neck enter through open ends only', { timeout: 30000 }, () => {
        for (let p = 0; p <= 1.0001; p += 0.01) {
            const now = assembly(Math.min(1, p));
            for (const inner of ['base-cap', 'lid-cap', 'neck'] as const) {
                const a = box(now[inner]);
                for (const other of ['base-cap', 'lid-cap', 'neck'] as const) {
                    if (other !== inner)
                        expect(a.clone().expandByScalar(-0.01).intersectsBox(box(now[other])), `${inner} / ${other} at ${p.toFixed(2)}`).toBe(false);
                }
                for (const wall of ['lid', 'base'] as const) {
                    if (p < TUBE_STEPS.roll[1]) continue;
                    const b = box(now[wall]);
                    const shareHeight = a.min.y < b.max.y - 0.01 && a.max.y > b.min.y + 0.01;
                    if (!shareHeight) continue;
                    // Sharing heights: either clear beside the tube or straight inside it.
                    const beside = a.max.x < b.min.x || a.min.x > b.max.x;
                    const within = a.min.x > b.min.x && a.max.x < b.max.x && a.min.z > b.min.z && a.max.z < b.max.z;
                    expect(beside || within, `${inner} / ${wall} at ${p.toFixed(2)}`).toBe(true);
                }
            }
        }
    });

    it('draws the style card as a closed cylinder', () => {
        const drawing = isoDrawing('rigid-tube', result, BOARD);
        expect(drawing.faces.length).toBeGreaterThan(90);
        expect(drawing.faces.every((f) => !/NaN/.test(f.d))).toBe(true);
    });
});
