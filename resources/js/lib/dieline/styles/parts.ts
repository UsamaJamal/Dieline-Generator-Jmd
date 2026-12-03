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

/** A flap with rounded free corners (and optional asymmetric side tapers), matching Pacdora-style tuck/dust flaps. */
export function roundedFlap(a: Pt, b: Pt, out: Pt, height: number, radius: number, taperA = 0, taperB = taperA): Pt[] {
    const span = distance(a, b);
    const u = scale(sub(b, a), 1 / span);
    const r = Math.max(0, Math.min(radius, height * 0.48, (span - taperA - taperB) * 0.45));
    const p1 = add(add(a, scale(out, height)), scale(u, taperA));
    const p2 = sub(add(b, scale(out, height)), scale(u, taperB));
    if (r <= 0.2) return [a, p1, p2, b];

    const steps = 4;
    const arc = (center: Pt, startAngle: number, endAngle: number): Pt[] => {
        const pts: Pt[] = [];
        for (let i = 0; i <= steps; i++) {
            const ang = startAngle + ((endAngle - startAngle) * i) / steps;
            pts.push(add(add(center, scale(u, Math.cos(ang) * r)), scale(out, Math.sin(ang) * r)));
        }
        return pts;
    };

    const c1 = add(add(p1, scale(u, r)), scale(out, -r));
    const c2 = add(sub(p2, scale(u, r)), scale(out, -r));
    return [a, ...arc(c1, Math.PI, Math.PI / 2), ...arc(c2, Math.PI / 2, 0), b];
}

/**
 * Pacdora-style tuck flap: small relief step inward at both ends of the lid crease,
 * then straight sides up to rounded top corners.
 */
function reliefCorner(corner: Pt, along: Pt, out: Pt, drop: number, available: number): Pt[] {
    const r = Math.min(drop * 0.7, available * 0.5);
    if (r <= 0) return [corner];
    const center = sub(sub(corner, scale(along, r)), scale(out, r));
    return Array.from({ length: 5 }, (_, i) => {
        const angle = (i * Math.PI) / 8;
        return add(add(center, scale(along, r * Math.sin(angle))), scale(out, r * Math.cos(angle)));
    });
}

export function pacdoraLidPolygon(a: Pt, b: Pt, out: Pt, height: number, slit: number, drop: number): Pt[] {
    const span = distance(a, b);
    const u = scale(sub(b, a), 1 / span);
    const s = Math.min(slit, span * 0.2);
    const d = Math.min(drop, height * 0.2);
    const topA = add(a, scale(out, height));
    const topB = add(b, scale(out, height));
    return [
        a,
        topA,
        ...reliefCorner(add(topA, scale(u, s)), u, out, d, s),
        sub(add(topA, scale(u, s)), scale(out, d)),
        sub(sub(topB, scale(u, s)), scale(out, d)),
        ...reliefCorner(sub(topB, scale(u, s)), scale(u, -1), out, d, s).reverse(),
        topB,
        b,
    ];
}

export function pacdoraTuckFlap(a: Pt, b: Pt, out: Pt, height: number, radius: number, tuckIn = 1.2, slit = 6, drop = 1.5): Pt[] {
    const span = distance(a, b);
    const u = scale(sub(b, a), 1 / span);
    const inset = Math.min(tuckIn, span * 0.05);
    const s = Math.min(Math.max(inset + 1, slit), span * 0.2);
    const d = Math.min(drop, height * 0.25);
    const r = Math.max(0, Math.min(radius, height * 0.72, (span - inset * 2) * 0.45));
    const steps = 6;
    const arc = (center: Pt, startAngle: number, endAngle: number): Pt[] => {
        const pts: Pt[] = [];
        for (let i = 0; i <= steps; i++) {
            const ang = startAngle + ((endAngle - startAngle) * i) / steps;
            pts.push(add(add(center, scale(u, Math.cos(ang) * r)), scale(out, Math.sin(ang) * r)));
        }
        return pts;
    };

    const aIn = add(a, scale(u, inset));
    const bIn = sub(b, scale(u, inset));
    const c1 = add(add(aIn, scale(out, height - r)), scale(u, r));
    const c2 = sub(add(bIn, scale(out, height - r)), scale(u, r));
    return [
        aIn,
        ...arc(c1, Math.PI, Math.PI / 2),
        ...arc(c2, Math.PI / 2, 0),
        bIn,
        ...reliefCorner(sub(b, scale(u, s)), scale(u, -1), out, d, s - inset),
        sub(sub(b, scale(u, s)), scale(out, d)),
        sub(add(a, scale(u, s)), scale(out, d)),
        ...reliefCorner(add(a, scale(u, s)), u, out, d, s - inset).reverse(),
    ];
}

