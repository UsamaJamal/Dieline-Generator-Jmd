import { customMailerGrade, customMailerManufacture, mailer150010Stock, mailer150010Knife } from './mailer150010Stock';
import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { arcPoints, polygonsToPath, pt, rect, round, signedArea, toMm } from '../geometry';
import { svgPathToPolylines } from '../svgPath';
import square15001001 from '../reference/square-15001001-editor.json';
import { squarePanels, squareStock } from './square15001001Stock';
import { buildDielineResult } from '../result';
import { resolveFlaps } from '../flaps';
import { fefco0427Channel, fefco0427EffectiveParams, fefco0427RecordedOffsets, mailerFlapSpecs, sweetBoxIsPaper, sweetBoxRim } from '../mailerFlaps';
import { roundedRect, slot } from './options';
import { clamp, dims, fillet, hinge } from './parts';
import { flipCoverRim } from '../flipCoverBoard';
import { gift15001103Sheet } from './gift15001103Editor';
import { gift15001103Row } from './gift15001103Profile';
import { gift15001103Bleed } from './gift15001103Bleed';
import { paper150011 } from './paper150011';
import { corrugated150011 } from './corrugated150011';
import { isFlipInsert150170E } from './flipInsert150170Profile';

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

/** Tangent lid dust flap measured from the 15001002/150011 E-flute DXF exports. */
function recordedELidDustFlap(a: Pt, b: Pt, outX: -1 | 1, depth: number, radius: number, relief: number): Pt[] {
    const y0 = Math.min(a.y, b.y), span = Math.abs(a.y - b.y);
    // The exported MT1/back and MT/front slopes are 19 and 20 degrees.
    // Their 1.5 mm root reliefs meet the 15 mm corner arcs tangentially.
    const startAngle = 20 * Math.PI / 180, endAngle = 19 * Math.PI / 180;
    const centerAt = (angle: number) => {
        const uRoot = relief * (1 - Math.sin(angle)), vRoot = relief * Math.cos(angle);
        const uTangent = depth - radius + radius * Math.sin(angle);
        return vRoot + Math.tan(angle) * (uTangent - uRoot) + radius * Math.cos(angle);
    };
    const startCenter = centerAt(startAngle), endCenter = centerAt(endAngle);
    const place = (p: Pt) => pt(a.x + outX * p.x, y0 + p.y);
    const local = [
        ...arcPoints(pt(relief, 0), relief, Math.PI, Math.PI / 2 + startAngle, 24),
        ...arcPoints(pt(depth - radius, startCenter), radius, -Math.PI / 2 + startAngle, 0, 30).slice(1),
        ...arcPoints(pt(depth - radius, span - endCenter), radius, 0, Math.PI / 2 - endAngle, 30).slice(1),
        ...arcPoints(pt(relief, span), relief, 3 * Math.PI / 2 - endAngle, Math.PI, 24).slice(1),
    ];
    return orientCw(local.map(place));
}

/**
 * Elliptical quarter-round front closure tuck ear (`FTL` / `FTR` in Pacdora 15001006):
 * starts near top chamfer of `FT`, sweeps smoothly outward by `earW` via an elliptical
 * curve, rounds at bottom corner with `earR`, and returns cleanly to the bottom relief slit.
 */
