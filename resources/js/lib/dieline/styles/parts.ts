import type { BoxParams, Pt } from '../../../types/design';
import { add, arcPoints, distance, pt, scale, sub, toMm } from '../geometry';

/** Box params converted to mm. */
export function dims(params: BoxParams) {
    return {
        L: toMm(params.length, params.unit),
        W: toMm(params.width, params.unit),
        D: toMm(params.depth, params.unit),
        t: toMm(params.thickness, params.unit),
    };
}

export function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

/**
 * A flap hinged on segment a→b, sticking out by `height` towards `out` (a unit vector,
 * perpendicular to the hinge). The free edge is pulled in by `taperA` at the a end and
 * `taperB` at the b end, so neighbouring flaps only touch at the hinge corners.
 */
export function flap(a: Pt, b: Pt, out: Pt, height: number, taperA = 0, taperB = taperA): Pt[] {
    const u = scale(sub(b, a), 1 / distance(a, b));
    const n = scale(out, height);
    return [a, add(add(a, n), scale(u, taperA)), sub(add(b, n), scale(u, taperB)), b];
}

/** A flap whose two free corners are cut at 45° by `chamfer` (tuck flaps, lid lips). */
export function chamferFlap(a: Pt, b: Pt, out: Pt, height: number, chamfer: number): Pt[] {
    const u = scale(sub(b, a), 1 / distance(a, b));
    const c = Math.min(chamfer, height, distance(a, b) / 2);
    return [
        a,
        add(a, scale(out, height - c)),
        add(add(a, scale(out, height)), scale(u, c)),
        sub(add(b, scale(out, height)), scale(u, c)),
        add(b, scale(out, height - c)),
        b,
    ];
}

/**
 * Rounded tuck flap (ECMA/Pacdora style) hinged on a→b, growing along `out`:
 * - Optional side friction lock relief near the hinge (`inset` steps inward after `neck` mm)
 * - Smooth circular arcs on both outer corners (sampled as dense polyline vertices).
 */
export function roundedTuckFlap(
    a: Pt,
    b: Pt,
    out: Pt,
    height: number,
    radius: number,
    options?: { inset?: number; lockDepth?: number; segments?: number },
): Pt[] {
    const span = distance(a, b);
    const u = scale(sub(b, a), 1 / span);
    const baseAngle = Math.atan2(out.y, out.x);
    const uAngle = Math.atan2(u.y, u.x);
    const inset = Math.min(options?.inset ?? 0, Math.max(0, span / 2 - 4));
    const lockDepth = Math.min(options?.lockDepth ?? 0, height * 0.35);
    const segs = options?.segments ?? 6;
    const innerSpan = Math.max(2, span - 2 * inset);
    const r = Math.max(0, Math.min(radius, height - lockDepth - 0.5, innerSpan / 2 - 0.5));

    const pts: Pt[] = [a];
    if (inset > 0.2 && lockDepth > 0.2) {
        const earTip = Math.min(inset * 0.4, 1.5);
        pts.push(add(add(a, scale(u, earTip)), scale(out, lockDepth * 0.6)));
        pts.push(add(add(a, scale(u, inset)), scale(out, lockDepth)));
    } else if (inset > 0.2) {
        pts.push(add(a, scale(u, inset)));
    }

    const leftStart = add(a, scale(u, inset));
    const rightEnd = sub(b, scale(u, inset));

    if (r > 0.5) {
        const c1 = add(add(leftStart, scale(u, r)), scale(out, height - r));
        const c2 = add(sub(rightEnd, scale(u, r)), scale(out, height - r));
        // Sweep from side edge (-u from center) to outer edge (+out from center).
        const sideLeftA = uAngle + Math.PI;
        const sideRightA = uAngle;
        let d1 = baseAngle - sideLeftA;
        while (d1 > Math.PI) d1 -= 2 * Math.PI;
        while (d1 < -Math.PI) d1 += 2 * Math.PI;
        let d2 = sideRightA - baseAngle;
        while (d2 > Math.PI) d2 -= 2 * Math.PI;
        while (d2 < -Math.PI) d2 += 2 * Math.PI;
        pts.push(...arcPoints(c1, r, sideLeftA, sideLeftA + d1, segs));
        pts.push(...arcPoints(c2, r, baseAngle, baseAngle + d2, segs));
    } else {
        pts.push(add(leftStart, scale(out, height)), add(rightEnd, scale(out, height)));
    }

    if (inset > 0.2 && lockDepth > 0.2) {
        const earTip = Math.min(inset * 0.4, 1.5);
        pts.push(add(sub(b, scale(u, inset)), scale(out, lockDepth)));
        pts.push(add(sub(b, scale(u, earTip)), scale(out, lockDepth * 0.6)));
    } else if (inset > 0.2) {
        pts.push(sub(b, scale(u, inset)));
    }
    pts.push(b);
    return pts;
}

/**
 * Returns points replacing straight edge a→b with a centred semicircular thumb notch
 * bulging towards `inward` by `radius` (points exclude `a` and `b` or start at `a` and end at `b`).
 */
export function edgeWithThumbNotch(a: Pt, b: Pt, inward: Pt, radius: number, segments = 10): Pt[] {
    const len = distance(a, b);
    const r = Math.min(radius, len * 0.22);
    if (r < 2) return [a, b];
    const u = scale(sub(b, a), 1 / len);
    const mid = add(a, scale(u, len / 2));
    const left = sub(mid, scale(u, r));
    const aStart = Math.atan2(left.y - mid.y, left.x - mid.x);
    const aMid = Math.atan2(inward.y, inward.x);
    let delta = aMid - aStart;
    while (delta > Math.PI) delta -= 2 * Math.PI;
    while (delta < -Math.PI) delta += 2 * Math.PI;
    return [a, ...arcPoints(mid, r, aStart, aStart + 2 * delta, segments), b];
}

export const UP = pt(0, -1);
export const DOWN = pt(0, 1);
export const LEFT = pt(-1, 0);
export const RIGHT = pt(1, 0);

export const hinge = (a: Pt, b: Pt) => ({ a, b });
