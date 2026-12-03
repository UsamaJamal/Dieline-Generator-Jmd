import type { BoxParams, Pt } from '../../../types/design';
import { add, distance, pt, scale, sub, toMm } from '../geometry';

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
        add(topA, scale(u, s)),
        sub(add(topA, scale(u, s)), scale(out, d)),
        sub(sub(topB, scale(u, s)), scale(out, d)),
        sub(topB, scale(u, s)),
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
        sub(b, scale(u, s)),
        sub(sub(b, scale(u, s)), scale(out, d)),
        sub(add(a, scale(u, s)), scale(out, d)),
        add(a, scale(u, s)),
    ];
}

/**
 * Pacdora-style asymmetric dust flap:
 * - Lid side: small relief notch at the base, nearly vertical straight edge to a crisp top corner.
 * - Far side: vertical step + 45° shoulder at the base, angled taper up to a large rounded corner.
 */
export function pacdoraDustFlap(a: Pt, b: Pt, out: Pt, height: number, lidAtA: boolean): Pt[] {
    const span = distance(a, b);
    const u = scale(sub(b, a), 1 / span);
    const notchH = Math.min(3.5, height * 0.12);
    const notchIn = Math.min(2, span * 0.04);
    const lidTopIn = Math.min(4.5, span * 0.08);
    const stepH = Math.min(3, height * 0.1);
    const stepDiag = Math.min(3, height * 0.1, span * 0.06);
    const farTopIn = Math.min(span * 0.28, height * 0.42);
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
        const pStep1 = add(b, scale(out, stepH));
        return [a, pNotch, pLidTop, ...arc(cFar, Math.PI / 2, 0), pStep2, pStep1, b];
    }

    const pStep1 = add(a, scale(out, stepH));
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
