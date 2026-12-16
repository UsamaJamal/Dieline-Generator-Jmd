import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { arcPoints, pt, rect, round, signedArea, toMm } from '../geometry';
import { buildDielineResult } from '../result';
import { mailerFlapSpecs } from '../mailerFlaps';
import { slot } from './options';
import { clamp, hinge } from './parts';

function orientCw(poly: Pt[]): Pt[] {
    return signedArea(poly) < 0 ? [...poly].reverse() : poly;
}

/** Dust flap with root relief setbacks (`R2`), angled taper (`deg`), and rounded outer corners (`radius`). */
function lidDustFlap(a: Pt, b: Pt, outX: -1 | 1, depth: number, taperDeg: number, radius: number, rootRelief: number): Pt[] {
    const y0 = Math.min(a.y, b.y) + rootRelief;
    const y1 = Math.max(a.y, b.y) - rootRelief;
    const effSpan = y1 - y0;
    const taper = Math.min(Math.tan((taperDeg * Math.PI) / 180) * depth, Math.max(0, effSpan / 2 - 4));
    const r = Math.min(radius, depth * 0.75, (effSpan - 2 * taper) / 2 - 0.5);
    const xH = a.x;
    const xOut = xH + outX * depth;
    const yTopIn = y0 + taper;
    const yBotIn = y1 - taper;

    const pts: Pt[] = [pt(xH, Math.min(a.y, b.y)), pt(xH, y0)];
    if (r > 1) {
        const cx = xOut - outX * r;
        const slopeAngle = Math.atan2(taper, depth);
        if (outX === -1) {
            const topStart = -Math.PI / 2 - slopeAngle;
            pts.push(...arcPoints(pt(cx, yTopIn + r), r, topStart, -Math.PI, 5));
            pts.push(...arcPoints(pt(cx, yBotIn - r), r, Math.PI, Math.PI / 2 + slopeAngle, 5));
        } else {
            const topStart = -Math.PI / 2 + slopeAngle;
            pts.push(...arcPoints(pt(cx, yTopIn + r), r, topStart, 0, 5));
            pts.push(...arcPoints(pt(cx, yBotIn - r), r, 0, Math.PI / 2 - slopeAngle, 5));
        }
    } else {
        pts.push(pt(xOut, yTopIn), pt(xOut, yBotIn));
    }
    pts.push(pt(xH, y1), pt(xH, Math.max(a.y, b.y)));
    return orientCw(pts);
}

/**
 * Elliptical quarter-round front closure tuck ear (`FTL` / `FTR` in Pacdora 15001006):
 * starts near top chamfer of `FT`, sweeps smoothly outward by `earW` via an elliptical
 * curve, rounds at bottom corner with `earR`, and returns cleanly to the bottom relief slit.
 */
function frontClosureEar(xHinge: number, yTop: number, yBottom: number, outX: -1 | 1, earW: number, earR: number): Pt[] {
    const h = yBottom - yTop;
    const r = Math.min(earR, earW * 0.45, h * 0.45);
    const ellH = Math.max(4, h - r);
    const pts: Pt[] = [pt(xHinge, yTop)];
    const steps = 10;
    for (let i = 1; i <= steps; i++) {
        const theta = (i / steps) * (Math.PI / 2);
        const ex = xHinge + outX * earW * Math.sin(theta);
        const ey = yTop + ellH * (1 - Math.cos(theta));
        pts.push(pt(ex, ey));
    }
    if (r > 1) {
        const cx = xHinge + outX * (earW - r);
        const cy = yBottom - r;
        if (outX === -1) {
            pts.push(...arcPoints(pt(cx, cy), r, -Math.PI, (-Math.PI / 2) * 3, 5));
        } else {
            pts.push(...arcPoints(pt(cx, cy), r, 0, Math.PI / 2, 5));
        }
    } else {
        pts.push(pt(xHinge + outX * earW, yBottom));
    }
    pts.push(pt(xHinge, yBottom));
    return orientCw(pts);
}

/**
 * Inner side wall (`BL1` / `BR1`) with end setbacks (`sx`) and `K = 2` projecting locking
 * tabs (`tabW`) with angled lead-in shoulders that snap into the base pill slots.
 */
