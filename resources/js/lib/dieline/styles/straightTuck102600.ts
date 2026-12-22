import type { BoxParams, Panel, Pt } from '@/types/design';
import { arcPoints, offset, polygonsToPath, pt, rect, segmentToPath } from '../geometry';
import { SAFE_MM } from '../result';
import { dims, hinge } from './parts';

// Pacdora 102600, signed-in Manufacture drawing, 21 December 2026.
// Caliper, lid drop, side wall setback, outer dust gap, root radius,
// inset of the top slit, inner dust setback, relief tangent X/Y (relative
// to the front corner), last two vertices of the lower left bleed corner.
// The rim and relief change independently, including at 0.33 and 0.35.
const profiles = [
    [0.2, 0.3, 0, 0.1, 0, 0.06, 0.2, 0, 0, 204.2485, 318.3751, 205.6847],
    [0.26, 0.4, 0, 0.15, 0, 0.08, 0.25, 0, 0, 204.1738, 318.2499, 205.6158],
    [0.27, 0.4, 0, 0.15, 0, 0.0831, 0.25, 0, 0, 204.1838, 318.2499, 205.6258],
    [0.32, 0.5, 0, 0.2, 0, 0.1, 0.3, 0, 0, 204.1011, 318.1249, 205.5485],
    [0.33, 0.5, 0, 0.2, 0, 0.0971, 0.35, 0, 0, 204.1111, 318.1249, 205.5585],
    [0.35, 0.5, 0.35, 0.2, 0.45, 0.1029, 0.35, 0.8054, 0.276, 204.1311, 318.1249, 205.5785],
    [0.42, 0.65, 0.42, 0.25, 0.55, 0.13, 0.4, 0.9946, 0.3237, 204.006, 317.9375, 205.461],
    [0.46, 0.7, 0.46, 0.3, 0.6, 0.14, 0.45, 1.0898, 0.3465, 203.9819, 317.8751, 205.4393],
    [0.5, 0.75, 0.5, 0.3, 0.65, 0.15, 0.5, 1.1857, 0.3681, 203.9582, 317.8124, 205.4179],
    [0.55, 0.55, 0.55, 0.55, 0.65, 0.125, 0.55, 1.182, 0.3734, 204.2659, 318.0627, 205.7158],
    [1, 1, 1, 1, 1.2, 0.125, 1, 2.2784, 0.5265, 204.1464, 317.5, 205.6167],
    [1.2, 1.2, 1.2, 1.2, 1.45, 0.125, 1.2, 2.7978, 0.5347, 204.1048, 317.2501, 205.5824],
    [1.5, 1.5, 1.5, 1.5, 1.8, 0.125, 1.5, 3.5345, 0.4811, 204.0545, 316.875, 205.5411],
    [3, 3, 2, 3, 3, 0.125, 3, 6, 0, 204, 315, 205.5],
];

const reverse = (arr: Pt[]) => arr.slice().reverse();
const half = Math.PI / 2;
const mirror = (p: Pt) => pt(512 - p.x, p.y);
const across = (points: Pt[]) => reverse(points.map(mirror));
const openPath = (points: Pt[]) => polygonsToPath([points]).replace(/ Z$/, '');

// End caps are portions of a 20 mm circle, truncated by the flat tip.
function cap(t: number, depth: number, dir: number) {
    const start = dir < 0 ? 15 : 295;
    const left = arcPoints(pt(216 + t, start), 20, Math.PI, Math.PI - dir * Math.asin(depth / 20), 48);
    return [...left, ...across(left)];
}

