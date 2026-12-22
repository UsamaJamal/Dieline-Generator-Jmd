import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { polygonToPath, pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { circle, withWindow } from './options';
import { clamp, dims, hinge } from './parts';

/**
 * Paper shopping bag laid out like Pacdora's: front, gusset, back, gusset and a glue strip in a
 * row; a top hem turned in, with two rope holes through hem and wall on front and back; and a
 * bottom of four flaps in one piece with the walls (no cuts), shaped by 45° creases. Length =
 * front width, width = gusset (bag depth), depth = bag height. On the reference (220 × 80 × 280):
 * hem 40, bottom flaps 60, glue 20, the front one caliper narrower than the back.
 *
 *    [ hem ][hem ][ hem ][hem ][g]
 *    [front][gus.][ back][gus.][l]
 *    [ flap][flap][ flap][flap][e]
 *
 * The bottom folds the way a paper bag's bottom is made by hand (the user's video, 2026-12-09):
 * opened out into a diamond, the front and back flaps go out flat, the gusset flaps in, and each
 * 45° corner folds over onto its long flap; then the front flap turns in over the gussets, its
 * corners with it, and the back flap over it. Every corner stays on both of its creases throughout.
 */

/** Top hem (mm), at most a quarter of the bag height. */
const HEM = 40;
/** Bottom flaps reach three quarters of the gusset: front and back overlap past the middle. */
const BOTTOM_REACH = 0.75;
/** Glue strip (mm), at most a third of the gusset, its ends tapered. */
const GLUE = 20;
const GLUE_TAPER = 3.5;
/** The front is this much narrower than the back, for the glued seam. */
const seamTrim = (length: number, t: number) => clamp(t, 0, length / 4);
/** Rope holes, a quarter of the length in from each side: through the hem and the wall. */
const HOLE_R_HEM = 3;
const HOLE_R_WALL = 2.5;

/** Practical paper-shopping-bag flap ranges, in millimetres. */
export function bagFlapLimits(length: number, gusset: number, height: number, requestedHem?: number, requestedRadius?: number, requestedGlue?: number, thickness = 0.3) {
    const hemMax = Math.max(1, height / 3);
    const hemMin = Math.min(10, hemMax);
    const hem = clamp(requestedHem ?? Math.min(HEM, height / 4), hemMin, hemMax);
    const radiusMax = Math.max(0.5, Math.min(10, hem / 4, length / 10));
    const radius = clamp(requestedRadius ?? HOLE_R_WALL, 0.5, radiusMax);
    const bottomMax = Math.max(0, Math.min(gusset, length / 2 - 1));
    const bottomMin = Math.min(bottomMax, gusset / 2 + 5);
    const glueMax = Math.min(40, gusset / 2, bottomMin - 1);
    const glue = clamp(requestedGlue ?? Math.min(GLUE, gusset / 3), Math.min(6, glueMax), glueMax);
    // Leave paper around each hole and between the two holes, including the larger hem holes.
    const edgeAllowance = Math.max(10, radius + (HOLE_R_HEM - HOLE_R_WALL) + 2);
    const spacingMax = Math.max(0, length - 2 * (seamTrim(length, thickness) + Math.min(edgeAllowance, length / 4)));
    const spacingMin = Math.min(spacingMax, Math.max(16, 2 * (radius + HOLE_R_HEM - HOLE_R_WALL) + 4));
    // Keep the free edges overlapping at the base, without letting them invert across a narrow face.
    const handleOffsetMin = Math.min(radius + 2.5, hem / 2);
    return {
        glue: { min: Math.min(6, glueMax), max: Math.max(Math.min(6, glueMax), glueMax) },
        glueTaper: { min: 0, max: Math.min(glue / 2, hem / 2, bottomMin - glue - 0.5) },
        hem: { min: hemMin, max: hemMax },
        holeRadius: { min: 0.5, max: radiusMax },
        handleSpacing: { min: spacingMin, max: spacingMax },
        // The long bottom flaps reach this far from the body crease; they overlap to make the base.
        bottomPanel: { min: bottomMin, max: Math.max(bottomMin, bottomMax) },
        bottomOverlap: { min: Math.max(0, 2 * bottomMin - gusset), max: Math.max(0, 2 * bottomMax - gusset) },
        handleOffset: { min: handleOffsetMin, max: Math.max(handleOffsetMin, hem - handleOffsetMin) },
        bleed: { min: 0, max: 5 },
    };
}

/**
 * The hems turned in on the flat sheet; the tube formed one side at a time (the glue strip's
 * gusset, the other gusset, then the front round onto the glue), like Pacdora's video. Then the
 * bottom, like the user's video of a bag made by hand: the diamond opened (front and back flaps
 * out, gussets in, corners onto the long flaps), the front flap in, the back flap over it. Every
 * bottom panel is on the one `bottom` stage, its motion in a curve, so they move as one.
 */
export const BAG_STAGES = {
    hem: [0, 0.17],
    gusset2: [0.22, 0.35],
    glue: [0.22, 0.35],
    gusset1: [0.35, 0.44],
    front: [0.39, 0.52],
    bottom: [0.555, 1],
    diamond: [0.555, 0.72],
    bottomFront: [0.76, 0.87],
    bottomBack: [0.91, 1],
} as const satisfies Record<string, [number, number]>;

/**
 * Layers of the closed bag (0 = outermost; a panel folded over lies with its inside face out, so
 * its layer is negative). Top: wall, hem, glue strip, glue hem. Bottom, from outside: the back
 * flap, the back's corners folded on it, the front flap, the glue foot glued inside it, the glue
 * foot's corner and the front's corners, and the gusset flaps innermost.
 */
const LAYER = {
    hem: -1,
    glue: 2,
    glueHem: -3,
    back: 0,
    backCorner: -1,
    front: 2,
    glueFoot: 3,
    glueCorner: -4,
    frontCorner: -5,
    gusset: 6,
} as const;
const ALWAYS: [number, number] = [-1, 0];

const smooth = (t: number) => {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
};
/** A global progress as the bottom stage's own (smoothed) progress, which fold curves are in. */
const onBottom = (p: number) => smooth((p - BAG_STAGES.bottom[0]) / (BAG_STAGES.bottom[1] - BAG_STAGES.bottom[0]));
const DEG = Math.PI / 180;

/**
 * One corner of the bottom is a single vertex: the long flap turns on the wall's bottom edge (by
 * `flap`, out < 0), the gusset flap on the gusset's (`gusset`, in > 0), and the corner triangle
 * between them on its 45° crease with the long flap (`corner`, towards the inside) and on the
 * wall-corner crease with the gusset. For a long flap going out, the other two follow: at flap
 * -90° (the diamond) the gusset flap is in square and the corner lies flat on the long flap.
 */
export function bottomCorner(flap: number): { gusset: number; corner: number } {
    const a = flap * DEG;
    const k = Math.cos(a);
    // The corner's 45° keeps the gusset edge and the flap's diagonal 45° apart.
    const b = Math.asin(1 / Math.hypot(1, k)) - Math.atan(k);
    // That edge in the long flap's frame (along the hinge, in, down), against where it lies flat.
    const c = [Math.sin(b), -Math.cos(b) * Math.sin(a), -Math.cos(b) * Math.cos(a)];
    const d = [Math.SQRT1_2, 0, -Math.SQRT1_2];
    const cd = c[0] * d[0] + c[2] * d[2];
    const q = c.map((v, i) => v - cd * d[i]);
    const cos = (-0.5 * q[0] - 0.5 * q[2]) / (Math.SQRT1_2 * Math.hypot(...q));
    return { gusset: b / DEG, corner: Math.acos(Math.max(-1, Math.min(1, cos))) / DEG };
}

/** Points along [p0, p1] (global progress), eased, as fold-curve points of `angle` (0..1 there). */
function motion(p0: number, p1: number, angle: (t: number) => number, steps = 16) {
    return Array.from({ length: steps + 1 }, (_, i) => {
        const t = i / steps;
        return { at: onBottom(p0 + (p1 - p0) * t), angle: angle(smooth(t)) };
    });
}
/** The diamond: the long flaps' angle over it, and what the rest of each corner does. */
const opening = (t: number) => -90 * t;
const BOTTOM_CURVES = {
    gusset: motion(...BAG_STAGES.diamond, (t) => bottomCorner(opening(t)).gusset),
    corner: motion(...BAG_STAGES.diamond, (t) => bottomCorner(opening(t)).corner),
    front: [...motion(...BAG_STAGES.diamond, opening), ...motion(...BAG_STAGES.bottomFront, (t) => -90 + 180 * t)],
    back: [...motion(...BAG_STAGES.diamond, opening), ...motion(...BAG_STAGES.bottomBack, (t) => -90 + 180 * t)],
};
const bottomFold = (curve: keyof typeof BOTTOM_CURVES, foldAngle: number) => ({
    foldAngle,
    foldStage: [...BAG_STAGES.bottom] as [number, number],
    foldCurve: BOTTOM_CURVES[curve],
    foldCurveEase: 'linear' as const,
});
/** The corners take their layer as they start folding over; the front flap as it shuts. */
const CORNER_FADE: [number, number] = [0, onBottom(0.6)];
const FRONT_FADE: [number, number] = [onBottom(BAG_STAGES.bottomFront[1] - 0.02), onBottom(BAG_STAGES.bottomFront[1])];

// 220012 at the measured catalogue size. Older designs and manual bag
// tooling retain their original seam and handle settings.
function measuredBag(p: BoxParams) {
    return p.flapSizes?.standard && p.measuredEditorStock && p.unit === 'mm'
        && p.length === 220 && p.width === 80 && p.depth === 280 && !p.options?.window
        && Object.entries(p.bagDetails ?? {}).every(([k,v]) => k === 'bleed' || v === undefined);
}

export function bagPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const detail = params.bagDetails ?? {};
    const limits = bagFlapLimits(L, W, D, detail.hem, detail.holeRadius, detail.glue, t);
    const hem = clamp(detail.hem ?? Math.min(HEM, D / 4), limits.hem.min, limits.hem.max);
    const holeRadius = clamp(detail.holeRadius ?? HOLE_R_WALL, limits.holeRadius.min, limits.holeRadius.max);
    const reach = clamp(detail.bottomPanel ?? BOTTOM_REACH * W, limits.bottomPanel.min, limits.bottomPanel.max);
    const glue = clamp(detail.glue ?? Math.min(GLUE, W / 3), limits.glue.min, limits.glue.max);
    const handleSpacing = clamp(detail.handleSpacing ?? L / 2, limits.handleSpacing.min, limits.handleSpacing.max);
    const handleOffset = clamp(detail.handleOffset ?? hem / 2, limits.handleOffset.min, limits.handleOffset.max);
    const front = L - seamTrim(L, t);
    const seg = (a: Pt, b: Pt) => ({ a, b });
    const vertical = (x: number, y0: number, y1: number) => seg(pt(x, y0), pt(x, y1));
    const segments = measuredBag(params) ? 96 : 24;
    const holes = (x: number, y: number, r: number) => [
        circle(x + L / 2 - handleSpacing / 2, y, r, segments),
        circle(x + L / 2 + handleSpacing / 2, y, r, segments),
    ];

    // Back is the root; a gusset folds off each side, the front off the first, the glue off the second.
    const walls = [
        { id: 'front', name: 'Front', x: 0, w: front, parent: 'side-1', hingeX: front, stage: BAG_STAGES.front },
        { id: 'side-1', name: 'Gusset 1', x: front, w: W, parent: 'back', hingeX: front + W, stage: BAG_STAGES.gusset1 },
        { id: 'back', name: 'Back', x: front + W, w: L },
        { id: 'side-2', name: 'Gusset 2', x: front + W + L, w: W, parent: 'back', hingeX: front + W + L, stage: BAG_STAGES.gusset2 },
    ];
    const g = front + 2 * W + L;
    const gEnd = g + glue;

    const panels: Panel[] = [];
    for (const wall of walls) {
        const { x, w } = wall;
        const xm = x + w / 2;
        const gusset = wall.id.startsWith('side');
        panels.push({
            id: wall.id,
            name: wall.name,
            polygon: rect(x, 0, w, D),
            ...(wall.parent ? { hinge: vertical(wall.hingeX, 0, D), parentId: wall.parent, foldAngle: 90, foldStage: wall.stage } : { foldAngle: 0 }),
            side: 'outside',
            ...(gusset
                ? {
                      // Middle crease, and the V the gusset tucks in along when the bag is folded flat.
                      creases: [vertical(xm, 0, D), seg(pt(x, D), pt(xm, D - W / 2)), seg(pt(xm, D - W / 2), pt(x + w, D))],
                  }
                : { holes: holes(x, hem - handleOffset, holeRadius) }),
            // Flat, the bottom lies folded up onto the back where the gussets' Vs meet.
            ...(wall.id === 'back' ? { creases: [seg(pt(x - W / 2, D - W / 2), pt(x + w + W / 2, D - W / 2))] } : {}),
        });
        panels.push({
            id: `hem-${wall.id}`,
            name: `Top Hem ${wall.name}`,
            polygon: rect(x, -hem, w, hem),
            hinge: hinge(pt(x, 0), pt(x + w, 0)),
            parentId: wall.id,
            foldAngle: 180,
            foldStage: BAG_STAGES.hem,
            stackLayer: LAYER.hem,
            side: 'inside',
            // The hems are one strip: creased where the walls meet.
            creases: [vertical(x + w, -hem, 0), ...(gusset ? [vertical(xm, -hem, 0)] : [])],
            ...(gusset ? {} : { holes: holes(x, -hem + handleOffset, holeRadius + HOLE_R_HEM - HOLE_R_WALL) }),
        });

        const flapId = `bottom-${wall.id}`;
        if (gusset) {
            // Two halves on the middle crease, coming in together.
            const frontFirst = wall.id === 'side-1';
            for (const [half, x0, x1] of [
                [frontFirst ? 'front' : 'back', x, xm],
                [frontFirst ? 'back' : 'front', xm, x + w],
            ] as const) {
                panels.push({
                    id: `${flapId}-${half}`,
                    name: `Bottom Flap ${wall.name} (${half})`,
                    polygon: rect(x0, D, x1 - x0, reach),
                    hinge: hinge(pt(x0, D), pt(x1, D)),
                    parentId: wall.id,
                    ...bottomFold('gusset', 90),
                    stackLayer: LAYER.gusset,
                    stackFade: ALWAYS,
                    side: 'inside',
                    // The middle crease; the corners carry the creases at the wall corners.
                    ...(x0 === x ? { creases: [vertical(xm, D, D + reach)] } : {}),
                });
            }
            continue;
        }

        const isFront = wall.id === 'front';
        panels.push({
            id: flapId,
            name: `Bottom Flap ${wall.name}`,
            polygon: [pt(x, D), pt(x + w, D), pt(x + w - reach, D + reach), pt(x + reach, D + reach)],
            hinge: hinge(pt(x, D), pt(x + w, D)),
            parentId: wall.id,
            ...bottomFold(isFront ? 'front' : 'back', 90),
            stackLayer: isFront ? LAYER.front : LAYER.back,
            ...(isFront ? { stackFade: FRONT_FADE } : {}),
            side: 'outside',
        });
        // Each corner folds over on its 45° crease onto its long flap, staying on the wall-corner
        // crease with the gusset flap beside it. The front's free edge there is cut (glued later).
        for (const [end, cx, dir] of [
            ['left', x, 1],
            ['right', x + w, -1],
        ] as const) {
            panels.push({
                id: `${flapId}-${end}`,
                name: `Bottom Corner ${wall.name} ${end}`,
                polygon: [pt(cx, D), pt(cx + dir * reach, D + reach), pt(cx, D + reach)],
                hinge: hinge(pt(cx, D), pt(cx + dir * reach, D + reach)),
                parentId: flapId,
                ...(cx === 0 ? {} : { creases: [vertical(cx, D, D + reach)] }),
                ...bottomFold('corner', 180),
                stackLayer: isFront ? LAYER.frontCorner : LAYER.backCorner,
                stackFade: CORNER_FADE,
                side: 'outside',
            });
        }
    }

    // Glue strip on the second gusset, glued inside the front's free edge. Its hem turns in with
    // the others; its foot moves with the front flap; the foot's corner, glued to the front's
    // corner, folds over onto the foot with it.
    const endTaper = measuredBag(params) ? glue * Math.tan(10 * DEG) : Math.min(GLUE_TAPER, glue / 2);
    const taper = clamp(detail.glueTaper ?? endTaper, limits.glueTaper.min, limits.glueTaper.max);
    panels.push(
        {
            id: 'glue',
            name: 'Glue Strip',
            polygon: rect(g, 0, glue, D),
            hinge: vertical(g, 0, D),
            parentId: 'side-2',
            foldAngle: 90,
            foldStage: BAG_STAGES.glue,
            stackLayer: LAYER.glue,
            side: 'inside',
        },
        {
            id: 'hem-glue',
            name: 'Glue Strip Hem',
            polygon: [pt(g, -hem), pt(gEnd, -hem + taper), pt(gEnd, 0), pt(g, 0)],
            hinge: hinge(pt(g, 0), pt(gEnd, 0)),
            parentId: 'glue',
            foldAngle: 180,
            foldStage: BAG_STAGES.hem,
            stackLayer: LAYER.glueHem,
            side: 'inside',
        },
        {
            id: 'bottom-glue',
            name: 'Glue Strip Foot',
            polygon: [pt(g, D), pt(gEnd, D), pt(gEnd, D + glue)],
            hinge: hinge(pt(g, D), pt(gEnd, D)),
            parentId: 'glue',
            ...bottomFold('front', 90),
            stackLayer: LAYER.glueFoot,
            // Coplanar with the front flap all the way: in its layer from the start.
            stackFade: ALWAYS,
            side: 'inside',
        },
        {
            id: 'bottom-glue-corner',
            name: 'Glue Strip Foot Corner',
            polygon: [pt(g, D), pt(gEnd, D + glue), pt(gEnd, D + reach - taper), pt(g, D + reach)],
            hinge: hinge(pt(g, D), pt(gEnd, D + glue)),
            parentId: 'bottom-glue',
            creases: [vertical(g, D, D + reach)],
            ...bottomFold('corner', 180),
            stackLayer: LAYER.glueCorner,
            stackFade: CORNER_FADE,
            side: 'inside',
        },
    );
    return withWindow(panels, 'front', params.options?.window);
}

export function generateBag(params: BoxParams): DielineResult {
    if (measuredBag(params)) {
        const bleed = clamp(params.bagDetails?.bleed ?? 3, 0, 5);
        const sheet = buildDielineResult(bagPanels(params), { bleed });
        // Unlike a standard glued box the bag prints across the 20 mm
        // seam. Offset its two 10° end cuts to mitres on the print margin.
        const { width, height } = sheet.overallSize;
        const corner = width - GLUE + bleed * Math.tan(5 * DEG);
        const end = GLUE * Math.tan(10 * DEG) - bleed * Math.tan(40 * DEG);
        return { ...sheet, dxfBleed: bleed > 0, bleedPath: !bleed ? '' : polygonToPath([
            pt(-bleed, -bleed), pt(-bleed, height + bleed), pt(corner, height + bleed),
            pt(width + bleed, height - end), pt(width + bleed, end), pt(corner, -bleed),
        ]) };
    }
    const bleed = params.bagDetails?.bleed;
    return buildDielineResult(bagPanels(params), { bleed: bleed === undefined ? undefined : clamp(bleed, 0, 5) });
}