function innerSideWithTabs(
    xHinge: number,
    y0: number,
    y1: number,
    outX: -1 | 1,
    width: number,
    sx: number,
    slotCenters: number[],
    tabW: number,
    tabDepth: number,
): Pt[] {
    const ys = y0 + sx;
    const ye = y1 - sx;
    const xEdge = xHinge + outX * width;
    const xTab = xEdge + outX * tabDepth;
    const lead = Math.min(3, tabW * 0.15, tabDepth);

    const pts: Pt[] = [pt(xHinge, ys), pt(xHinge, ye), pt(xEdge, ye)];
    const sorted = [...slotCenters].sort((a, b) => b - a);
    for (const yc of sorted) {
        const half = tabW / 2;
        const yb = yc + half;
        const ya = yc - half;
        if (yb >= ye - 1 || ya <= ys + 1) continue;
        pts.push(pt(xEdge, yb), pt(xTab, yb - lead), pt(xTab, ya + lead), pt(xEdge, ya));
    }
    pts.push(pt(xEdge, ys));
    return orientCw(pts);
}

/**
 * Mailer box (`Aircraft` / FEFCO 0427, matching Pacdora 15001006):
 *
 * - Tray base (`base`) with `K = 2` rounded pill slots along each side crease
 * - Back wall (`back`) + back corner flaps (`ear-back-left/right`)
 * - Recessed single front wall (`front`, inset `NX`) + front corner flaps (`ear-front-left/right`, inset `NY`)
 * - Outer side walls (`side-left/right`) + double-score roll-over channels (`side-*-roll`) +
 *   inner side walls (`side-*-inner`) with `2` locking tabs per side that snap into the base slots
 * - Recessed top lid (`lid`) + tapered rounded dust flaps (`lid-dust-left/right`) with root relief fillets
 * - Exterior front closure flap (`lid-front`) folding over the outside of `front` + elliptical
 *   quarter-round front tuck ears (`lid-front-ear-left/right`) that lock inside the front corners
 */
