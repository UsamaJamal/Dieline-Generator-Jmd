import type { Panel, Pt } from '../../../types/design';
import { cleanPolygon, difference, distance, pointInPolygon, signedArea, type Segment } from '../geometry';

/**
 * Pacdora 156410 knife tree (knife API `faces`/`folds`/`animation`, E-flute 150 × 132 × 82):
 * face name → saved panel id, parent face, fold angle (degrees) and animation step.
 * The panel ids are the ones the first preview used, so saved artwork keeps its face.
 */
export const BUCKLE_TREE: Record<string, { id: string; name: string; parent?: string; angle: number; step: number }> = {
    B: { id: 'base', name: 'Base', angle: 0, step: 0 },
    BH: { id: 'back', name: 'Back', parent: 'B', angle: 90, step: 0 },
    BF: { id: 'front', name: 'Front', parent: 'B', angle: 90, step: 0 },
    BHL: { id: 'dust-rear-left', name: 'Rear dust flap left', parent: 'BH', angle: 90, step: 1 },
    BHR: { id: 'dust-rear-right', name: 'Rear dust flap right', parent: 'BH', angle: 90, step: 1 },
    BFL: { id: 'dust-front-left', name: 'Front dust flap left', parent: 'BF', angle: 90, step: 1 },
    BFR: { id: 'dust-front-right', name: 'Front dust flap right', parent: 'BF', angle: 90, step: 1 },
    BL: { id: 'left', name: 'Left', parent: 'B', angle: 90, step: 2 },
    BR: { id: 'right', name: 'Right', parent: 'B', angle: 90, step: 2 },
    BL1: { id: 'left-return', name: 'Left top edge', parent: 'BL', angle: 89.8, step: 2 },
    BR1: { id: 'right-return', name: 'Right top edge', parent: 'BR', angle: 89.8, step: 2 },
    BL2: { id: 'glue-left', name: 'Left inner wall', parent: 'BL1', angle: 89, step: 3 },
    BR2: { id: 'glue-right', name: 'Right inner wall', parent: 'BR1', angle: 89, step: 3 },
    BF1: { id: 'front-return', name: 'Front top edge', parent: 'BF', angle: 89.8, step: 4 },
    BF2: { id: 'front-inner', name: 'Front inner wall', parent: 'BF1', angle: 89.8, step: 4 },
    T1: { id: 'tuck', name: 'Buckle tab', parent: 'T', angle: 90.2, step: 5 },
    TL: { id: 'lid-left', name: 'Lid flap left', parent: 'T', angle: 90.2, step: 5 },
    TR: { id: 'lid-right', name: 'Lid flap right', parent: 'T', angle: 90.2, step: 5 },
    T: { id: 'lid', name: 'Lid', parent: 'BH', angle: 89.8, step: 6 },
};
const STEPS = 7;

/** Knife face boxes [x, y, w, h] on the 495 × 539 E-flute sheet: each material's faces are named by the nearest centre. */
const KNIFE_BOXES: Record<string, [number, number, number, number]> = {
    B: [172.5, 237.5, 150, 132], BL: [90.5, 247.5, 82, 112], BL1: [80.5, 237.5, 10, 132], BL2: [0, 237.5, 80.5, 132],
    BR: [322.5, 247.5, 82, 112], BR1: [404.5, 237.5, 10, 132], BR2: [414.5, 237.5, 80.5, 132],
    BH: [181, 155.5, 133, 82], BHL: [88, 158.5, 93, 77.5], BHR: [314, 158.5, 93, 77.5],
    T: [183, 23.5, 129, 132], TL: [151, 32, 33, 123.5], TR: [311, 32, 33, 123.5], T1: [220.5, 0, 54, 25],
    BF: [181, 369.5, 133, 80.5], BFL: [88, 371, 93, 79], BFR: [314, 371, 93, 79], BF1: [183, 450, 129, 10], BF2: [183, 460, 129, 79],
};
const KNIFE_SHEET = { w: 495, h: 539 };

const bbox = (poly: Pt[]) => {
    const xs = poly.map((p) => p.x), ys = poly.map((p) => p.y);
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
};

