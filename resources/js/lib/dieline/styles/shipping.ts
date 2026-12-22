import { publicRscProfile } from './rsc200010';
import { editorCartonGrade, publicHscProfile } from './editorCartonProfile';
import { svgPathToPolylines } from '../svgPath';
import { fitHalfSlotted201010 } from './demoPanelProfiles';
import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { slottedKind, slottedLayers, type SlottedKind } from '../flapSpecs';
import { resolveFlaps } from '../flaps';
import { arcPoints, polygonToPath, polygonsToPath, pt, rect, round, translate } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, flap, hinge, LEFT } from './parts';

/** How far (degrees) a full overlap front flap leans out while the back flap shuts under it. */
const FOL_FRONT_LEAN = 40;

type SlottedSpec = {
    /** Crease to crease height of the side walls; the long walls' creases lie `step` or twice that further out. */
    sideHeight: number;
    step: number;
    roundSlotRadius?: number;
};

/**
 * Laid out like Pacdora's shipping boxes (434 × 214 × 180 mm in 3 mm B-flute, and FEFCO 0312 at
 * 304 × 304 × 244). The sizes asked for are crease to crease ("manufacture dimensions"): walls L, W,
 * L and a last one 1 mm narrower (2 mm on the full overlap box, 200030), that the glue flap closes
 * against. Each layer of flaps folds 2 mm further out than the one it closes over. Pacdora's
 * numbers are for 3 mm board; here they follow the board's thickness. The flap sizes, and what they
 * are when none is set, are in flapSpecs.ts.
 */