export function straightTuck102600(params: BoxParams, panels: Panel[], bleed = 5) {
    const { L, W, D, t } = dims(params);
    if (
        params.style !== 'straight-tuck' ||
        Math.abs(L - 120) + Math.abs(W - 60) + Math.abs(D - 160) > 1e-6 ||
        Object.values(params.options ?? {}).some(Boolean) ||
        Object.entries(params.flapSizes ?? {}).some(([k, v]) => k !== 'standard' && k !== 'bleed' && v !== undefined)
    )
        return;
    const profile = profiles.find((row) => Math.abs(row[0] - t) < 1e-6);
    if (!profile) return;
    const [, drop, setback, gap, r, slit, inset, joinX, joinY, bx, by, tip] = profile;
    const top = 75 - drop,
        bottom = top + 160,
        side = top + setback,
        foot = bottom - setback;
    const width = t < 0.8 ? 375.5 : 375,
        height = 310 - drop;
    const flip = (p: Pt) => pt(p.x, top + bottom - p.y);
    const gapX = 136 + gap;
    const stop = r + Math.sqrt(Math.max(0, r * r - setback * setback));
    const set = (id: string, polygon: Pt[], a?: Pt, b?: Pt) => {
        const panel = panels.find((p) => p.id === id)!;
        panel.polygon = polygon;
        delete panel.slits;
        if (a && b) panel.hinge = hinge(a, b);
    };
    const glue = [pt(16, foot), pt(0, foot - 4.2872), pt(0, side + 4.2872), pt(16, side)];
    set('glue', glue, pt(16, side), pt(16, foot));
    set('back', rect(16, side, 120, foot - side), pt(136, side), pt(136, foot));
    set('front', rect(196, top, 120, 160));
    // Split the circular relief where the dust crease meets it. Use that same
    // arc for the side wall, the dust panel and the perimeter cut.
    const endAngle = r ? Math.PI - Math.asin(setback / r) : 0;
    const arc = (a: number, b: number) => (r ? arcPoints(pt(196 - r, top), r, a, b, 32) : [pt(196, top)]);
    const wall = arc(0, endAngle);
    const shoulder = arc(endAngle, Math.atan2(joinY, r - joinX));
    const leftSide = [pt(136, side), ...reverse(wall), ...wall.map(flip), pt(136, foot)];
    set('side-1', leftSide, pt(196, top), pt(196, bottom));
    set(
        'side-2',
        across(leftSide).map((p) => (p.x === 376 ? pt(width, p.y) : p)),
        pt(316, top),
        pt(316, bottom),
    );
    const wings = (right: boolean) => {
        const x = right ? 512 - width : gapX;
        const round = arcPoints(pt(x + 16.8541, side - 29), 9, -half, -Math.PI + Math.atan2(2.0246, 8.7693), 36);
        const edge = [
            pt(196 - 3 - inset, side - 3 - inset),
            pt(196 - (t === 3 ? 5 : 4) - inset, side - 38),
            ...round,
            pt(x + 3, side - 9),
            pt(x, side - 6),
            pt(x, side),
        ];
        const orient = (p: Pt) => (right ? mirror(p) : p);
        const shape = [...shoulder, ...edge].map(orient);
        const [a, b] = right ? [316 + stop, width] : [gapX, 196 - stop];
        const n = right ? '2' : '1';
        set('top-dust-' + n, shape, pt(a, side), pt(b, side));
        set('bottom-dust-' + n, shape.map(flip), pt(a, foot), pt(b, foot));
        return [...wall, ...shoulder.slice(1), ...edge].map(orient);
    };
    const left = wings(false),
        right = wings(true);
    const head = cap(t, 15, -1),
        tail = cap(t, 15 - drop, 1);
    const lock = [pt(246 - slit, 15), pt(246, 15 - Math.min(1, drop)), pt(266, 15 - Math.min(1, drop)), pt(266 + slit, 15)];
    set('top-lid', [pt(196, top), pt(196, 15), ...lock, pt(316, 15), pt(316, top)], pt(196, top), pt(316, top));
    set('top-tuck', [...head, ...reverse(lock)], pt(196 + t, 15), pt(316 - t, 15));
    const nick = arcPoints(pt(204 - t, 295 - t), t, half, 0, 24);
    const seal = [pt(196 + t, 295), ...nick, ...(drop > t ? [pt(204, 295 - drop)] : [])];
    set('bottom-lid', [pt(196, bottom), pt(196, 295), ...seal, ...across(seal), pt(316, 295), pt(316, bottom)], pt(196, bottom), pt(316, bottom));
    set('bottom-tuck', [...tail, ...reverse([...seal.slice(1), ...across(seal.slice(1))])], pt(204, 295 - drop), pt(308, 295 - drop));
    // Cut and crease paths are known here. Reconstructing them by intersecting
    // every sampled curve segment is redundant and slows down board changes.
    const safePath = polygonsToPath(
        offset(
            panels.map((p) => p.polygon),
            -SAFE_MM,
        ),
    );
    const perimeter = [
        ...head,
        pt(316, 15),
        ...right,
        ...reverse(right.map(flip)),
        pt(316, 295),
        ...reverse(tail),
        pt(196, 295),
        ...left.map(flip),
        ...glue,
        ...reverse(left),
        pt(196, 15),
    ];
    const lockCut = [
        pt(246 - Math.min(t, 0.5) / 2, 15 + Math.min(1, inset)),
        ...lock.slice(1, 3),
        pt(266 + Math.min(t, 0.5) / 2, 15 + Math.min(1, inset)),
    ];
    // The lower slit travels one measured inset beyond the score. The
    // circular nick still has the unrounded stock thickness as its radius.
    const lowerCut = [seal[0], ...nick, pt(204, 295 - drop - inset)];
    const scores = panels.filter((p) => p.hinge && p.id !== 'top-tuck').map((p) => p.hinge!);
    scores.push(hinge(pt(196 + t, 15), lock[0]), hinge(lock[3], pt(316 - t, 15)));
    return {
        panels,
        bleed,
        dxfBleed: bleed > 0,
        safePath,
        overallSize: { width, height },
        cutPath: [polygonsToPath([perimeter]), openPath(lockCut), openPath(lowerCut), openPath(lowerCut.map(mirror))].join(' '),
        creasePaths: scores.map(segmentToPath),
        bleedPath:
            bleed === 5 || bleed === 3
                ? measuredBleed(t, gapX, width, side, foot, height, bx, by, tip, bleed)
                : bleed > 0
                  ? polygonsToPath(offset([perimeter], bleed))
                  : '',
    };
}