/**
 * Pacdora tuck crease proportions (mm): the lid's ears carry on `TUCK_DROP` past the crease, so the
 * tuck's shoulders are cut that far below it; the nick at each shoulder runs `TUCK_NICK` on into
 * the lid; the tuck's sides sit `TUCK_INSET` in from the lid's.
 */
export const TUCK_DROP = 0.5;
export const TUCK_NICK = 0.4;
export const TUCK_INSET = 0.5;

/**
 * The nicks at the shoulders of a Pacdora tuck crease: a short cut at each end of the crease,
 * square to it, running from the shoulder cut (the lid's ears, `drop` past the crease) across the
 * crease and `nick` into the lid. `a` and `b` are the lid's top corners (the tuck flap's base),
 * `out` points into the flap; `slit` is the shoulder width given to the lid and tuck polygons.
 */
export function tuckShoulderSlits(a: Pt, b: Pt, out: Pt, slit: number, drop: number, nick: number): { a: Pt; b: Pt }[] {
    const span = distance(a, b);
    const u = scale(sub(b, a), 1 / span);
    const s = Math.min(slit, span * 0.2);
    const depth = drop + nick;
    return [add(a, scale(u, s)), sub(b, scale(u, s))].map((p) => ({ a: p, b: sub(p, scale(out, depth)) }));
}

/**
 * Pacdora-style asymmetric dust flap:
 * - Lid side: small relief notch at the base, nearly vertical straight edge to a crisp top corner.
 * - Far side: vertical step + 45° shoulder at the base, angled taper up to a large rounded corner.
 *   `relief` (mm) leans that step in from the corner, so a tuck curling in past square while it
 *   slides down the wall next to it clears the flap's foot.
 */
export function pacdoraDustFlap(a: Pt, b: Pt, out: Pt, height: number, lidAtA: boolean, relief = 0): Pt[] {
    const span = distance(a, b);
    const u = scale(sub(b, a), 1 / span);
    const notchH = Math.min(3.5, height * 0.12);
    const notchIn = Math.min(2, span * 0.04);
    const lidTopIn = Math.min(4.5, span * 0.08);
    const stepH = Math.min(3, height * 0.1);
    const stepDiag = Math.min(3, height * 0.1, span * 0.06);
    const farTopIn = Math.min(span * 0.28, height * 0.42);
    const lean = Math.min(relief, stepDiag * 0.6);
    const r = Math.max(0, Math.min(10, height * 0.3, (span - lidTopIn - farTopIn) * 0.45));

    const steps = 5;
    const arc = (center: Pt, startAngle: number, endAngle: number): Pt[] => {
        const pts: Pt[] = [];
        for (let i = 0; i <= steps; i++) {
            const ang = startAngle + ((endAngle - startAngle) * i) / steps;
            pts.push(add(add(center, scale(u, Math.cos(ang) * r)), scale(out, Math.sin(ang) * r)));
        }
        return pts;
    };

    if (lidAtA) {
        const pNotch = add(add(a, scale(out, notchH)), scale(u, notchIn));
        const pLidTop = add(add(a, scale(out, height)), scale(u, lidTopIn));
        const pFarTop = sub(add(b, scale(out, height)), scale(u, farTopIn));
        const cFar = sub(pFarTop, scale(out, r));
        const pStep2 = sub(add(b, scale(out, stepH + stepDiag)), scale(u, stepDiag));
        const pStep1 = sub(add(b, scale(out, stepH)), scale(u, lean));
        return [a, pNotch, pLidTop, ...arc(cFar, Math.PI / 2, 0), pStep2, pStep1, b];
    }

    const pStep1 = add(add(a, scale(out, stepH)), scale(u, lean));
    const pStep2 = add(add(a, scale(out, stepH + stepDiag)), scale(u, stepDiag));
    const pFarTop = add(add(a, scale(out, height)), scale(u, farTopIn));
    const cFar = sub(pFarTop, scale(out, r));
    const pLidTop = sub(add(b, scale(out, height)), scale(u, lidTopIn));
    const pNotch = sub(add(b, scale(out, notchH)), scale(u, notchIn));
    return [a, pStep1, pStep2, ...arc(cFar, Math.PI, Math.PI / 2), pLidTop, pNotch, b];
}

export const UP = pt(0, -1);
export const DOWN = pt(0, 1);
export const LEFT = pt(-1, 0);
export const RIGHT = pt(1, 0);

export const hinge = (a: Pt, b: Pt) => ({ a, b });