function computeSlottedSpec(
    params: BoxParams,
    kind: SlottedKind,
): { panels: Panel[]; spec: SlottedSpec; L: number; W: number; D: number; t: number } {
    const { L, W, D, t } = dims(params);
    const custom = params.style === 'rsc' && kind === 'rsc' ? resolveFlaps(params) : null;
    const equalFlaps = kind === 'hsc';
    const hasTop = !equalFlaps;
    const flaps = resolveFlaps(params);
    // Half the slot between two flaps.
    const s = custom?.rscShared ?? flaps.slot / 2;
    // How much further out than the side flaps' creases each long flap's creases lie.
    const step = custom?.rscFold ?? flaps.foldOffset;
    const layers = slottedLayers(kind);
    const out = { back: layers.back * step, front: layers.front * step };
    const outOf = (id: string) => (id === 'back' ? out.back : out.front);
    const Dk = D - (hasTop ? 2 : 1) * out.front;
    // Preserve the existing E-flute route. B-flute uses the same round-slot
    // topology only for the separately measured, explicitly named fixture.
    const exactRscB = params.style === 'rsc' && params.construction === 'corrugated' && params.unit === 'mm' &&
        params.options?.rscReference === 'pacdora-200010-b3-manufacture-v1' && Object.keys(params.options).length === 1 &&
        !Object.keys(params.flapSizes ?? {}).length && L === 434 && W === 214 && D === 278 && t === 3;
    const measured = publicRscProfile(params) ?? publicHscProfile(params);
    const rscRoundProfile = kind === 'rsc' && (!!measured || (t >= 1.1 && t <= 2) || exactRscB);
    const lastW = W - (measured?.allowance ?? (rscRoundProfile ? 1 : Math.min(t / 3, 1) * layers.front));
    const roundSlots = !!measured || ((equalFlaps || rscRoundProfile) && s > step);
    const dx = roundSlots && s > step ? Math.sqrt(s * s - (s - step) * (s - step)) : s;
    // At the 200010 E-flute preset the returning wall used to cross the glue
    // joint at 35% closed. Seat the joint first, then fold the bottom flaps.
    const seatGlueFirst = kind === 'rsc' && params.style === 'rsc' && params.unit === 'mm' &&
        params.construction === 'corrugated' && L === 300 && W === 200 && D === 150 && t === 1.5 &&
        !Object.keys(params.options ?? {}).length && !Object.keys(params.flapSizes ?? {}).length;

    // The front flap lies over the back one on the full overlap box: as much shorter as it folds further out.
    const longFlapH = { back: custom?.rscMain ?? flaps.flapMain, front: custom?.rscMain ?? (flaps.flapMain - (out.front - out.back)) };
    const sideFlapH = { top: custom?.rscSide ?? flaps.flapSide, bottom: custom?.rscSide ?? (kind === 'fol' ? flaps.flapSideBottom : flaps.flapSide) };
    const glue = flaps.glue;
    const glueTaper = glue * Math.tan((flaps.glueAngle * Math.PI) / 180);

    const spec: SlottedSpec = { sideHeight: Dk, step, ...((rscRoundProfile || measured) && roundSlots ? { roundSlotRadius: s } : {}) };

    // The front wall is the fold tree's root (as in the tuck end cartons): it stays put in 3D while
    // the others fold back behind it, so the open sheet faces the camera printed side out, the
    // way the dieline is drawn. `crease` is the x of the crease joining a wall to its parent.
    const walls: { id: string; name: string; x: number; w: number; long: boolean; parent?: string; crease?: number; stage?: [number, number] }[] = [
        { id: 'back', name: 'Back', x: 0, w: L, long: true, parent: 'side-1', crease: L, stage: [0.12, 0.36] },
        { id: 'side-1', name: 'Side 1', x: L, w: W, long: false, parent: 'front', crease: L + W, stage: [0, 0.24] },
        { id: 'front', name: 'Front', x: L + W, w: L, long: true },
        { id: 'side-2', name: 'Side 2', x: 2 * L + W, w: lastW, long: false, parent: 'front', crease: 2 * L + W, stage: seatGlueFirst ? [0.16, 0.4] : [0.06, 0.3] },
    ];

    /**
     * The slot's edge beside a wall corner: from the corner (x, side flap crease) to the flap's side,
     * `s` in from the wall's edge. `wall` is its stretch below the long flap's crease, `flap` beyond it.
     * `sx` points into the wall's width, `sy` out to the flap's tip.
     */
    const slotEdge = (x: number, y: number, sx: 1 | -1, sy: 1 | -1, off: number): { wall: Pt[]; flap: Pt[]; all: Pt[] } => {
        if (!roundSlots) {
            const corner = pt(x + sx * s, y + sy * off);
            return { wall: [pt(x, y), pt(x + sx * s, y), corner], flap: [corner], all: [pt(x + sx * s, y)] };
        }
        // With a 0.4 mm radius, the first of 32 chords rounds onto the
        // crease on the 0.001 mm grid and is lost when shared edges merge.
        const segments = measured ? (equalFlaps && s < .5 ? 24 : 32) : 8;
        const arc = (from: number, to: number) =>
            arcPoints(pt(0, 0), s, from, to, segments).map((p) => pt(x + sx * p.x, y + sy * (s - p.y)));
        // On heavy board the crease sits beyond the end of the quarter circle.
        if (measured && off >= s) {
            const corner = pt(x + sx * s, y + sy * off);
            const all = arc(Math.PI / 2, 0);
            return { wall: off > s ? [...all, corner] : all, flap: [corner], all };
        }
        const at = Math.atan2(s - off, dx);
        return { wall: arc(Math.PI / 2, at), flap: arc(at, 0), all: arc(Math.PI / 2, 0) };
    };

    // Long walls (back/front) reach out to their flaps' creases, `off` beyond the side walls'.
    const longWallPolygon = (x0: number, w: number, off: number): Pt[] => {
        const x1 = x0 + w;
        const top = hasTop
            ? [...slotEdge(x0, 0, 1, -1, off).wall, ...slotEdge(x1, 0, -1, -1, off).wall.reverse()]
            : [pt(x0, 0), pt(x1, 0)];
        return [...top, ...slotEdge(x1, Dk, -1, 1, off).wall, ...slotEdge(x0, Dk, 1, 1, off).wall.reverse()];
    };

    const panels: Panel[] = walls.map((wall) => ({
        id: wall.id,
        name: wall.name,
        polygon: wall.long ? longWallPolygon(wall.x, wall.w, outOf(wall.id)) : rect(wall.x, 0, wall.w, Dk),
        ...(wall.parent && wall.crease !== undefined
            ? {
                hinge: hinge(pt(wall.crease, 0), pt(wall.crease, Dk)),
                parentId: wall.parent,
                foldStage: wall.stage,
            }
            : {}),
        foldAngle: wall.parent ? 90 : 0,
        side: 'outside' as const,
    }));

    panels.push({
        id: 'glue',
        name: 'Glue Joint',
        polygon: flap(pt(0, 0), pt(0, Dk), LEFT, glue, glueTaper),
        hinge: hinge(pt(0, 0), pt(0, Dk)),
        parentId: 'back',
        foldAngle: 90,
        foldStage: [0.14, 0.34],
        foldBiasDeg: 0.4,
        side: 'inside',
    });

    /** `long`: the long wall the flap is on; none for a side flap. */
    const flapPolygon = (x0: number, w: number, end: 'top' | 'bottom', long?: 'back' | 'front'): Pt[] => {
        const [y, sy] = end === 'top' ? ([0, -1] as const) : ([Dk, 1] as const);
        const off = long ? out[long] : 0;
        const tip = y + sy * (long ? off + longFlapH[long] : sideFlapH[end]);
        const left = slotEdge(x0, y, 1, sy, off)[long ? 'flap' : 'all'];
        const right = slotEdge(x0 + w, y, -1, sy, off)[long ? 'flap' : 'all'];
        return [...left, pt(x0 + s, tip), pt(x0 + w - s, tip), ...right.reverse()];
    };

    const ordered = [...walls.filter((w) => !w.long), ...walls.filter((w) => w.long)];
    for (const end of ['top', 'bottom'] as const) {
        if (end === 'top' && !hasTop) continue;
        for (const wall of ordered) {
            const isTop = end === 'top';
            // Side flaps first, then the back flap all the way shut, then the front flap over it
            // (on a full overlap box the two long flaps lie one on the other).
            const baseStage: [number, number] = isTop
                ? wall.long
                    ? wall.id === 'back'
                        ? [0.82, 0.91]
                        : [0.91, 1.0]
                    : [0.66, 0.82]
                : equalFlaps
                    ? wall.long
                        ? wall.id === 'back'
                            ? [0.54, 0.64]
                            : [0.64, 0.74]
                        : wall.id === 'side-1'
                            ? [0.32, 0.44]
                            : [0.42, 0.54]
                    : wall.long
                        ? wall.id === 'back'
                            ? [0.52, 0.62]
                            : [0.62, 0.72]
                        : [seatGlueFirst ? 0.4 : 0.34, 0.52];
            // Full overlap and equal-flap HSC: explicit stacking order (`side-1` innermost -> `side-2`
            // -> `back` -> `front` outermost) keeps coplanar flaps separate without z-fighting.
            const layer =
                kind === 'fol'
                    ? { stackLayer: wall.long ? (wall.id === 'back' ? 1 : 0) : 2 }
                    : equalFlaps
                        ? { stackLayer: wall.long ? (wall.id === 'back' ? 1 : 0) : wall.id === 'side-1' ? 3 : 2 }
                        : {};
            // Full overlap: the back flap is as long as the box is wide, so as it lands its edge
            // sweeps past the front crease. The front flap leans out of its way first (as a
            // packer holds it back), waits while the back one shuts, then comes over it.
            const backFrom = isTop ? 0.82 : 0.52;
            const leanOut =
                kind === 'fol' && wall.id === 'front'
                    ? {
                        foldStage: [backFrom, baseStage[1]] as [number, number],
                        foldCurve: [
                            { at: 0.08, angle: -FOL_FRONT_LEAN },
                            { at: 0.5, angle: -FOL_FRONT_LEAN },
                        ],
                    }
                    : {};

            if (wall.long) {
                const yH = isTop ? -outOf(wall.id) : Dk + outOf(wall.id);
                panels.push({
                    id: `${end}-${wall.id}`,
                    name: `${isTop ? 'Top' : 'Bottom'} Flap ${wall.name}`,
                    polygon: flapPolygon(wall.x, wall.w, end, wall.id as 'back' | 'front'),
                    hinge: hinge(pt(wall.x + dx, yH), pt(wall.x + wall.w - dx, yH)),
                    parentId: wall.id,
                    foldAngle: 90,
                    foldStage: baseStage,
                    foldBiasDeg: wall.id === 'front' && kind === 'rsc' ? 0.2 : 0,
                    side: 'outside',
                    ...layer,
                    ...leanOut,
                });
            } else {
                const yH = isTop ? 0 : Dk;
                panels.push({
                    id: `${end}-${wall.id}`,
                    name: `${isTop ? 'Top' : 'Bottom'} Flap ${wall.name}`,
                    polygon: flapPolygon(wall.x, wall.w, end),
                    hinge: roundSlots ? hinge(pt(wall.x, yH), pt(wall.x + wall.w, yH)) : hinge(pt(wall.x + s, yH), pt(wall.x + wall.w - s, yH)),
                    parentId: wall.id,
                    foldAngle: 90,
                    foldStage: baseStage,
                    side: 'inside',
                    ...layer,
                });
            }
        }
    }

    return { panels, spec, L, W, D, t };
}