/** Name face loops by their position on the sheet. */
export function nameFaces(loops: Pt[][], sheet: { w: number; h: number }): Record<string, Pt[]> {
    const named: Record<string, Pt[]> = {};
    for (const loop of loops) {
        const b = bbox(loop);
        const cx = (b.minX + b.maxX) / 2 / sheet.w, cy = (b.minY + b.maxY) / 2 / sheet.h;
        let best = '', bestD = Infinity;
        for (const [name, [x, y, w, h]] of Object.entries(KNIFE_BOXES)) {
            const d = Math.hypot(cx - (x + w / 2) / KNIFE_SHEET.w, cy - (y + h / 2) / KNIFE_SHEET.h);
            if (d < bestD) { best = name; bestD = d; }
        }
        if (named[best]) throw new Error(`156410: two faces for ${best}`);
        named[best] = loop;
    }
    return named;
}

function segmentHit(p: Pt, d: Pt, a: Pt, b: Pt): number | undefined {
    // p + s·d meets a→b: returns s (≥ 0) when the lines cross within the segment.
    const ex = b.x - a.x, ey = b.y - a.y;
    const den = d.x * ey - d.y * ex;
    if (Math.abs(den) < 1e-12) return;
    const s = ((a.x - p.x) * ey - (a.y - p.y) * ex) / den;
    const u = ((a.x - p.x) * d.y - (a.y - p.y) * d.x) / den;
    return s >= -1e-9 && u >= -1e-9 && u <= 1 + 1e-9 ? s : undefined;
}

/** How far past `from` (away from `to`) a crease must run to reach the outline, at most `limit`. */
function reach(from: Pt, to: Pt, walls: Segment[], limit: number): number {
    const len = distance(from, to);
    const d = { x: (from.x - to.x) / len, y: (from.y - to.y) / len };
    let best = limit;
    for (const { a, b } of walls) {
        const s = segmentHit(from, d, a, b);
        if (s !== undefined && s < best) best = s;
    }
    return best;
}

function band(a: Pt, b: Pt, ea: number, eb: number): Pt[] {
    const len = distance(a, b);
    const d = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
    const n = { x: -d.y * BAND, y: d.x * BAND };
    const a2 = { x: a.x - d.x * ea, y: a.y - d.y * ea }, b2 = { x: b.x + d.x * eb, y: b.y + d.y * eb };
    return [{ x: a2.x + n.x, y: a2.y + n.y }, { x: b2.x + n.x, y: b2.y + n.y }, { x: b2.x - n.x, y: b2.y - n.y }, { x: a2.x - n.x, y: a2.y - n.y }];
}

const BAND = 0.002;

/**
 * The faces of a sheet: its cut loops (outline first, any inner loop a hole) split along the
 * creases. Each crease is taken out as a hair-thin band reaching the outline or a slit (an open
 * cut, e.g. beside a tuck crease), and the face corners are put back on the crease lines.
 */
export function splitFaces(loops: Pt[][], creases: Segment[], slits: Segment[] = []): { faces: Pt[][]; holes: Pt[][] } {
    const walls: Segment[] = [...slits, ...loops.flatMap((loop) => loop.map((a, i) => ({ a, b: loop[(i + 1) % loop.length] })))];
    const bands = [
        ...creases.map(({ a, b }) => band(a, b, reach(a, b, walls, 1.5) + 0.01, reach(b, a, walls, 1.5) + 0.01)),
        ...slits.map(({ a, b }) => band(a, b, 0.01, 0.01)),
    ];
    const snap = (p: Pt): Pt => {
        let { x, y } = p;
        for (const { a, b } of creases) {
            const lo = { x: Math.min(a.x, b.x) - 0.1, y: Math.min(a.y, b.y) - 0.1 }, hi = { x: Math.max(a.x, b.x) + 0.1, y: Math.max(a.y, b.y) + 0.1 };
            if (Math.abs(a.x - b.x) < 1e-6 && Math.abs(x - a.x) < 0.01 && y >= lo.y && y <= hi.y) x = a.x;
            else if (Math.abs(a.y - b.y) < 1e-6 && Math.abs(y - a.y) < 0.01 && x >= lo.x && x <= hi.x) y = a.y;
        }
        return { x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 };
    };
    const pieces = difference(loops, bands).map((poly) => cleanPolygon(poly.map(snap))).filter((poly) => poly.length >= 3);
    // Clipper winds holes the other way round from the outlines.
    const outerSign = Math.sign(signedArea(difference(loops, [])[0] ?? loops[0]));
    const faces: Pt[][] = [], holes: Pt[][] = [];
    for (const poly of pieces) {
        if (Math.abs(signedArea(poly)) < 0.5) continue;
        (Math.sign(signedArea(poly)) === outerSign ? faces : holes).push(poly);
    }
    return { faces, holes };
}