// These two editor print contours bridge the narrow reliefs. Each has
// its own origin one bleed width above and to the left of the cut sheet.
function measuredBleed(t: number, x: number, w: number, side: number, foot: number, h: number, bx: number, by: number, tip: number, b: 3 | 5) {
    const reflect = (p: Pt) => pt(512 + 2 * b - p.x, p.y);
    const [shoulderX, shoulderY, root, glueX, glueY] = b === 5
        ? [3.45065, 6.5217, 3.0711, 20.3417, 5.4506]
        : [3.2704, 7.513, 4.2426, 18.605, 4.9852];
    const dust = (edge: number) => [
        pt(196, side - 38),
        ...arcPoints(pt(edge + 16.8541 + b, side - 29 + b), 9 + b, -half, -Math.PI + Math.atan2(2.0246, 8.7693), 36),
        pt(edge + shoulderX, side - shoulderY),
        pt(edge, side - root),
    ];
    const left = dust(x),
        right = dust(512 - w).map(reflect);
    const lower = (p: Pt) => pt(p.x, side + foot + 2 * b - p.y);
    const center = 216 + t + b, radius = 20 + b;
    const start = Math.asin(b / radius);
    const head = [...arcPoints(pt(center, 15 + b), radius, Math.PI + start, Math.PI + Math.asin(.75), 48), pt((b === 5 ? 205.8813 : 204.6373) + t, 0)];
    // The lower cap meets the offset of the straight tip along its tangent.
    // Preserve the original 5 mm landmarks at their captured precision.
    const theta = Math.asin((h - 295) / 20);
    const end = b === 5 ? Math.atan2(by - 300, bx - center) : Math.PI - theta;
    const corner = b === 5 ? tip : center - radius * Math.cos(theta) + b * (1 - Math.sin(theta)) * Math.tan(theta);
    const tail = [...arcPoints(pt(center, 295 + b), radius, Math.PI - start, end, 48), pt(corner, h + 2 * b)];
    const outline = [
        ...left,
        pt(x, side),
        pt(glueX, side),
        pt(0, side + glueY),
        pt(0, foot + 2 * b - glueY),
        pt(glueX, foot + 2 * b),
        pt(x, foot + 2 * b),
        ...reverse(left.map(lower)),
        pt(196, 295 + 2 * b),
        ...tail,
        ...reverse(tail.map(reflect)),
        pt(316 + 2 * b, 295 + 2 * b),
        ...right.map(lower),
        ...reverse(right),
        pt(316 + 2 * b, 15),
        ...head.map(reflect),
        ...reverse(head),
        pt(196, 15),
    ];
    return polygonsToPath([outline.map((p) => pt(p.x - b, p.y - b))]);
}