/**
 * FEFCO slotted corrugated shipping boxes:
 *   - 'rsc' (0201): outer flaps meet in the middle
 *   - 'hsc' (0200): open top, bottom flaps only
 *   - 'fol' (0203): full-overlap outer flaps
 * The kind comes from the box's style, or the shipping box's `flaps` option.
 */
export function generateSlotted(params: BoxParams): DielineResult {
    const { panels, spec, L, W, D, t } = computeSlottedSpec(params, slottedKind(params));
    fitHalfSlotted201010(params, panels);
    const grade = editorCartonGrade(params);
    if (grade) {
        // Rebuild the cut from the exposed edges of the measured faces.
        // Each folding axis is stored in the drawing's original orientation.
        for (const panel of panels) {
            const pts = svgPathToPolylines(grade.faces[panel.id], { precise: true, arcSegments: 64 })[0].pts;
            if (pts[0].x === pts.at(-1)!.x && pts[0].y === pts.at(-1)!.y) pts.pop();
            panel.polygon = pts;
            const axis = grade.hinges[panel.id];
            if (axis) panel.hinge = hinge(pt(axis[0], axis[1]), pt(axis[2], axis[3]));
            delete panel.slits;
        }
    }
    const bleed = resolveFlaps(params).bleed;
    const result = buildDielineResult(panels, {
        foldPlane: 'center',
        bleed: grade ? 0 : bleed,
        tidyBleed: params.flapSizes?.bleed !== undefined,
        sizes: {
            inner: { length: round(L - t), width: round(W - t), depth: round(spec.sideHeight - t) },
            knife: { length: round(L), width: round(W), depth: round(D) },
            outer: { length: round(L + t), width: round(W + t), depth: round(D + t) },
            foldOffset: round(spec.step),
        },
    });
    if (grade) {
        const margin = svgPathToPolylines(grade.bleed, { precise: true })[0].pts;
        return { ...result, dxfBleed: true, bleed, bleedPath: polygonToPath(translate(margin, -bleed, -bleed)) };
    }
    if (spec.roundSlotRadius === undefined || bleed <= 0) return result;

    const glue = result.panels.find(p => p.id === 'glue')?.hinge;
    const top = result.panels.find(p => p.id === 'top-side-1')?.hinge;
    const bottom = result.panels.find(p => p.id === 'bottom-side-1')?.hinge;
    if (!glue || !bottom) return result;

    // In the measured print layer, the stepped perimeter bridges the slots;
    // it is not a radius-by-radius offset of the cutting path.
    const left = glue.a.x - bleed;
    const right = result.overallSize.width + bleed;
    const leftTip = left + spec.roundSlotRadius;
    const rightTip = right - spec.roundSlotRadius;
    const y0 = -bleed, y2 = bottom.a.y + bleed, y3 = result.overallSize.height + bleed;
    if (!top) return { ...result, dxfBleed: true, bleedPath: polygonsToPath([[
        pt(left, y0), pt(left, y2), pt(leftTip, y2), pt(leftTip, y3),
        pt(rightTip, y3), pt(rightTip, y2), pt(right, y2), pt(right, y0),
    ]]) };
    const y1 = top.a.y - bleed;
    return { ...result, dxfBleed: true, bleedPath: polygonsToPath([[
        pt(leftTip, y0), pt(leftTip, y1), pt(left, y1), pt(left, y2), pt(leftTip, y2), pt(leftTip, y3),
        pt(rightTip, y3), pt(rightTip, y2), pt(right, y2), pt(right, y1), pt(rightTip, y1), pt(rightTip, y0),
    ]]) };
}
