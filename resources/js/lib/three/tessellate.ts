import { ShapeUtils, Vector2 } from 'three';
import type { Panel, Pt } from '../../types/design';
import { intersect, pointInPolygon, signedArea } from '../dieline/geometry';

/**
 * A flat panel cut into small triangles, for panels whose board bends: a big flat triangle
 * cannot follow a curve. The panel is clipped to a square grid and each cell triangulated, so
 * neighbouring triangles share their corners and the bent mesh has no cracks. The outline
 * (and holes) are split where they cross the grid, matching the triangles' edge points, for
 * the side walls of the board.
 */
export type Tessellation = {
    points: Pt[];
    /** Three point indices per triangle, counter-clockwise in dieline coordinates (Y down). */
    triangles: number[];
    /** Closed loops of point indices: the outline first, then each hole. */
    loops: number[][];
};

type Cells = { x: number; y: number };

/**
 * A short one-sided bend can fit entirely between two ordinary grid lines.
 * Use strips parallel to its hinge so both the preview and the clash check
 * follow the arc. Bound the work for large or unusually thin panels.
 */
export function tightBendMesh(panel: Panel): Tessellation | undefined {
    const span = panel.bendSpan;
    // A return folded back on itself needs twice the band length of a
    // right-angle tuck with the same radius, e.g. the 156221 side liners.
    const limit = Math.abs(panel.foldAngle) > 170 ? 2 : 1;
    if (panel.hingeKind !== 'bend' || !panel.hinge || !span || span[0] !== 0 || !(span[1] > 0 && span[1] <= limit)) return;
    const { a, b } = panel.hinge;
    const axis = { x: b.x - a.x, y: b.y - a.y };
    const length = Math.hypot(axis.x, axis.y);
    if (!length) return;
    const across = panel.polygon.map(p => (p.x * axis.y - p.y * axis.x) / length);
    const width = Math.max(...across) - Math.min(...across);
    const cell = Math.max(.1, span[1] / 4, width / 160);
    return tessellate(panel.polygon, panel.holes, cell, axis);
}

/** Grid lines (`cells` mm apart in x and y) crossed by the segment a→b, as fractions along it. */
function gridCrossings(a: Pt, b: Pt, cells: Cells): number[] {
    const out: number[] = [];
    for (const axis of ['x', 'y'] as const) {
        const cell = cells[axis];
        const lo = Math.min(a[axis], b[axis]);
        const hi = Math.max(a[axis], b[axis]);
        const span = b[axis] - a[axis];
        if (Math.abs(span) < 1e-9) continue;
        for (let k = Math.ceil(lo / cell); k * cell < hi; k++) {
            const t = (k * cell - a[axis]) / span;
            if (t > 1e-6 && t < 1 - 1e-6) out.push(t);
        }
    }
    return out.sort((p, q) => p - q);
}

/** The ring with extra points where it crosses the grid. */
function splitRing(ring: Pt[], cell: Cells): Pt[] {
    const out: Pt[] = [];
    ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length];
        out.push(a);
        for (const t of gridCrossings(a, b, cell)) out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    });
    return out;
}

/**
 * @param along  optional ruling direction (in the sheet) of a panel that bends like a cylinder:
 *               the grid then becomes strips `cell` wide running along it. Board bent into a
 *               cylinder stays flat along its rulings, so each strip is exactly flat and the
 *               light / shadow line on the bend is a clean straight line instead of a staircase.
 * @param length how long the strips may be; short when the panel also bends the other way (the
 *               curled edge of a tube).
 */
export function tessellate(polygon: Pt[], holes: Pt[][] = [], cell = 5, along?: Pt, length = 1e4): Tessellation {
    if (!along) return tessellateGrid(polygon, holes, { x: cell, y: cell });
    // Turn the sheet so the ruling runs along +Y, cut long strips, turn the points back.
    const angle = Math.atan2(along.x, along.y);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const turn = (p: Pt, s: number): Pt => ({ x: p.x * cos - s * p.y * sin, y: s * p.x * sin + p.y * cos });
    const mesh = tessellateGrid(
        polygon.map((p) => turn(p, 1)),
        holes.map((h) => h.map((p) => turn(p, 1))),
        { x: cell, y: length },
    );
    return { ...mesh, points: mesh.points.map((p) => turn(p, -1)) };
}

function tessellateGrid(polygon: Pt[], holes: Pt[][], cell: Cells): Tessellation {
    const points: Pt[] = [];
    const index = new Map<string, number>();
    const key = (p: Pt) => `${Math.round(p.x * 100)},${Math.round(p.y * 100)}`;
    const add = (p: Pt) => {
        const k = key(p);
        let i = index.get(k);
        if (i === undefined) {
            i = points.length;
            points.push(p);
            index.set(k, i);
        }
        return i;
    };

    const loops = [polygon, ...holes].filter((r) => r.length >= 3).map((ring) => splitRing(ring, cell).map(add));

    const xs = polygon.map((p) => p.x);
    const ys = polygon.map((p) => p.y);
    const x0 = Math.floor(Math.min(...xs) / cell.x);
    const x1 = Math.ceil(Math.max(...xs) / cell.x);
    const y0 = Math.floor(Math.min(...ys) / cell.y);
    const y1 = Math.ceil(Math.max(...ys) / cell.y);
    const triangles: number[] = [];
    const subject = [polygon, ...holes];

    for (let i = x0; i < x1; i++) {
        for (let j = y0; j < y1; j++) {
            const square: Pt[] = [
                { x: i * cell.x, y: j * cell.y },
                { x: (i + 1) * cell.x, y: j * cell.y },
                { x: (i + 1) * cell.x, y: (j + 1) * cell.y },
                { x: i * cell.x, y: (j + 1) * cell.y },
            ];
            const pieces = intersect(subject, [square]).filter((r) => r.length >= 3 && Math.abs(signedArea(r)) > 1e-6);
            if (!pieces.length) continue;
            // Outlines and holes come back mixed: a ring inside an odd number of others is a hole.
            const sorted = [...pieces].sort((p, q) => Math.abs(signedArea(q)) - Math.abs(signedArea(p)));
            const isHole = sorted.map((ring, k) => sorted.slice(0, k).filter((other) => pointInPolygon(ring[0], other)).length % 2 === 1);
            sorted.forEach((outer, k) => {
                if (isHole[k]) return;
                const own = sorted.filter((ring, h) => isHole[h] && h > k && pointInPolygon(ring[0], outer));
                const contour = outer.map((p) => new Vector2(p.x, p.y));
                const holeRings = own.map((ring) => ring.map((p) => new Vector2(p.x, p.y)));
                const all = [...outer, ...own.flat()];
                const ids = all.map(add);
                for (const [a, b, c] of ShapeUtils.triangulateShape(contour, holeRings)) {
                    const pa = all[a];
                    const pb = all[b];
                    const pc = all[c];
                    const cross = (pb.x - pa.x) * (pc.y - pa.y) - (pb.y - pa.y) * (pc.x - pa.x);
                    if (Math.abs(cross) < 1e-9) continue;
                    // Same winding for every triangle (positive cross in Y-down coordinates).
                    if (cross > 0) triangles.push(ids[a], ids[b], ids[c]);
                    else triangles.push(ids[a], ids[c], ids[b]);
                }
            });
        }
    }
    return { points, triangles, loops };
}