function frontClosureEar(xHinge: number, yTop: number, yBottom: number, outX: -1 | 1, earW: number, earR: number, fine = 1): Pt[] {
    const h = yBottom - yTop;
    const r = Math.min(earR, earW * 0.45, h * 0.45);
    const ellH = Math.max(4, h - r);
    const pts: Pt[] = [pt(xHinge, yTop)];
    const steps = Math.round(10 * fine);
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
            pts.push(...arcPoints(pt(cx, cy), r, -Math.PI, (-Math.PI / 2) * 3, Math.round(5 * fine)));
        } else {
            pts.push(...arcPoints(pt(cx, cy), r, 0, Math.PI / 2, Math.round(5 * fine)));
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
    tabLead: number,
): Pt[] {
    const ys = y0 + sx;
    const ye = y1 - sx;
    const xEdge = xHinge + outX * width;
    const xTab = xEdge + outX * tabDepth;
    const lead = Math.min(tabLead, tabW * 0.15, tabDepth);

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
export const mailerPanels = (params: BoxParams): Panel[] => rollEndPanels(mailerSizes(params));

/** What a roll end box is cut to (mm). `Lbase` × `Wbase` is its base, from crease to crease. */
export type RollEndSizes = {
    Lbase: number;
    Wbase: number;
    /** Heights of the back wall, the front wall, the outer side walls (DC) and the inner ones (D2). */
    back: number;
    front: number;
    DC: number;
    D2: number;
    rollW: number;
    /** How far in from the side creases the corner flaps of the back and front wall fold, and start (ny). */
    nx: number;
    nxFront: number;
    ny: number;
    sx: number;
    /** The round in the slots' corners; half their width, as a rule. */
    slotR?: number;
    /** 15001103 default 1.5 and 3 mm drawings only. */
    measuredGift?: boolean;
    /** 15001001 catalogue E-flute drawing only. */
    measuredSquare?: boolean;
    /** 150170 catalogue E-flute drawing only. */
    measuredInsert?: boolean;
    r1: number;
    earLen: number;
    slotW: number;
    slotH: number;
    slotCenters: number[];
    /** 0427 paperboard only: the base slots are open slits on the side creases, not enclosed holes. */
    slotSlits?: { depth: number; inset: number };
    tabW: number;
    tabDepth: number;
    /** How far each side of a lock tab slants in to its tip, at most. */
    tabLead: number;
    /** The lower return has a narrower tab foot on the 15001103 E drawing. */
    oppositeTab?: { width: number; lead: number };
    lidInset: number;
    lidDepth: number;
    dustFlap: (a: Pt, b: Pt, outX: -1 | 1) => Pt[];
    /** How far from the lid's ends the creases of its side flaps start. */
    dustStart: number;
    /** Small rounds cut square to the wall where the lid and its front flap narrow, or (false) a slant there. */
    roundedSteps: boolean;
    /** How many times finer than a mailer's the curves of the front flap's side flaps are. */
    fine: number;
    /** The lid's front flap: how far in from the base's sides it starts, its height and corners; its side flaps. */
    ftInset: number;
    ftH: number;
    ftChamfer: number;
    ftEarW: number;
    ftEarR: number;
    /** How far (degrees) the inner side walls lean out to the outer ones, their tabs well within the slots. */
    lean: number;
    /** Both sides rolled over together and the lid tipped back while its front flap's side flaps fold, as Pacdora shows the open square mailer. */
    tipsBack?: boolean;
    /** Both side walls are rolled over at once, where their inner walls can pass each other. */
    rollsTogether?: boolean;
    /** How far the rim has turned (degrees) when the inner wall hangs straight down; 70 when not given. */
    rollPreset?: number;
};

// 150010, 315 × 202 × 62 entered on Pacdora. Manufacture uses the
// matching knife dimensions, whereas the separate B Inside export uses 343 × 206 × 66.
// These are width/height calibrations only; see docs/pacdora-live-fixture-notes.md.
function standardMailerExtent(params: BoxParams, L: number, W: number, D: number, t: number, length: number, width: number, depth: number) {
    if (params.style !== 'mailer' || params.construction !== 'corrugated'
        || Object.values(params.options ?? {}).some(Boolean)
        || Object.values(params.flapSizes ?? {}).some(value => value !== undefined)) return undefined;
    const close = (a: number, b: number) => Math.abs(a - b) < .001;
    if (close(t, 3) && close(L, 315) && close(W, 202) && close(D, 62)) return { length: 343, width: 629, height: 610 };
    if (!close(length, 315) || !close(width, 202) || !close(depth, 62)) return undefined;
    if (close(t, .5)) return { length: 315, width: 566, height: 590 };
    if (close(t, 1.5)) return { length: 315, width: 576, height: 590 };
    if (close(t, 3)) return { length: 315, width: 585, height: 590 };
    if (close(t, .33)) return { length: 315, width: 566, height: 589.83 }; // saved screen measurement, not a DXF
}

function mailerSizes(params: BoxParams): RollEndSizes {
    const L = toMm(params.length, params.unit);
    const W = toMm(params.width, params.unit);
    const D = toMm(params.depth, params.unit);
    const t = toMm(params.thickness, params.unit);
    const details = mailerFlapSpecs(params);

    const custom = customMailerManufacture(params);
    const grade = customMailerGrade(params);
    const profile = grade && grade.t === t ? grade : undefined;
    const sweet = !!params.options?.sweetBox;
    const recordedE = Math.abs(t - 1.5) < 1e-6 && (
        (sweet && L === 315 && W === 202 && D === 80)
        || (!!params.options?.fefco0427 && L === 315 && W === 202 && D === 62));
    // 0427 paperboard has no roll channel, like Sweet paper (capture
    // 2026-12-29: white 210 g design 589.77 x 564.5, not 590 x 571);
    // corrugated rim steps by grade: 5 at E 1.5, 15 at A 5.
    // 150010 roll channel by grade (315 x 202 x 62 manufacture, every
    // stock): paperboard none, N/F 3.5, E 5, B 9, C/BE 12, A 15, so a
    // custom mid caliper keeps its grade's rim and the design width
    // L + 2(D + rim + inner) steps only at grade boundaries. The
    // double-wall grades Pacdora enables at large sizes continue the
    // 3t line past A (BB 18, BC 21, AB 24; not separately measured).
    // 150010 live 2026-12-31: t <= 0.8 is the paper shape even in custom
    // corrugated / N-flute (566 x 589.8 at 315 x 202 x 62, no enclosed
    // slots); t 0.9 returns slots at 572 wide (rim 3), N 1.0 is 573.
    const rollW = sweet ? (sweetBoxIsPaper(params) ? 0 : sweetBoxRim(t)) : params.options?.fefco0427 ? (sweetBoxIsPaper(params) ? 0 : t < 0.8 ? clamp((10 / 3) * t, 2.5, 6) : fefco0427Channel(t)) : custom ? (sweetBoxIsPaper(params) || t <= 0.8 ? 0 : t < 1 ? 3 : t > 5 ? 3 * t : sweetBoxRim(t)) : profile?.rim ?? clamp((10 / 3) * t, 2.5, 9);
    const lidInset = recordedE ? 5 : clamp(3 * t, 2.5, 9) + clamp(t * 0.4, 0.3, 1.5);
    // Base manufacturing width accommodates outer side walls, front ears, back ears, inner side walls, and dust flaps.
    const manufacture = custom || params.options?.sweetBox || params.options?.fefco0427;
    const rawLength = manufacture ? L : L + 2 * (lidInset + 1.65 * t);
    const Wbase = manufacture ? W : W + clamp(1.35 * t, t, 4);
    const Dk = manufacture ? D : D + clamp(1.35 * t, t, 4);
    const extent = custom ? undefined : standardMailerExtent(params, L, W, D, t, rawLength, Wbase, Dk);
    const Lbase = extent?.length ?? rawLength;
    // Pacdora 150011 at 315 x 202 x 62, live design by stock: N 1 mm
    // 590 x 572, F 1.2 mm 590.2 x 573, E 1.5 mm 590 x 576, B 3 mm
    // 590 x 585, C/BE 4 mm 590 x 591, A 5 mm 590 x 597. The side stack
    // is outer wall + roll + inner a side (E: 62 + 5 + 63.5 = 130.5,
    // 315 + 2 x 130.5 = 576), so the 0427 outer wall is the depth itself
    // except in the N band, where the live sheet is 1 mm shorter than
    // the F sheet on the same roll/inner: that 0.5 mm a side is taken
    // off the outer wall here as an overall-size calibration. Which
    // panel Pacdora takes it from is not checked (no N flap reading).
    // Sweet Box 15001002 likewise: side wall 80 + rim 5 + inner 81.5
    // = 166.5 a side in E-flute (315 + 2 x 166.5 = 648 design width).
    // 0427 paper White350: DC flap 63.5 with design height 565.5 gives
    // side stack 125.25, so the outer wall carries D - 0.25 in paper.
    const DC = custom || sweet ? Dk : params.options?.fefco0427 ? Dk - (sweetBoxIsPaper(params) ? 0.25 : t >= 0.8 && t <= 1 ? 0.5 : 0) : Dk + clamp(t * 0.5, 0.4, 2); // 0427 N band only, not paper custom 0.8: see the live design sizes above (572 at N 1 mm)
    const tabDepth = details.mailerTabDepth.value;
    const D2 = extent ? (extent.width - Lbase) / 2 - DC - rollW - tabDepth : details.mailerInner.value - tabDepth;

    const sx = details.mailerInnerSetback.value;
    const ny = details.mailerCornerSetback.value;
    // The 150011 E DXF puts its back ear hinge 1.5 mm inside the base
    // and the front one 2.5 mm inside, despite the basic flap UI showing
    // NX/NY = 3. Other 0427 calipers retain the earlier UI-based mapping
    // pending their own exported coordinate comparison.
    const nx = params.options?.fefco0427 && !recordedE ? ny : ny / 2;
    const r1 = recordedE ? 1 : details.mailerCornerRadius.value;
    const r2 = details.mailerLidRelief.value;

    const earLen = details.mailerCorner.value;
    const slotW = details.mailerSlotLength.value;
    const slotH = details.mailerSlotWidth.value;
    const slotPitch = details.mailerSlotPitch.value;
    const count = details.mailerLockCount.value;
    const slotCenters = Array.from({ length: count }, (_, i) => Wbase / 2 + (i - (count - 1) / 2) * slotPitch);
    // Pacdora 150011 API geometry sweep 2026-12-29: paperboard has no
    // enclosed slot holes (holes = [] at every paper caliper); each slot
    // is an open slit on the base side crease, slotW long, stepping in
    // by depth with inset-long diagonal ends. Proven points: depth/inset
    // 0.5/0.75 at t 0.23-0.25, 1/1 at t 0.38-0.62 (also 170/200 mm
    // sheets at t 0.5/0.55), 1.5/1.25 at t 0.65-0.75. The step points
    // inside (0.25, 0.38) and (0.62, 0.65) are not checked; thresholds
    // sit at the last proven point of each band. Corrugated keeps the
    // enclosed pill holes (API holes at E 1.5, exact locally).
    const slotSlits = (params.options?.fefco0427 && sweetBoxIsPaper(params)) || (custom && (sweetBoxIsPaper(params) || t <= 0.8))
        ? t <= 0.25 ? { depth: 0.5, inset: 0.75 } : t <= 0.62 ? { depth: 1, inset: 1 } : { depth: 1.5, inset: 1.25 }
        : undefined;
    // On the downloaded 15001002 E sheet the 40 mm slot has a 39 mm
    // return-tab root, and the shoulder runs 1.5 mm to its 36 mm tip.
    const tabW = Math.max(2, slotW - (recordedE ? sweet ? 1 : 0 : details.mailerTabClearance.value));
    // The vertical return is one rim width in from the side crease.
    // When it lands on the slot edge, lean it toward the middle of
    // the opening instead. Leave calibrated 150010 profiles alone.
    const lean = !extent && count && rollW >= slotH && D2 + tabDepth >= DC
        ? Math.atan2(rollW - slotH / 2, DC) * 180 / Math.PI
        : 0;

    // Hold the rim above the base until the tab has turned vertical.
    const rollPreset = lean
        ? Math.min(70, Math.acos(clamp((D2 + tabDepth - DC + t / 2) / rollW, 0, 1)) * 180 / Math.PI)
        : undefined;
    // On 150010 the lid is one board wider than the floor. The shorter front
    // wall takes up the balance of this grade's measured vertical allowance.
    // The exported 150011 E chain is front 60.5 + base 202 + back 62
    // + lid 203.5 + closure 62 = 590. Other grades keep the earlier
    // base-width lid until an export shows their panel split.
    // F-flute alone reads 590.2 live (N/E/B/C/BE/A all 590). Custom
    // corrugated sweep 2026-12-30 (manufacture 315 x 202 x 62): the
    // chain width is 589.75 + ((t - 0.25) mod 0.5) -- it rises 1:1
    // with caliper and drops 0.5 at every quarter point (.25/.75),
    // thresholds proven to 0.01 (t.24 before, t.25 at/after, through
    // 4.74/4.75). Carried on the closure height (ftH) below as an
    // overall-size calibration; which panel Pacdora takes the drop
    // from is not checked (no custom-caliper flap reading).
    // The exported Sweet E chain is front 78.5 + base 202 + back 80
    // + lid 203.5 + closure 80 = 644. Other grades keep the prior
    // allowance rule: 644 at A, 644.05 in 0.55 mm white
    // 400 g and 643.82 in 0.32 mm art 350 g, as Pacdora gives it. The
    // closure allowance follows the measured 150010 profile of the same
    // cut: none at 0.2 mm art, 0.5 on other paperboard, 1 through
    // F-flute (its sheet is 0.2 taller, like 150010), then the caliper
    // itself from E-flute up.
    // 0427 paper chain (capture 2026-12-29): lid carries the caliper
    // (W + t) and the front allowance steps 0 / 0.5 / 1, so the design
    // width is 589.5 + t on the grades, 590.2 at 0.2 and 589.8 at 0.8.
    const lidDepth = sweet || (params.options?.fefco0427 && (recordedE || sweetBoxIsPaper(params))) ? Wbase + t : params.options?.fefco0427 ? Wbase : custom ? Wbase + t : extent ? extent.height - Wbase - 3 * Dk : Wbase + clamp(t, 0.6, 3);
    // 150010 front wall: D less half the caliper rounded down to the
    // half millimetre (62 at art 0.2, 61.5 paper, 61 N/F, 60.5 E, 59 B,
    // 58 C/BE, 57 A at D 62). With lid W + t and the closure stepping
    // 0.5 down in the upper half of each 0.5 caliper band (ftH below) the chain
    // is 2W + 3D - 0.25 + ((t - 0.25) mod 0.5): it rises 1:1 with a
    // custom caliper and drops 0.5 at every quarter point, matching
    // every measured grade (590.2 art/F, 589.77 white 210 g, 590 E).
    const front = params.options?.fefco0427 && sweetBoxIsPaper(params) ? Dk - (t < 0.25 ? 0 : t < 0.75 ? 0.5 : 1) : recordedE ? Dk - t : custom ? Dk - Math.floor(2 * t + 1e-9) / 2 : profile ? Dk + profile.h - profile.scores[9][1] - profile.knife[2] : Dk;
    const dustM = details.mailerLidSide.value;
    const dustR = details.mailerLidRadius.value;

    const ftChamfer = details.mailerFrontChamfer.value;
    const ftEarW = details.mailerFront.value;
    const ftEarR = recordedE && sweet ? 12 : details.mailerFrontRadius.value;

    return {
        ...{ Lbase, Wbase, back: Dk, front, DC, D2, rollW, nx, nxFront: recordedE ? nx + 1 : nx, ny, sx, r1, earLen },
        ...{ slotW, slotH, slotCenters, slotSlits, tabW, tabDepth, tabLead: recordedE ? sweet ? 1.5 : 2 : 3, lidInset, lidDepth },
        oppositeTab: recordedE && !sweet ? { width: slotW - 1, lead: 1.5 } : undefined,
        dustFlap: (a, b, outX) => recordedE
            ? recordedELidDustFlap(a, b, outX, dustM, dustR, r2)
            : lidDustFlap(a, b, outX, dustM, details.mailerLidAngle.value, dustR, r2),
        ...{ dustStart: recordedE ? 0 : r2, roundedSteps: recordedE, fine: recordedE ? sweet ? 10 : 6 : 1 },
        ...{ ftInset: recordedE ? 1.5 : Math.min(t / 2, nx / 2), ftH: sweet ? recordedE ? Dk : Dk - (t <= 0.2 ? 0 : sweetBoxIsPaper(params) ? 0.5 : t <= 1.2 ? 1 : t) : params.options?.fefco0427 && sweetBoxIsPaper(params) ? Dk : params.options?.fefco0427 && t >= 0.8 ? Dk + ((t + 0.25) % 0.5) - 0.25 : custom ? Dk - (t % 0.5 >= 0.25 - 1e-9 ? 0.5 : 0) : Dk, ftChamfer, ftEarW, ftEarR, lean, rollPreset },
    };
}

/**
 * Flip top gift box (Pacdora 15001103, from its 304 × 304 × 101 mm sheet in 1.5 mm E-flute:
 * 911 × 721 mm flat): the mailer's cut, sized from crease to crease, with flaps that grow with the
 * box (a mailer's stop at sizes fit for post) and a front wall a board lower than the others.
 * Drawn here with the lid upwards like the mailer, then turned (see generateFlipTopGift).
 *
 * The open square mailer (Pacdora 15001001, from its 150 × 150 × 50 mm sheet in the same board: 363 × 450 mm
 * flat) is the same cut, its lid to the foot of the sheet (see generateSquareMailer).
 */
export function flipTopGiftSizes(params: BoxParams): RollEndSizes {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const count = Math.round(f.lockCount);
    // Pacdora 15001103 steps these with the board (measured 1 to 5 mm, see
    // docs/pacdora-reverse-engineering/flip-top-gift-15001103.md); the other boxes cut from this sheet keep their own.
    // Step decisions compare the board against measured 0.1 mm thresholds; round to 0.01 mm first so
    // the same physical size expressed in inches (which round-trips to e.g. 1.50114 mm) picks the same step.
    const tb = Math.round(t * 100) / 100;
    // 15001103, manufacture 304 × 304 × 101, custom corrugated 0.8 mm: observed single rim.
    // White Paperboard 300g: measured 910.92 × 710.5 and single rim; no thin-stock vector reference.
    const measured = gift15001103Row(params);
    // 15001103 at any size: board up to 0.8 mm (paper grades, custom paper and
    // custom corrugated alike) draws the single-rim paper sheet with open
    // slits; above 0.8 it draws the double-wall rim. The measured profiles
    // (17 faces paper, 19 corrugated) and the 0.8 mm sheet agree.
    const gift = params.style === 'flip-top-gift';
    const singleRimGift = measured ? measured.faces.length === 17 : gift && tb <= 0.8;
    const pacdora = gift && tb > 0.8;
    const own = (key: string) => (params.flapSizes as Record<string, number | undefined> | undefined)?.[key] !== undefined;
    // DXF at 1.5 mm and the custom 3 mm sheet share a full-width lock foot.
    // Restrict their reliefs to these two measured drawings, independent of bleed.
    const measuredGift = pacdora && Math.abs(L - 304) < 1e-6 && Math.abs(W - 304) < 1e-6
        && Math.abs(D - 101) < 1e-6 && (Math.abs(t - 1.5) < 1e-6 || Math.abs(t - 3) < 1e-6)
        && !Object.entries(params.flapSizes ?? {}).some(([k, v]) => k !== 'bleed' && v !== undefined);
    // Keep the archived AI and edited flap constructions intact. Only this
    // stock and size have a paired drawing for the corner chamfer and bleed.
    const measuredSquare = params.style === 'square-mailer' && params.measuredPaperPreset
        && params.construction === 'folding' && params.measuredEditorStock === 'corrugated-e'
        && Math.abs(L - 150) + Math.abs(W - 150) + Math.abs(D - 50) + Math.abs(t - 1.5) < 1e-6
        && !Object.values(params.options ?? {}).some(Boolean)
        && !Object.entries(params.flapSizes ?? {}).some(([k, v]) => k !== 'bleed' && v !== undefined);
    const measuredInsert = isFlipInsert150170E(params);
    const fineCurves = measuredGift || measuredSquare || measuredInsert;
    const half = (v: number) => Math.round(2 * v + 1e-6) / 2;
    // The slots are as wide as the rim of the double walls, which stand right above them.
    const rollW = singleRimGift ? 0 : measured ? Math.abs(measured.scores[18][1] - measured.scores[20][1]) : pacdora ? flipCoverRim(t) : clamp((10 / 3) * t, 2.5, 20);
    const r = f.stepRadius;
    const relief = f.rootRadius;
    // The back corner flaps' creases stand a board in from the side walls', the front ones' a board and a half.
    const nx = pacdora && !own('gapWidth') ? t : f.gapWidth / 2;
    const nxFront = pacdora ? half(1.5 * t) : nx + r;
    // The gaps beside the corner flaps, and the inner walls' setback: a board up to 1.5 mm, then 1.5 mm, then a millimetre behind the board.
    const ease = tb <= 1.5 ? t : Math.max(1.5, Math.min(3, t - 1));
    // Inner wall plus tabs, past the side wall: corrugated 1.5 mm (2 mm over
    // a 1.5 mm board); paper steps 1.5 / 0.75 / 1.25 / 1 mm across the caliper
    // bands the measured grades fall in (0.2, 0.26-0.35, 0.42-0.55, 0.8 mm).
    // With lid W + t and front D - half(t) the sheet is 2W + 3D - half(t) + t
    // across and L + 2(D + rim + inner) down, at every size and caliper.
    const innerExtra = singleRimGift ? (tb < 0.25 ? 1.5 : tb < 0.4 ? 0.75 : tb < 0.65 ? 1.25 : 1) : tb > 1.5 ? 2 : 1.5;
    const tabDepth = gift && !own('innerWall') && !own('innerBody') ? D + innerExtra - f.innerBody : f.innerWall - f.innerBody;
    // Paper slots are open slits on the base crease, as on the measured
    // profiles; the depth/inset bands follow the 150011 paper chain.
    const slotSlits = singleRimGift ? (tb <= 0.25 ? { depth: 0.5, inset: 0.75 } : tb <= 0.62 ? { depth: 1, inset: 1 } : { depth: 1.5, inset: 1.25 }) : undefined;
    return {
        ...{ Lbase: L, Wbase: W, back: D, front: gift ? D - half(t) : D - t, DC: D, D2: f.innerBody, rollW },
        ...{ nx, nxFront, ny: pacdora && !own('gapHeight') ? 2 * ease : f.gapHeight, sx: pacdora && !own('innerSetback') ? ease : f.innerSetback, r1: r, slotR: pacdora && !own('slotRadius') ? rollW / 2 : f.slotRadius },
        ...{ earLen: f.cornerFlap, slotW: f.slot, slotH: singleRimGift ? clamp((10 / 3) * t, 2.5, 20) : rollW, slotSlits, slotCenters: Array.from({ length: count }, (_, i) => W / 2 + (i - (count - 1) / 2) * f.lockSpacing) },
        measuredGift, measuredSquare, measuredInsert,
        tabW: measuredGift ? f.slot : params.style === 'flip-top-insert' ? f.lockTab : f.slot - 1,
        tabDepth, tabLead: measuredGift ? t + 0.5 : 1.5,
        oppositeTab: measuredGift && tb === 1.5 ? { width: 60, lead: 1.5 } : undefined,
        ...{ lidInset: singleRimGift ? 2.5 : rollW, lidDepth: W + t },
        // `a` is the end at the lid's front flap, `b` the one at the back wall.
        dustFlap: (a, b, outX) => {
            // Each side leaves the crease's end in a round and runs on from it, slanted.
            const side = (end: Pt, into: 1 | -1, deg: number): Pt[] => {
                const slant = (deg * Math.PI) / 180;
                const root = arcPoints(pt(0, relief), relief, -Math.PI / 2, -slant, fineCurves ? 10 : 3).map((q) => pt(end.x + outX * q.y, end.y + into * q.x));
                const run = relief * Math.cos(slant) + (f.lidFlap - relief * (1 - Math.sin(slant))) * Math.tan(slant);
                return [...root, pt(end.x + outX * f.lidFlap, end.y + into * run)];
            };
            const [far, near] = [side(a, 1, f.dustAngle), side(b, -1, f.backAngle)];
            const outline = [...far, ...near.reverse()];
            const steps = fineCurves ? 22 : 6;
            return orientCw(fillet(fillet(outline, far.length, f.dustRadius, steps), far.length - 1, f.dustRadius, steps));
        },
        ...{ dustStart: 0, roundedSteps: true, fine: fineCurves ? 6 : 1.6 },
        ...{ ftInset: pacdora ? t : clamp(t, 0.5, 3), ftH: D, ftChamfer: measuredSquare || measuredInsert ? 2.5 : measuredGift ? (tb === 3 ? 3 : 2.5) : clamp(t * 1.67, 1, 4), ftEarW: measuredGift && tb === 3 ? 86 : f.wing, ftEarR: f.wingRadius },
        lean: (Math.asin((0.2 * rollW) / f.innerBody) * 180) / Math.PI,
        tipsBack: params.style === 'square-mailer',
        rollsTogether: params.style !== 'flip-top-gift',
        // A narrow rim is held more upright, which lifts the lock tabs clear of the base until they are over their slots.
        ...(params.style === 'flip-top-insert' ? { rollPreset: clamp((Math.acos(clamp((f.innerWall - f.innerBody - 1) / rollW, 0, 1)) * 180) / Math.PI, 30, 70) } : {}),
    };
}

export function rollEndPanels(sizes: RollEndSizes): Panel[] {
    const { Lbase, Wbase, back: Dk, front: Df, DC, D2, rollW, nx, nxFront, ny, sx, r1, earLen } = sizes;
    const { slotW, slotH, slotCenters, slotSlits, tabW, tabDepth, tabLead, lidInset, lidDepth, dustFlap, dustStart, roundedSteps, fine } = sizes;
    const { ftInset, ftH, ftChamfer, ftEarW, ftEarR, lean, tipsBack, rollsTogether, rollPreset } = sizes;
    const lidW = Lbase - 2 * lidInset;
    const ftX0 = ftInset;
    const ftX1 = Lbase - ftInset;
    // The gap between a side wall and the corner flaps ends in a half round (or oval) at the corner flap's crease.
    const gapR = ny / 2;
    const gapWidth = sizes.measuredGift ? gapR : nx;
    const bx = nx - gapWidth;
    const gapEnd = (x: number, y: number, from: number, to: number) => arcPoints(pt(0, 0), 1, from, to, gapSteps).map((q) => pt(x + gapWidth * q.x, y + gapR * q.y));
    const fineCurves = sizes.measuredGift || sizes.measuredSquare || sizes.measuredInsert;
    const gapSteps = fine >= 6 ? 24 : fineCurves ? 12 : roundedSteps ? 4 : 8;
    /** Where the front's crease starts: as far in as its corner flaps fold further in than the gap's round. */
    const fx = nxFront - gapWidth;
    /** From a corner flap's crease in to the lid: `y` the level of the lid's crease, `up` the side away from the lid. */
    const step = (x: number, into: 1 | -1, y: number, up: 1 | -1): Pt[] => {
        if (!roundedSteps) return [pt(x, y)];
        const count = fineCurves ? 10 : fine >= 6 ? 12 : 3;
        const arc = Array.from({ length: count }, (_, i) => (i / count) * (Math.PI / 2)).map((v) => pt(x - into * r1 * (1 - Math.sin(v)), y + up * r1 * Math.cos(v)));
        return [...arc, pt(x, y)];
    };

    const xEarBackL = nx;
    const xEarBackR = Lbase - nx;
    const yBack = -Dk;
    const yLidTop = yBack - lidDepth;
    const yFtTop = yLidTop - ftH;

    // In the reference the outside edge of each rounded slot meets the fold.
    const slotOffset = slotH / 2;
    const hole = (x: number, y: number) => fineCurves || fine >= 6
        ? roundedRect(x - slotH / 2, y - slotW / 2, slotH, slotW, slotH / 2, 15)
        : (sizes.slotR === undefined || sizes.slotR >= slotH / 2 - 1e-6 ? slot(x, y, slotH, slotW) : roundedRect(x - slotH / 2, y - slotW / 2, slotH, slotW, sizes.slotR, 6));
    const baseHoles = slotSlits ? [] : [
        ...slotCenters.map((yc) => hole(slotOffset, yc)),
        ...slotCenters.map((yc) => hole(Lbase - slotOffset, yc)),
    ];
    // Paperboard slots (see slotSlits): an open slit on each base side
    // crease, endpoints on the crease, flat run depth inside the base.
    const baseSlits = slotSlits ? slotCenters.flatMap((yc) => {
        const { depth, inset } = slotSlits;
        const y0 = yc - slotW / 2;
        const y1 = yc + slotW / 2;
        return [
            { a: pt(0, y0), b: pt(depth, y0 + inset) },
            { a: pt(depth, y0 + inset), b: pt(depth, y1 - inset) },
            { a: pt(depth, y1 - inset), b: pt(0, y1) },
            { a: pt(Lbase, y0), b: pt(Lbase - depth, y0 + inset) },
            { a: pt(Lbase - depth, y0 + inset), b: pt(Lbase - depth, y1 - inset) },
            { a: pt(Lbase - depth, y1 - inset), b: pt(Lbase, y1) },
        ];
    }) : [];
    // The side crease stops across each slit (API foldline pieces
    // 41 + 40 + 41 at the 315 x 202 x 62 sheet: the 40 mm slot spans
    // carry no crease).
    const slotCreaseGaps = (x: number) => slotSlits
        ? slotCenters.map((yc) => ({ a: pt(x, yc - slotW / 2), b: pt(x, yc + slotW / 2) }))
        : [];

    const backPoly: Pt[] = orientCw([
        ...gapEnd(bx, -gapR, Math.PI / 2, 0),
        pt(xEarBackL, yBack + r1),
        ...step(lidInset, 1, yBack, 1),
        ...step(Lbase - lidInset, -1, yBack, 1).reverse(),
        pt(xEarBackR, yBack + r1),
        ...gapEnd(Lbase - bx, -gapR, Math.PI, Math.PI / 2),
    ]);

    const lidPoly: Pt[] = rect(lidInset, yLidTop, lidW, lidDepth);

    const ftPoly: Pt[] = orientCw([
        ...step(lidInset, 1, yLidTop, -1).reverse(),
        pt(ftX0, yLidTop - r1),
        pt(ftX0, yFtTop + ftChamfer),
        pt(ftX0 + ftChamfer, yFtTop),
        pt(ftX1 - ftChamfer, yFtTop),
        pt(ftX1, yFtTop + ftChamfer),
        pt(ftX1, yLidTop - r1),
        ...step(Lbase - lidInset, -1, yLidTop, -1),
    ]);

    const frontPoly: Pt[] = orientCw([
        ...gapEnd(fx, Wbase + gapR, -Math.PI / 2, 0),
        pt(nxFront, Wbase + Df),
        pt(Lbase - nxFront, Wbase + Df),
        ...gapEnd(Lbase - fx, Wbase + gapR, Math.PI, Math.PI * 1.5),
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
    const ROLL_PRESET = rollPreset ?? 70;
    const rollCurve = [
        { at: 0.6, angle: ROLL_PRESET },
        { at: 1, angle: 90 },
    ];
    const innerCurve = [
        { at: 0.6, angle: 180 - ROLL_PRESET },
        { at: 1, angle: 90 + lean },
    ];
    const rollLeft: [number, number] = [0.3, 0.44];
    // Rolled over together, the inner walls must pass each other: from the two sides, turned in, they reach this far.
    const together = rollsTogether && 2 * (D2 + tabDepth + rollW) < Lbase - 2;
    const rollRight: [number, number] = together ? rollLeft : [0.42, 0.56];
    // The lid's steps: its side flaps, the lid, its front flap's side flaps, its front flap.
    const lidSteps: [number, number][] = tipsBack
        ? [together ? [0.45, 0.54] : [0.5, 0.56], [0.56, 0.96], [0.6, 0.7], [0.96, 1]]
        : [[0.56, 0.64], [0.64, 0.8], [0.8, 0.88], [0.88, 1]];
    /** Back to level, up again, then shut. */
    const lidCurve = tipsBack ? { foldCurve: [{ at: 0.22, angle: -88 }, { at: 0.3, angle: -88 }, { at: 0.62, angle: 0 }, { at: 1, angle: 90 }] } : {};

    const panels: Panel[] = [
        {
            id: 'base',
            name: 'Base',
            polygon: rect(0, 0, Lbase, Wbase),
            foldAngle: 0,
            side: 'outside',
            holes: baseHoles,
            ...(baseSlits.length ? { slits: baseSlits } : {}),
        },
        {
            id: 'back',
            name: 'Back',
            polygon: backPoly,
            hinge: hinge(pt(bx, 0), pt(Lbase - bx, 0)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.14],
            side: 'outside',
        },
        {
            id: 'ear-back-left',
            name: 'Back Corner Flap Left',
            polygon: orientCw([pt(xEarBackL - earLen, yBack + r1), pt(xEarBackL, yBack + r1),
                ...gapEnd(bx, -gapR, 0, -Math.PI / 2), pt(xEarBackL - earLen, -ny)]),
            hinge: hinge(pt(xEarBackL, yBack + r1), pt(xEarBackL, -gapR)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0.06, 0.2],
            side: 'inside',
        },
        {
            id: 'ear-back-right',
            name: 'Back Corner Flap Right',
            polygon: orientCw([pt(xEarBackR, yBack + r1), pt(xEarBackR + earLen, yBack + r1),
                pt(xEarBackR + earLen, -ny), ...gapEnd(Lbase - bx, -gapR, -Math.PI / 2, -Math.PI)]),
            hinge: hinge(pt(xEarBackR, yBack + r1), pt(xEarBackR, -gapR)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: [0.06, 0.2],
            side: 'inside',
        },
        {
            id: 'front',
            name: 'Front',
            polygon: frontPoly,
            hinge: hinge(pt(fx, Wbase), pt(Lbase - fx, Wbase)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0, 0.14],
            side: 'outside',
        },
        {
            id: 'ear-front-left',
            name: 'Front Corner Flap Left',
            polygon: orientCw([pt(nxFront - earLen, Wbase + ny),
                ...gapEnd(fx, Wbase + gapR, Math.PI / 2, 0),
                pt(nxFront, Wbase + Df), pt(nxFront - earLen, Wbase + Df)]),
            hinge: hinge(pt(nxFront, Wbase + gapR), pt(nxFront, Wbase + Df)),
            parentId: 'front',
            foldAngle: 90,
            foldStage: [0.06, 0.2],
            side: 'inside',
        },
        {
            id: 'ear-front-right',
            name: 'Front Corner Flap Right',
            polygon: orientCw([...gapEnd(Lbase - fx, Wbase + gapR, Math.PI, Math.PI / 2),
                pt(Lbase - nxFront + earLen, Wbase + ny), pt(Lbase - nxFront + earLen, Wbase + Df), pt(Lbase - nxFront, Wbase + Df)]),
            hinge: hinge(pt(Lbase - nxFront, Wbase + gapR), pt(Lbase - nxFront, Wbase + Df)),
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
            ...(slotSlits ? { hingeGaps: slotCreaseGaps(0) } : {}),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.2, 0.3],
            side: 'outside',
        },
        ...(rollW > 0 ? [{
            id: 'side-left-roll',
            name: 'Side Left Roll Rim',
            polygon: [pt(-DC - rollW, sx), pt(-DC, 0), pt(-DC, Wbase), pt(-DC - rollW, Wbase - sx)],
            hinge: hinge(pt(-DC, 0), pt(-DC, Wbase)),
            parentId: 'side-left',
            foldAngle: 90,
            foldStage: rollLeft,
            foldCurve: rollCurve,
            side: 'outside',
        } satisfies Panel] : []),
        {
            id: 'side-left-inner',
            name: 'Side Left Inner',
            polygon: innerSideWithTabs(-DC - rollW, 0, Wbase, -1, D2, sx, slotCenters, tabW, tabDepth, tabLead),
            hinge: hinge(pt(-DC - rollW, sx), pt(-DC - rollW, Wbase - sx)),
            parentId: rollW > 0 ? 'side-left-roll' : 'side-left',
            foldAngle: rollW > 0 ? 90 + lean : 180,
            foldStage: rollLeft,
            ...(rollW > 0 ? { foldCurve: innerCurve } : {}),
            side: 'inside',
        },
        {
            id: 'side-right',
            name: 'Side Right',
            polygon: rect(Lbase, 0, DC, Wbase),
            hinge: hinge(pt(Lbase, 0), pt(Lbase, Wbase)),
            ...(slotSlits ? { hingeGaps: slotCreaseGaps(Lbase) } : {}),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.2, 0.3],
            side: 'outside',
        },
        ...(rollW > 0 ? [{
            id: 'side-right-roll',
            name: 'Side Right Roll Rim',
            polygon: [pt(Lbase + DC, 0), pt(Lbase + DC + rollW, sx), pt(Lbase + DC + rollW, Wbase - sx), pt(Lbase + DC, Wbase)],
            hinge: hinge(pt(Lbase + DC, 0), pt(Lbase + DC, Wbase)),
            parentId: 'side-right',
            foldAngle: 90,
            foldStage: rollRight,
            foldCurve: rollCurve,
            side: 'outside',
        } satisfies Panel] : []),
        {
            id: 'side-right-inner',
            name: 'Side Right Inner',
            polygon: innerSideWithTabs(Lbase + DC + rollW, 0, Wbase, 1, D2, sx, slotCenters,
                sizes.oppositeTab?.width ?? tabW, tabDepth, sizes.oppositeTab?.lead ?? tabLead),
            hinge: hinge(pt(Lbase + DC + rollW, sx), pt(Lbase + DC + rollW, Wbase - sx)),
            parentId: rollW > 0 ? 'side-right-roll' : 'side-right',
            foldAngle: rollW > 0 ? 90 + lean : 180,
            foldStage: rollRight,
            ...(rollW > 0 ? { foldCurve: innerCurve } : {}),
            side: 'inside',
        },
        {
            id: 'lid',
            name: 'Top Lid',
            polygon: lidPoly,
            hinge: hinge(pt(lidInset, yBack), pt(Lbase - lidInset, yBack)),
            parentId: 'back',
            foldAngle: 90,
            foldStage: lidSteps[1],
            ...lidCurve,
            side: 'outside',
        },
        {
            id: 'lid-dust-left',
            name: 'Lid Dust Flap Left',
            polygon: dustFlap(pt(lidInset, yLidTop), pt(lidInset, yBack), -1),
            hinge: hinge(pt(lidInset, yLidTop + dustStart), pt(lidInset, yBack - dustStart)),
            parentId: 'lid',
            foldAngle: 90,
            foldStage: lidSteps[0],
            foldBiasDeg: 0.4,
            side: 'inside',
        },
        {
            id: 'lid-dust-right',
            name: 'Lid Dust Flap Right',
            polygon: dustFlap(pt(Lbase - lidInset, yLidTop), pt(Lbase - lidInset, yBack), 1),
            hinge: hinge(pt(Lbase - lidInset, yLidTop + dustStart), pt(Lbase - lidInset, yBack - dustStart)),
            parentId: 'lid',
            foldAngle: 90,
            foldStage: lidSteps[0],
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
            foldStage: lidSteps[3],
            side: 'outside',
        },
        {
            id: 'lid-front-ear-left',
            name: 'Front Closure Ear Left',
            polygon: frontClosureEar(ftX0, yFtTop + ftChamfer, yLidTop - r1, -1, ftEarW, ftEarR, fine),
            hinge: hinge(pt(ftX0, yFtTop + ftChamfer), pt(ftX0, yLidTop - r1)),
            parentId: 'lid-front',
            foldAngle: 90,
            foldStage: lidSteps[2],
            side: 'inside',
        },
        {
            id: 'lid-front-ear-right',
            name: 'Front Closure Ear Right',
            polygon: frontClosureEar(ftX1, yFtTop + ftChamfer, yLidTop - r1, 1, ftEarW, ftEarR, fine),
            hinge: hinge(pt(ftX1, yFtTop + ftChamfer), pt(ftX1, yLidTop - r1)),
            parentId: 'lid-front',
            foldAngle: 90,
            foldStage: lidSteps[2],
            side: 'inside',
        },
    ];

    return panels;
}

/**
 * Pacdora 150011 inner/outer at manufacture 315 x 202 x 62, live at
 * every enabled stock's default caliper: N 1 inner 306 x 201 x 61,
 * outer 316 x 204 x 63; F 1.2 inner 304.6 x 201 x 61, outer
 * 316.4 x 204.6 x 63.4; E 1.5 inner 300 x 200 x 60, outer
 * 316 x 204.5 x 63; B 3 inner 287 x 198 x 58, outer 317 x 207 x 64;
 * C/BE 4 inner 278 x 197 x 57, outer 318 x 209 x 65; A 5 inner
 * 269 x 196 x 56, outer 319 x 211 x 66. Those exact calipers are
 * recorded points below (allowances off the manufacture size, so the
 * same offsets apply at other manufacture sizes): the grade-band
 * formula alone gave N/F inner 304 x 200 x 60 / outer 316 x 203 x 63
 * and C/BE inner 277 x 196 x 56 / outer 318 x 208 x 65, which the
 * live readings contradict. Other calipers keep that formula
 * (allowances step by board grade like the rim: each side of the
 * length loses rim + board + clearance, width/depth lose the
 * clearance a side, and the outer grows back over the walls); they
 * are not separately read live. Manufacture itself never moves with
 * thickness. This changes only the reported inner/outer sizes (size
 * fields and arrows), not the cut/crease geometry, whose overall
 * design sizes are already the live readings (see mailerSizes).
 */
export function fefco0427Sizes(L: number, W: number, D: number, t: number) {
    // Recorded live points live in mailerFlaps (single source, shared
    // with the Inner reinterpret inverse).
    const point = fefco0427RecordedOffsets.find(([caliper]) => Math.abs(t - caliper) < 1e-6);
    if (point) {
        const [, innerOff, outerOff] = point;
        return {
            inner: { length: round(L + innerOff[0]), width: round(W + innerOff[1]), depth: round(D + innerOff[2]) },
            outer: { length: round(L + outerOff[0]), width: round(W + outerOff[1]), depth: round(D + outerOff[2]) },
        };
    }
    const band = t <= 1.2 ? 1 : t <= 2 ? 1.5 : t <= 3 ? 3 : t <= 4 ? 4 : 5;
    const clear = Math.round((2 / 3) * band);
    const rim = sweetBoxRim(band);
    const inner = { length: round(L - 2 * (rim + band + clear)), width: round(W - 2 * clear), depth: round(D - 2 * clear) };
    const outer = { length: round(L + Math.ceil((2 / 3) * band)), width: round(W - 2 * clear + 3 * band), depth: round(D + Math.ceil((2 / 3) * band)) };
    return { inner, outer };
}

export function generateMailer(params: BoxParams): DielineResult {
    // 0427 Inner mode reinterprets the entered size (see
    // fefco0427EffectiveParams): build once at the derived Manufacture
    // size so sizes, flap specs and bleed all follow it. The effective
    // params carry mode 'manufacture', so this cannot recurse twice.
    const effective = fefco0427EffectiveParams(params);
    if (effective !== params) return generateMailer(effective);
    const L = toMm(params.length, params.unit);
    const W = toMm(params.width, params.unit);
    const D = toMm(params.depth, params.unit);
    const t = toMm(params.thickness, params.unit);
    const sizes = mailerSizes(params);
    const stock = mailer150010Stock(params);
    if (stock) {
        [sizes.Lbase, sizes.Wbase, sizes.back] = stock.knife;
        sizes.rollW = stock.rim;
    }
    const { Lbase, Wbase, back: Dk, rollW } = sizes;
    const panels = rollEndPanels(sizes);
    const turn = params.options?.fefco0427 ? quarterTurn : params.options?.sweetBox ? (p: Pt) => pt(-p.x, -p.y) : null;
    const oriented = turn ? panels.map((p): Panel => ({
        ...p,
        polygon: p.polygon.map(turn),
        ...(p.hinge ? { hinge: { ...p.hinge, a: turn(p.hinge.a), b: turn(p.hinge.b) } } : {}),
        ...(p.holes ? { holes: p.holes.map((h) => h.map(turn)) } : {}),
        ...(p.slits ? { slits: p.slits.map((s) => ({ a: turn(s.a), b: turn(s.b) })) } : {}),
        ...(p.hingeGaps ? { hingeGaps: p.hingeGaps.map((s) => ({ a: turn(s.a), b: turn(s.b) })) } : {}),
    })) : panels;
    const layout = stock ? squarePanels(oriented, { ...stock, rollW }) : oriented;
    const bleed = mailerFlapSpecs(params).bleed.value;
    const sizeSpec = params.options?.sweetBox ? {
        // Pacdora 15001002 Info shows Manufacture only, no inner/
        // outer dimensions, so no derived inner/outer is exposed:
        // inner/outer carry the manufacture (knife) size itself.
        inner: { length: round(Lbase), width: round(Wbase), depth: round(Dk) },
        knife: { length: round(Lbase), width: round(Wbase), depth: round(Dk) },
        outer: { length: round(Lbase), width: round(Wbase), depth: round(Dk) },
        foldOffset: round(rollW),
    } : params.options?.fefco0427 || customMailerManufacture(params) ? {
        // Pacdora 150010 and 150011 inner/outer by grade: see fefco0427Sizes.
        // Thicker board shrinks the inner and grows the outer while
        // manufacture stays put.
        inner: fefco0427Sizes(L, W, D, t).inner,
        knife: { length: round(Lbase), width: round(Wbase), depth: round(Dk) },
        outer: fefco0427Sizes(L, W, D, t).outer,
        foldOffset: round(rollW),
    } : {
        inner: { length: round(L), width: round(W), depth: round(D) },
        knife: { length: round(Lbase), width: round(Wbase), depth: round(Dk) },
        outer: { length: round(Lbase + t), width: round(Wbase + 2 * t), depth: round(Dk + t) },
        foldOffset: round(rollW),
    };
    if (params.options?.fefco0427 && params.construction === 'corrugated'
        && bleed === 5
        && !Object.values(params.flapSizes ?? {}).some(v => v !== undefined)
        && !Object.entries(params.options).some(([key, value]) => key !== 'fefco0427' && value)) {
        const measured = corrugated150011({
            panels: layout, cutPath: '', creasePaths: [], bleedPath: '',
            safePath: '', overallSize: { width: 0, height: 0 },
            bleed, foldPlane: 'center', sizes: sizeSpec,
        }, L, W, D, t);
        if (measured) return measured;
    }
    const sheet = buildDielineResult(stock ? mailer150010Knife(layout, stock) : layout, {
        bleed, foldPlane: 'center', sizes: sizeSpec,
    });
    if (stock) return withRollEndPrintMargin({ ...sheet, panels: layout }, stock);
    if (params.options?.fefco0427 && sweetBoxIsPaper(params) && t === 0.5
        && L === 315 && W === 202 && D === 62 && sheet.bleed === 5
        && !Object.values(params.flapSizes ?? {}).some(v => v !== undefined)
        && !Object.entries(params.options).some(([key, value]) => key !== 'fefco0427' && value)) {
        return paper150011(sheet);
    }
    // Pacdora 150011 and the Sweet Box 15001002 carry a 5 mm bleed;
    // emit it on the DXF BLEED layer for both.
    return (params.options?.fefco0427 || params.options?.sweetBox || customMailerManufacture(params)) && sheet.bleedPath ? { ...sheet, dxfBleed: true } : sheet;
}

/** A quarter turn clockwise on the sheet: what pointed up points right. */
const quarterTurn = (p: Pt): Pt => pt(-p.y, p.x);
/** Half a turn: what pointed up points down. */
const halfTurn = (p: Pt): Pt => pt(-p.x, -p.y);

/**
 * Laid out as Pacdora's sheet: front wall on the left, then the base, the back wall, the lid and its
 * front flap to the right, so the length runs down the sheet and the width across it.
 * Inside and outside as Pacdora gives them: ten boards off the length, four thirds of one off the width and height.
 */
export const generateFlipTopGift = (params: BoxParams): DielineResult => turnedRollEnd(params, quarterTurn);

/** Laid out as Pacdora's sheet: front wall at the top, then the base, the back wall, the lid and its front flap. */
export const generateSquareMailer = (params: BoxParams): DielineResult => turnedRollEnd(params, halfTurn);

function turnedRollEnd(params: BoxParams, turn: (p: Pt) => Pt): DielineResult {
    const { L, W, D, t } = dims(params);
    const stock = squareStock(params);
    const sizes = flipTopGiftSizes(params);
    if (stock) sizes.rollW = stock.rollW;
    const pieces = rollEndPanels(sizes);
    const panels = stock ? squarePanels(pieces, stock) : pieces.map((p): Panel => ({
        ...p,
        polygon: p.polygon.map(turn),
        ...(p.hinge ? { hinge: { ...p.hinge, a: turn(p.hinge.a), b: turn(p.hinge.b) } } : {}),
        ...(p.holes ? { holes: p.holes.map((h) => h.map(turn)) } : {}),
        ...(p.slits ? { slits: p.slits.map((s) => ({ a: turn(s.a), b: turn(s.b) })) } : {}),
        ...(p.hingeGaps ? { hingeGaps: p.hingeGaps.map((s) => ({ a: turn(s.a), b: turn(s.b) })) } : {}),
    }));
    const dimensions = {
        inner: { length: round(L - 10 * t), width: round(W - (4 / 3) * t), depth: round(D - (4 / 3) * t) },
        knife: { length: round(L), width: round(W), depth: round(D) },
        outer: { length: round(L + (2 / 3) * t), width: round(W + (5 / 3) * t), depth: round(D + (2 / 3) * t) },
        foldOffset: round(sizes.rollW),
    };
    const bleed = resolveFlaps(params).bleed;
    // Keep the E-flute plate calibrated against its native DXF.
    const row = gift15001103Row(params);
    if (row && params.measuredEditorStock !== 'corrugated-e') return gift15001103Sheet(row, panels, dimensions, bleed);
    const built = buildDielineResult(panels, {
        foldPlane: 'center', bleed, tidyBleed: params.flapSizes?.bleed !== undefined, sizes: dimensions,
    });
    // Pacdora 15001103 draws no safe line in any state checked
    // (2026-12-31); the square mailer on this sheet keeps its own.
    const sheet = params.style === 'flip-top-gift' ? { ...built, safePath: '' } : built;
    if (stock) return withRollEndPrintMargin(sheet, stock);
    if (sizes.measuredSquare) return withRollEndPrintMargin(sheet, square15001001['corrugated-e']);
    if (sizes.measuredGift && sheet.bleed === 0) return { ...sheet, bleedPath: '' };
    if (sizes.measuredGift && Math.abs(t - 1.5) < 1e-6 && sheet.bleed === 5) {
        return { ...sheet, bleedPath: gift15001103Bleed, dxfBleed: true };
    }
    return sheet;
}

/** Pacdora shifts each measured quadratic print margin in both axes. */
export function withRollEndPrintMargin(sheet: DielineResult, { bleed, bleedMm }: { bleed: string; bleedMm: number }) {
    const bleedPath = sheet.bleed === bleedMm
        ? polygonsToPath(svgPathToPolylines(bleed, { precise: true })
            .map(c => c.pts.map(p => pt(p.x - bleedMm, p.y - bleedMm))))
        : sheet.bleed ? sheet.bleedPath : '';
    return { ...sheet, bleedPath, dxfBleed: Boolean(bleedPath) };
}
