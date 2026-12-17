import { resolveFlaps } from '../flaps';
import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { arcPoints, pt, rect, round } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims, flap, hinge, LEFT } from './parts';

export type SlottedKind = 'rsc' | 'hsc' | 'fol';

/** How far (degrees) a full overlap front flap leans out while the back flap shuts under it. */
const FOL_FRONT_LEAN = 40;

/** Pacdora's bleed on these boxes. */
const SLOTTED_BLEED = 5;

type SlottedSpec = {
    /** Creases to crease sizes of the side walls' part of the box; the long walls are `step` taller at each flap end. */
    sideHeight: number;
    step: number;
};

/**
 * Laid out like Pacdora's shipping boxes (434 × 214 × 180 mm in 3 mm B-flute, and FEFCO 0312 at
 * 304 × 304 × 244). The sizes asked for are crease to crease ("manufacture dimensions"): walls L, W,
 * L and a last one 1 mm narrower, that the glue flap closes against. The long walls' flaps close
 * over the side walls' flaps, so they fold 2 mm further out (4 mm when both overlap). Pacdora's
 * numbers are for 3 mm board; here they follow the board's thickness.
 */
function computeSlottedSpec(
    params: BoxParams,
    kind: SlottedKind,
): { panels: Panel[]; spec: SlottedSpec; L: number; W: number; D: number; t: number } {
    const { L, W, D, t } = dims(params);
    const custom = params.style === 'rsc' && kind === 'rsc' ? resolveFlaps(params) : null;
    const equalFlaps = kind === 'hsc';
    const hasTop = !equalFlaps;
    // Half the slot between two flaps.
    const s = custom?.rscShared ?? Math.min(Math.max(t, 0.5), W / 8, L / 8);
    // How much further out than the side flaps' creases the long flaps' creases lie.
    const OF = custom?.rscFold ?? Math.min((kind === 'fol' ? 4 : 2) * (t / 3), D / 8);
    const Dk = D - (hasTop ? 2 : 1) * OF;
    const lastW = W - Math.min(t / 3, 1);
    // The half slotted box has round slot ends (FEFCO 0312 file), the closed ones square.
    const roundSlots = equalFlaps && s > OF;
    const dx = roundSlots ? Math.sqrt(s * s - (s - OF) * (s - OF)) : s;

    const outerFlapH = custom?.rscMain ?? (kind === 'fol' ? W - t : W / 2 + t / 3);
    // All flaps end level, unless the side flaps would then run into each other.
    const innerFlapH = custom?.rscSide ?? (equalFlaps ? OF + outerFlapH : Math.min(OF + outerFlapH, Math.max(L / 2 - 1, 10)));
    const glue = custom?.glue ?? clamp(Math.min(W, D) * 0.35, 25, 45);
    const glueTaper = Math.min(glue * Math.tan((15 * Math.PI) / 180), Dk / 4);

    const spec: SlottedSpec = { sideHeight: Dk, step: OF };

    // The front wall is the fold tree's root (as in the tuck end cartons): it stays put in 3D while
    // the others fold back behind it, so the open sheet faces the camera printed side out, the
    // way the dieline is drawn. `crease` is the x of the crease joining a wall to its parent.
    const walls: { id: string; name: string; x: number; w: number; long: boolean; parent?: string; crease?: number; stage?: [number, number] }[] = [
        { id: 'back', name: 'Back', x: 0, w: L, long: true, parent: 'side-1', crease: L, stage: [0.12, 0.36] },
        { id: 'side-1', name: 'Side 1', x: L, w: W, long: false, parent: 'front', crease: L + W, stage: [0, 0.24] },
        { id: 'front', name: 'Front', x: L + W, w: L, long: true },
        { id: 'side-2', name: 'Side 2', x: 2 * L + W, w: lastW, long: false, parent: 'front', crease: 2 * L + W, stage: [0.06, 0.3] },
    ];

    /**
     * The slot's edge beside a wall corner: from the corner (x, side flap crease) to the flap's side,
     * `s` in from the wall's edge. `wall` is its stretch below the long flap's crease, `flap` beyond it.
     * `sx` points into the wall's width, `sy` out to the flap's tip.
     */
    const slotEdge = (x: number, y: number, sx: 1 | -1, sy: 1 | -1): { wall: Pt[]; flap: Pt[]; all: Pt[] } => {
        if (!roundSlots) {
            const step = pt(x + sx * s, y + sy * OF);
            return { wall: [pt(x, y), pt(x + sx * s, y), step], flap: [step], all: [pt(x + sx * s, y)] };
        }
        const arc = (from: number, to: number) =>
            arcPoints(pt(0, 0), s, from, to, 8).map((p) => pt(x + sx * p.x, y + sy * (s - p.y)));
        const at = Math.atan2(s - OF, dx);
        return { wall: arc(Math.PI / 2, at), flap: arc(at, 0), all: arc(Math.PI / 2, 0) };
    };

    // Long walls (back/front) reach out to their flaps' creases, `OF` beyond the side walls'.
    const longWallPolygon = (x0: number, w: number): Pt[] => {
        const x1 = x0 + w;
        const top = hasTop
            ? [...slotEdge(x0, 0, 1, -1).wall, ...slotEdge(x1, 0, -1, -1).wall.reverse()]
            : [pt(x0, 0), pt(x1, 0)];
        return [...top, ...slotEdge(x1, Dk, -1, 1).wall, ...slotEdge(x0, Dk, 1, 1).wall.reverse()];
    };

    const panels: Panel[] = walls.map((wall) => ({
        id: wall.id,
        name: wall.name,
        polygon: wall.long ? longWallPolygon(wall.x, wall.w) : rect(wall.x, 0, wall.w, Dk),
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

    const flapPolygon = (x0: number, w: number, end: 'top' | 'bottom', outer: boolean): Pt[] => {
        const [y, sy] = end === 'top' ? ([0, -1] as const) : ([Dk, 1] as const);
        const tip = y + sy * (outer ? OF + outerFlapH : innerFlapH);
        const left = slotEdge(x0, y, 1, sy)[outer ? 'flap' : 'all'];
        const right = slotEdge(x0 + w, y, -1, sy)[outer ? 'flap' : 'all'];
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
                    : [0.34, 0.52];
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
                const yH = isTop ? -OF : Dk + OF;
                panels.push({
                    id: `${end}-${wall.id}`,
                    name: `${isTop ? 'Top' : 'Bottom'} Flap ${wall.name}`,
                    polygon: flapPolygon(wall.x, wall.w, end, true),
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
                    polygon: flapPolygon(wall.x, wall.w, end, false),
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
 */
export function rscPanels(params: BoxParams, forceKind?: SlottedKind): Panel[] {
    const kind = forceKind ?? params.options?.flaps ?? 'rsc';
    return computeSlottedSpec(params, kind).panels;
}

export function generateSlotted(params: BoxParams, forceKind?: SlottedKind): DielineResult {
    const kind = forceKind ?? params.options?.flaps ?? 'rsc';
    const { panels, spec, L, W, D, t } = computeSlottedSpec(params, kind);
    return buildDielineResult(panels, {
        foldPlane: 'center',
        bleed: SLOTTED_BLEED,
        sizes: {
            inner: { length: round(L - t), width: round(W - t), depth: round(spec.sideHeight - t) },
            knife: { length: round(L), width: round(W), depth: round(D) },
            outer: { length: round(L + t), width: round(W + t), depth: round(D + t) },
            foldOffset: round(spec.step),
        },
    });
}

export function generateRsc(params: BoxParams): DielineResult {
    return generateSlotted(params);
}
