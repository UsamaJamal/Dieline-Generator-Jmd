import type { BoxParams, DielineResult, Pt } from '../../../types/design';
import { arcPoints, polygonToPath, pt } from '../geometry';
import { generateFourCornerTray } from './folding-extra';

export const FOUR_CORNER_120100_E15 = 'pacdora-120100-manufacture-e15-180x120x50';

export function generateMeasuredFourCorner120100(
    params: BoxParams,
    selection: { profile?: string; material?: string; sizeMode?: string },
): DielineResult | undefined {
    if (selection.profile !== FOUR_CORNER_120100_E15 || selection.material !== 'corrugated-e' || selection.sizeMode !== 'manufacture' ||
        params.style !== 'four-corner-tray' || params.unit !== 'mm' || params.construction !== 'folding' ||
        params.length !== 180 || params.width !== 120 || params.depth !== 50 || params.thickness !== 1.5 ||
        Object.keys(params.options ?? {}).length || Object.keys(params.flapSizes ?? {}).length) return undefined;

    const { length: L, width: W, depth: D, thickness: t } = params;
    const R = 5, thumb = 7.5, b = 5, a = (3 * Math.PI) / 180, m = Math.tan(a);
    const rise = 1 / Math.cos(a), angle = Math.PI / 2 - a;
    const width = L + 2 * D, height = W + 2 * D, xMid = width / 2, yMid = height / 2;
    const slot = pt(L + D, D), topShoulder = slot.x - t, sideRoot = slot.y + t;
    const c1 = pt(width - R, (D + t) * m + R * (rise - m));
    const c2 = pt(width - R, D - t * rise - D * m - R * (rise - m));

    const symmetric = (rightTop: Pt[], bottomNotch: Pt[], topNotch: Pt[]): Pt[] => {
        const y = (p: Pt) => pt(p.x, height - p.y), x = (p: Pt) => pt(width - p.x, p.y);
        const rightBottom = rightTop.map(y).reverse();
        return [...rightTop, ...rightBottom, ...bottomNotch, ...rightBottom.map(x).reverse(), ...rightTop.map(x).reverse(), ...topNotch];
    };
    const cutPath = polygonToPath(symmetric([
        pt(xMid + thumb, 0), pt(topShoulder, 0),
        ...arcPoints(c1, R, -angle, 0, 48),
        ...arcPoints(c2, R, 0, angle, 48),
        ...arcPoints(slot, t, -Math.PI / 2 - a, -3 * Math.PI / 2, 80),
        pt(width, sideRoot + D * m), pt(width, yMid),
    ], arcPoints(pt(xMid, height), thumb, 0, -Math.PI, 96), arcPoints(pt(xMid, 0), thumb, Math.PI, 0, 96)));

    const radial = (c: Pt, r: number, angle: number) => pt(c.x + r * Math.cos(angle), c.y + r * Math.sin(angle));
    const q = (a: Pt, h: Pt, c: Pt, t: number) => {
        const u = 1 - t;
        return pt(u * u * a.x + 2 * t * u * h.x + t * t * c.x, u * u * a.y + 2 * t * u * h.y + t * t * c.y);
    };
    const quad = (p0: Pt, hold: Pt, p2: Pt, end = 1): Pt[] => Array.from({length: 49}, (_, i) => q(p0,hold,p2,end*i/48));
    const roundQ = (centre: Pt, radius: number, s: number, e: number) => {
        const rControl = radius / Math.cos((e - s) / 2);
        return [radial(centre, radius, s), radial(centre, rControl, (s + e) / 2), radial(centre, radius, e)] as const;
    };
    const rr = R + b, rb = thumb - b;
    const outer = roundQ(c2, rr, angle / 2, angle);
    const intercept = (x: number) => sideRoot + (x - slot.x) * m - b * rise;
    // Clip the lower outer flare to the side-wall's independently offset top edge.
    let min = 0, max = 1;
    for (let i = 0; i < 48; i++) {
        const v = (min + max) / 2, p = q(...outer, v);
        if (p.y < intercept(p.x)) min = v; else max = v;
    }
    const bleedTop = [
        pt(xMid + rb, -b), pt(topShoulder + b * (rise - 1) / m, -b),
        ...quad(...roundQ(c1, rr, -angle, -angle / 2)),
        ...quad(...roundQ(c1, rr, -angle / 2, 0)),
        ...quad(...roundQ(c2, rr, 0, angle / 2)), ...quad(...outer, (min + max) / 2),
        pt(width + b, intercept(width + b)), pt(width + b, yMid),
    ];
    // The native artwork uses two tangent quadratics on the top left thumb
    // quadrant and one quadrant quadratic on the other three sides.
    const topNotch = [
        ...quad(...roundQ(pt(xMid, 0), rb, Math.PI, 3*Math.PI/4)),
        ...quad(...roundQ(pt(xMid, 0), rb, 3*Math.PI/4, Math.PI/2)),
        ...quad(pt(xMid, rb), pt(xMid+rb, rb), pt(xMid+rb, 0)),
    ];
    const bottomNotch = [
        ...quad(pt(xMid+rb, height), pt(xMid+rb, height-rb), pt(xMid, height-rb)),
        ...quad(pt(xMid, height-rb), pt(xMid-rb, height-rb), pt(xMid-rb, height)),
    ];
    const bleedPath = polygonToPath(symmetric(bleedTop, bottomNotch, topNotch));
    const result = generateFourCornerTray({ ...params, flapSizes: { foldOffset: t, slotRadius: t, bleed: b } });
    return { ...result, cutPath, bleedPath, dxfBleed: true };
}