const near = (p: Pt, poly: Pt[], tol: number) => {
    for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const ex = b.x - a.x, ey = b.y - a.y, len2 = ex * ex + ey * ey;
        const u = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey) / len2)) : 0;
        if (Math.hypot(p.x - a.x - u * ex, p.y - a.y - u * ey) <= tol) return true;
    }
    return false;
};

/**
 * The fold tree Pacdora animates: each face hinged to its parent on the crease they share,
 * turning in the step of the knife animation. Hole loops go to the face that holds them.
 */
export function bucklePanels(faces: Record<string, Pt[]>, creases: Segment[], holes: Pt[][] = []): Panel[] {
    const panels: Panel[] = [];
    for (const [face, spec] of Object.entries(BUCKLE_TREE)) {
        const polygon = faces[face];
        if (!polygon) continue;
        const panel: Panel = {
            id: 'lock-flip-' + spec.id, name: spec.name, polygon, side: 'outside',
            foldAngle: spec.angle, foldStage: [spec.step / STEPS, (spec.step + 1) / STEPS],
        };
        const inside = holes.filter((hole) => pointInPolygon({ x: hole.reduce((s, p) => s + p.x, 0) / hole.length, y: hole.reduce((s, p) => s + p.y, 0) / hole.length }, polygon));
        if (inside.length) panel.holes = inside;
        const parent = spec.parent && faces[spec.parent];
        if (parent) {
            panel.parentId = 'lock-flip-' + BUCKLE_TREE[spec.parent!].id;
            const shared = creases.filter(({ a, b }) => near(a, polygon, .3) && near(b, polygon, .3) && near(a, parent, .3) && near(b, parent, .3));
            if (shared.length) {
                const d = { x: shared[0].b.x - shared[0].a.x, y: shared[0].b.y - shared[0].a.y };
                const along = (p: Pt) => p.x * d.x + p.y * d.y;
                const ends = shared.flatMap((s) => [s.a, s.b]).sort((p, q) => along(p) - along(q));
                panel.hinge = { a: ends[0], b: ends[ends.length - 1] };
                if (shared.length > 1) {
                    const runs = shared.map((s) => [s.a, s.b].sort((p, q) => along(p) - along(q))).sort((r, s) => along(r[0]) - along(s[0]));
                    panel.hingeGaps = runs.slice(1).map((run, i) => ({ a: runs[i][1], b: run[0] })).filter((g) => distance(g.a, g.b) > 0.01);
                }
            } else {
                // No crease recorded between them: hinge on the closest pair of corners.
                let best: [Pt, Pt] | null = null, bestD = Infinity;
                for (const p of polygon) for (const q of parent) {
                    const dd = distance(p, q);
                    if (dd < bestD) { bestD = dd; best = [p, q]; }
                }
                const b = bbox(polygon), pb = bbox(parent);
                const vertical = Math.abs((b.minX + b.maxX) / 2 - (pb.minX + pb.maxX) / 2) > Math.abs((b.minY + b.maxY) / 2 - (pb.minY + pb.maxY) / 2);
                const x = best ? best[0].x : b.minX, y = best ? best[0].y : b.minY;
                panel.hinge = vertical
                    ? { a: { x, y: Math.max(b.minY, pb.minY) }, b: { x, y: Math.min(b.maxY, pb.maxY) } }
                    : { a: { x: Math.max(b.minX, pb.minX), y }, b: { x: Math.min(b.maxX, pb.maxX), y } };
            }
        }
        panels.push(panel);
    }
    return panels;
}