export function mailerPanels(params: BoxParams): Panel[] {
    const L = toMm(params.length, params.unit);
    const W = toMm(params.width, params.unit);
    const D = toMm(params.depth, params.unit);
    const t = toMm(params.thickness, params.unit);
    const details = mailerFlapSpecs(params);

    const rollW = clamp((10 / 3) * t, 2.5, 9);
    const lidInset = clamp(3 * t, 2.5, 9) + clamp(t * 0.4, 0.3, 1.5);
    // Base manufacturing width accommodates outer side walls, front ears, back ears, inner side walls, and dust flaps.
    const Lbase = L + 2 * (lidInset + 1.65 * t);
    const Wbase = W + clamp(1.35 * t, t, 4);
    const Dk = D + clamp(1.35 * t, t, 4);
    const DC = Dk + clamp(t * 0.5, 0.4, 2);
    const tabDepth = details.mailerTabDepth.value;
    const D2 = details.mailerInner.value - tabDepth;

    const sx = details.mailerInnerSetback.value;
    const ny = details.mailerCornerSetback.value;
    const nx = ny / 2;
    const r1 = details.mailerCornerRadius.value;
    const r2 = details.mailerLidRelief.value;

    const earLen = details.mailerCorner.value;
    const slotW = details.mailerSlotLength.value;
    const slotH = details.mailerSlotWidth.value;
    const slotPitch = details.mailerSlotPitch.value;
    const count = details.mailerLockCount.value;
    const slotCenters = Array.from({ length: count }, (_, i) => Wbase / 2 + (i - (count - 1) / 2) * slotPitch);
    const tabW = Math.max(2, slotW - details.mailerTabClearance.value);

    const lidW = Lbase - 2 * lidInset;
    const lidDepth = Wbase + clamp(t, 0.6, 3);
    const dustM = details.mailerLidSide.value;
    const dustR = details.mailerLidRadius.value;

    // Keep the closure ears between the corner flaps and outer side walls in 3D.
    const ftX0 = Math.min(t / 2, nx / 2);
    const ftX1 = Lbase - ftX0;
    const ftH = Dk;
    const ftChamfer = details.mailerFrontChamfer.value;
    const ftEarW = details.mailerFront.value;
    const ftEarR = details.mailerFrontRadius.value;

    const xEarBackL = nx;
    const xEarBackR = Lbase - nx;
    const yBack = -Dk;
    const yLidTop = yBack - lidDepth;
    const yFtTop = yLidTop - ftH;

    // In the reference the outside edge of each rounded slot meets the fold.
    const slotOffset = slotH / 2;
    const baseHoles = [
        ...slotCenters.map((yc) => slot(slotOffset, yc, slotH, slotW)),
        ...slotCenters.map((yc) => slot(Lbase - slotOffset, yc, slotH, slotW)),
    ];

    const backPoly: Pt[] = orientCw([
        ...arcPoints(pt(0, -nx), nx, Math.PI / 2, 0, 8),
        pt(xEarBackL, yBack + r1),
        pt(lidInset, yBack),
        pt(Lbase - lidInset, yBack),
        pt(xEarBackR, yBack + r1),
        ...arcPoints(pt(Lbase, -nx), nx, Math.PI, Math.PI / 2, 8),
    ]);

    const lidPoly: Pt[] = rect(lidInset, yLidTop, lidW, lidDepth);

    const ftPoly: Pt[] = orientCw([
        pt(lidInset, yLidTop),
        pt(ftX0, yLidTop - r1),
        pt(ftX0, yFtTop + ftChamfer),
        pt(ftX0 + ftChamfer, yFtTop),
        pt(ftX1 - ftChamfer, yFtTop),
        pt(ftX1, yFtTop + ftChamfer),
        pt(ftX1, yLidTop - r1),
        pt(Lbase - lidInset, yLidTop),
    ]);

    const frontPoly: Pt[] = orientCw([
        ...arcPoints(pt(0, Wbase + nx), nx, -Math.PI / 2, 0, 8),
        pt(nx, Wbase + Dk),
        pt(Lbase - nx, Wbase + Dk),
        ...arcPoints(pt(Lbase, Wbase + nx), nx, Math.PI, Math.PI * 1.5, 8),
    ]);

    /*
     * Erecting order, the way hands set up a roll-end mailer: front and back walls up, their
     * corner ears in (done before the side walls rise, which they would otherwise cut through),
     * side walls up, then one side and then the other rolled over (both inner walls swing across
     * the box, so together they would meet in a deep box). The lid's dust flaps are folded while
     * the lid still stands upright, so they come down inside the inner walls instead of sweeping
     * over the side walls; the lid closes, the front closure ears fold in, and the closure flap
     * tucks down over the front wall.
     *
     * Rolling a side over: the rim and the inner wall turn together until the inner wall hangs
     * straight down (rim at `ROLL_PRESET`°), then the rim finishes its turn while the inner wall
     * stays upright and slides down past the corner ears, its lock tabs dropping into the base slots.
     */
    const ROLL_PRESET = 70;
    const rollCurve = [
        { at: 0.6, angle: ROLL_PRESET },
        { at: 1, angle: 90 },
    ];
    const innerCurve = [
        { at: 0.6, angle: 180 - ROLL_PRESET },
        { at: 1, angle: 90 },
    ];
    const rollLeft: [number, number] = [0.3, 0.44];
    const rollRight: [number, number] = [0.42, 0.56];

    const panels: Panel[] = [
        {
            id: 'base',
            name: 'Base',
            polygon: rect(0, 0, Lbase, Wbase),
            foldAngle: 0,
            side: 'outside',
            holes: baseHoles,
        },
        {
            id: 'back',
            name: 'Back',
            polygon: backPoly,
            hinge: hinge(pt(0, 0), pt(Lbase, 0)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.14],
            side: 'outside',
        },
        {
            id: 'ear-back-left',
            name: 'Back Corner Flap Left',
            polygon: orientCw([pt(xEarBackL - earLen, yBack + r1), pt(xEarBackL, yBack + r1),
                ...arcPoints(pt(0, -nx), nx, 0, -Math.PI / 2, 8), pt(xEarBackL - earLen, -ny)]),
            hinge: hinge(pt(xEarBackL, yBack + r1), pt(xEarBackL, -nx)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0.06, 0.2],
            side: 'inside',
        },
        {
            id: 'ear-back-right',
            name: 'Back Corner Flap Right',
            polygon: orientCw([pt(xEarBackR, yBack + r1), pt(xEarBackR + earLen, yBack + r1),
                pt(xEarBackR + earLen, -ny), ...arcPoints(pt(Lbase, -nx), nx, -Math.PI / 2, -Math.PI, 8)]),
            hinge: hinge(pt(xEarBackR, yBack + r1), pt(xEarBackR, -nx)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0.06, 0.2],
            side: 'inside',
        },
        {
            id: 'front',
            name: 'Front',
            polygon: frontPoly,
            hinge: hinge(pt(0, Wbase), pt(Lbase, Wbase)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.14],
            side: 'outside',
        },
        {
            id: 'ear-front-left',
            name: 'Front Corner Flap Left',
            polygon: orientCw([pt(nx - earLen, Wbase + ny), ...arcPoints(pt(0, Wbase + nx), nx, Math.PI / 2, 0, 8),
                pt(nx, Wbase + Dk), pt(nx - earLen, Wbase + Dk)]),
            hinge: hinge(pt(nx, Wbase + nx), pt(nx, Wbase + Dk)),
            parentId: 'front',
            foldAngle: 90,
            foldStage: [0.06, 0.2],
            side: 'inside',
        },
        {
            id: 'ear-front-right',
            name: 'Front Corner Flap Right',
            polygon: orientCw([...arcPoints(pt(Lbase, Wbase + nx), nx, Math.PI, Math.PI / 2, 8),
                pt(Lbase - nx + earLen, Wbase + ny), pt(Lbase - nx + earLen, Wbase + Dk), pt(Lbase - nx, Wbase + Dk)]),
            hinge: hinge(pt(Lbase - nx, Wbase + nx), pt(Lbase - nx, Wbase + Dk)),
            parentId: 'front',
            foldAngle: 90,
            foldStage: [0.06, 0.2],
            side: 'inside',
        },
        {
            id: 'side-left',
            name: 'Side Left',
            polygon: rect(-DC, 0, DC, Wbase),
            hinge: hinge(pt(0, 0), pt(0, Wbase)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.2, 0.3],
            side: 'outside',
        },
        {
            id: 'side-left-roll',
            name: 'Side Left Roll Rim',
            polygon: [pt(-DC - rollW, sx), pt(-DC, 0), pt(-DC, Wbase), pt(-DC - rollW, Wbase - sx)],
            hinge: hinge(pt(-DC, 0), pt(-DC, Wbase)),
            parentId: 'side-left',
            foldAngle: 90,
            foldStage: rollLeft,
            foldCurve: rollCurve,
            side: 'outside',
        },
        {
            id: 'side-left-inner',
            name: 'Side Left Inner',
            polygon: innerSideWithTabs(-DC - rollW, 0, Wbase, -1, D2, sx, slotCenters, tabW, tabDepth),
            hinge: hinge(pt(-DC - rollW, sx), pt(-DC - rollW, Wbase - sx)),
            parentId: 'side-left-roll',
            foldAngle: 90,
            foldStage: rollLeft,
            foldCurve: innerCurve,
            side: 'inside',
        },
        {
            id: 'side-right',
            name: 'Side Right',
            polygon: rect(Lbase, 0, DC, Wbase),
            hinge: hinge(pt(Lbase, 0), pt(Lbase, Wbase)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.2, 0.3],
            side: 'outside',
        },
        {
            id: 'side-right-roll',
            name: 'Side Right Roll Rim',
            polygon: [pt(Lbase + DC, 0), pt(Lbase + DC + rollW, sx), pt(Lbase + DC + rollW, Wbase - sx), pt(Lbase + DC, Wbase)],
            hinge: hinge(pt(Lbase + DC, 0), pt(Lbase + DC, Wbase)),
            parentId: 'side-right',
            foldAngle: 90,
            foldStage: rollRight,
            foldCurve: rollCurve,
            side: 'outside',
        },
        {
            id: 'side-right-inner',
            name: 'Side Right Inner',
            polygon: innerSideWithTabs(Lbase + DC + rollW, 0, Wbase, 1, D2, sx, slotCenters, tabW, tabDepth),
            hinge: hinge(pt(Lbase + DC + rollW, sx), pt(Lbase + DC + rollW, Wbase - sx)),
            parentId: 'side-right-roll',
            foldAngle: 90,
            foldStage: rollRight,
            foldCurve: innerCurve,
            side: 'inside',
        },
        {
            id: 'lid',
            name: 'Top Lid',
            polygon: lidPoly,
            hinge: hinge(pt(lidInset, yBack), pt(Lbase - lidInset, yBack)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0.64, 0.8],
            side: 'outside',
        },
        {
            id: 'lid-dust-left',
            name: 'Lid Dust Flap Left',
            polygon: lidDustFlap(pt(lidInset, yLidTop), pt(lidInset, yBack), -1, dustM, details.mailerLidAngle.value, dustR, r2),
            hinge: hinge(pt(lidInset, yLidTop + r2), pt(lidInset, yBack - r2)),
            parentId: 'lid',
            foldAngle: 90,
            foldStage: [0.56, 0.64],
            foldBiasDeg: 0.4,
            side: 'inside',
        },
        {
            id: 'lid-dust-right',
            name: 'Lid Dust Flap Right',
            polygon: lidDustFlap(pt(Lbase - lidInset, yLidTop), pt(Lbase - lidInset, yBack), 1, dustM, details.mailerLidAngle.value, dustR, r2),
            hinge: hinge(pt(Lbase - lidInset, yLidTop + r2), pt(Lbase - lidInset, yBack - r2)),
            parentId: 'lid',
            foldAngle: 90,
            foldStage: [0.56, 0.64],
            foldBiasDeg: 0.4,
            side: 'inside',
        },
        {
            id: 'lid-front',
            name: 'Front Closure Flap',
            polygon: ftPoly,
            hinge: hinge(pt(lidInset, yLidTop), pt(Lbase - lidInset, yLidTop)),
            parentId: 'lid',
            foldAngle: 90,
            foldStage: [0.88, 1],
            side: 'outside',
        },
        {
            id: 'lid-front-ear-left',
            name: 'Front Closure Ear Left',
            polygon: frontClosureEar(ftX0, yFtTop + ftChamfer, yLidTop - r1, -1, ftEarW, ftEarR),
            hinge: hinge(pt(ftX0, yFtTop + ftChamfer), pt(ftX0, yLidTop - r1)),
            parentId: 'lid-front',
            foldAngle: 90,
            foldStage: [0.8, 0.88],
            side: 'inside',
        },
        {
            id: 'lid-front-ear-right',
            name: 'Front Closure Ear Right',
            polygon: frontClosureEar(ftX1, yFtTop + ftChamfer, yLidTop - r1, 1, ftEarW, ftEarR),
            hinge: hinge(pt(ftX1, yFtTop + ftChamfer), pt(ftX1, yLidTop - r1)),
            parentId: 'lid-front',
            foldAngle: 90,
            foldStage: [0.8, 0.88],
            side: 'inside',
        },
    ];

    return panels;
}

export function generateMailer(params: BoxParams): DielineResult {
    const L = toMm(params.length, params.unit);
    const W = toMm(params.width, params.unit);
    const D = toMm(params.depth, params.unit);
    const t = toMm(params.thickness, params.unit);
    const rollW = clamp((10 / 3) * t, 2.5, 9);
    const lidInset = clamp(3 * t, 2.5, 9) + clamp(t * 0.4, 0.3, 1.5);
    const Lbase = L + 2 * (lidInset + 1.65 * t);
    const Wbase = W + clamp(1.35 * t, t, 4);
    const Dk = D + clamp(1.35 * t, t, 4);
    return buildDielineResult(mailerPanels(params), {
        bleed: mailerFlapSpecs(params).bleed.value,
        foldPlane: 'center',
        sizes: {
            inner: { length: round(L), width: round(W), depth: round(D) },
            knife: { length: round(Lbase), width: round(Wbase), depth: round(Dk) },
            outer: { length: round(Lbase + t), width: round(Wbase + 2 * t), depth: round(Dk + t) },
            foldOffset: round(rollW),
        },
    });
}
