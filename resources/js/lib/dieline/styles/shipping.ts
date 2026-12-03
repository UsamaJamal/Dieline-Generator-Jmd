import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { arcPoints, pt, rect, round } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims, flap, hinge, LEFT } from './parts';

export type SlottedKind = 'rsc' | 'hsc' | 'fol';

type SlottedSpec = {
    Lk: number;
    Wk: number;
    Dk: number;
    OF: number;
    r: number;
    dx: number;
    outerFlapH: number;
    innerFlapH: number;
    glue: number;
    glueTaper: number;
};

function computeSlottedSpec(
    params: BoxParams,
    kind: SlottedKind,
): { panels: Panel[]; spec: SlottedSpec; L: number; W: number; D: number; t: number } {
    const { L, W, D, t } = dims(params);
    const Lk = L + t;
    const Wk = W + t;
    const Dk = D + t;
    const OF = Math.max(t, 0.3);
    // Semicircular relief notch radius between adjacent flaps (strictly > OF so the outer crease lands cleanly on the arc).
    const r = Math.max(OF + 0.35, clamp(t * 1.15, 2, 4.5));
    const dx = Math.sqrt(Math.max(0, r * r - (r - OF) * (r - OF)));

    const Wo = W + 2 * t;
    const outerFlapH = kind === 'fol' ? Wo : Wo / 2;
    const innerFlapH = Math.min(Wo / 2 + OF, Math.max(Lk / 2 - 1, 10));
    const glue = clamp(Math.min(W, D) * 0.35, 25, 40);
    const glueTaper = Math.min(glue * 0.45, D / 4);

    const spec: SlottedSpec = { Lk, Wk, Dk, OF, r, dx, outerFlapH, innerFlapH, glue, glueTaper };

    const walls: { id: string; name: string; x: number; w: number; long: boolean; stage: [number, number] }[] = [
        { id: 'back', name: 'Back', x: 0, w: Lk, long: true, stage: [0, 0] },
        { id: 'side-1', name: 'Side 1', x: Lk, w: Wk, long: false, stage: [0.0, 0.24] },
        { id: 'front', name: 'Front', x: Lk + Wk, w: Lk, long: true, stage: [0.06, 0.3] },
        { id: 'side-2', name: 'Side 2', x: 2 * Lk + Wk, w: Wk, long: false, stage: [0.12, 0.36] },
    ];

    // Long walls (back/front) carry the outward OF step at top/bottom with curved corner transitions into the relief notches.
    const longWallPolygon = (x0: number, w: number, hasTop: boolean, hasBottom: boolean): Pt[] => {
        const x1 = x0 + w;
        const pts: Pt[] = [];
        if (hasTop) {
            const aLeft = Math.atan2(r, 0);
            const aLeftEnd = Math.atan2(r - OF, dx);
            const aRightStart = Math.atan2(r - OF, -dx);
            const aRightEnd = Math.atan2(r, 0);
            pts.push(...arcPoints(pt(x0, -r), r, aLeft, aLeftEnd, 4));
            pts.push(...arcPoints(pt(x1, -r), r, aRightStart, aRightEnd, 4));
        } else {
            pts.push(pt(x0, 0), pt(x1, 0));
        }
        if (hasBottom) {
            const aRightStart = Math.atan2(-r, 0);
            const aRightEnd = Math.atan2(-(r - OF), -dx);
            const aLeftStart = Math.atan2(-(r - OF), dx);
            const aLeftEnd = Math.atan2(-r, 0);
            pts.push(...arcPoints(pt(x1, Dk + r), r, aRightStart, aRightEnd, 4));
            pts.push(...arcPoints(pt(x0, Dk + r), r, aLeftStart, aLeftEnd, 4));
        } else {
            pts.push(pt(x1, Dk), pt(x0, Dk));
        }
        return pts;
    };

    const hasTop = kind !== 'hsc';
    const panels: Panel[] = walls.map((wall, i) => ({
        id: wall.id,
        name: wall.name,
        polygon: wall.long ? longWallPolygon(wall.x, wall.w, hasTop, true) : rect(wall.x, 0, wall.w, Dk),
        ...(i > 0
            ? {
                  hinge: hinge(pt(wall.x, 0), pt(wall.x, Dk)),
                  parentId: walls[i - 1].id,
                  foldStage: wall.stage,
              }
            : {}),
        foldAngle: i > 0 ? 90 : 0,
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

    // Outer flap polygon: meets the relief arc at (x0 + dx, yHinge) and curves smoothly up to vertical slot wall (x0 + r, yCenter).
    const outerFlapPolygon = (x0: number, w: number, end: 'top' | 'bottom'): Pt[] => {
        const x1 = x0 + w;
        if (end === 'top') {
            const yTip = -(OF + outerFlapH);
            const leftArc = arcPoints(pt(x0, -r), r, Math.atan2(r - OF, dx), 0, 4);
            const rightArc = arcPoints(pt(x1, -r), r, Math.PI, Math.atan2(r - OF, -dx), 4);
            return [...leftArc, pt(x0 + r, yTip), pt(x1 - r, yTip), ...rightArc];
        }
        const yTip = Dk + OF + outerFlapH;
        const leftArc = arcPoints(pt(x0, Dk + r), r, Math.atan2(-(r - OF), dx), 0, 4);
        const rightArc = arcPoints(pt(x1, Dk + r), r, -Math.PI, Math.atan2(-(r - OF), -dx), 4);
        return [...leftArc, pt(x0 + r, yTip), pt(x1 - r, yTip), ...rightArc];
    };

    // Inner flap polygon: hinged along y = 0 or Dk, curving smoothly out along the semicircular relief notch.
    const innerFlapPolygon = (x0: number, w: number, end: 'top' | 'bottom'): Pt[] => {
        const x1 = x0 + w;
        if (end === 'top') {
            const yTip = -innerFlapH;
            const leftArc = arcPoints(pt(x0, -r), r, Math.PI / 2, 0, 4);
            const rightArc = arcPoints(pt(x1, -r), r, Math.PI, Math.PI / 2, 4);
            return [...leftArc, pt(x0 + r, yTip), pt(x1 - r, yTip), ...rightArc];
        }
        const yTip = Dk + innerFlapH;
        const leftArc = arcPoints(pt(x0, Dk + r), r, -Math.PI / 2, 0, 4);
        const rightArc = arcPoints(pt(x1, Dk + r), r, -Math.PI, -Math.PI / 2, 4);
        return [...leftArc, pt(x0 + r, yTip), pt(x1 - r, yTip), ...rightArc];
    };

    const ordered = [...walls.filter((w) => !w.long), ...walls.filter((w) => w.long)];
    for (const end of ['top', 'bottom'] as const) {
        if (end === 'top' && !hasTop) continue;
        for (const wall of ordered) {
            const isTop = end === 'top';
            const baseStage: [number, number] = isTop
                ? wall.long
                    ? wall.id === 'back'
                        ? [0.8, 0.96]
                        : [0.84, 1.0]
                    : [0.66, 0.82]
                : wall.long
                  ? wall.id === 'back'
                      ? [0.5, 0.68]
                      : [0.54, 0.72]
                  : [0.34, 0.52];

            if (wall.long) {
                const yH = isTop ? -OF : Dk + OF;
                panels.push({
                    id: `${end}-${wall.id}`,
                    name: `${isTop ? 'Top' : 'Bottom'} Flap ${wall.name}`,
                    polygon: outerFlapPolygon(wall.x, wall.w, end),
                    hinge: hinge(pt(wall.x + dx, yH), pt(wall.x + wall.w - dx, yH)),
                    parentId: wall.id,
                    foldAngle: 90,
                    foldStage: baseStage,
                    foldBiasDeg: wall.id === 'front' ? (kind === 'fol' ? -0.35 : 0.2) : 0,
                    side: 'outside',
                });
            } else {
                const yH = isTop ? 0 : Dk;
                panels.push({
                    id: `${end}-${wall.id}`,
                    name: `${isTop ? 'Top' : 'Bottom'} Flap ${wall.name}`,
                    polygon: innerFlapPolygon(wall.x, wall.w, end),
                    hinge: hinge(pt(wall.x, yH), pt(wall.x + wall.w, yH)),
                    parentId: wall.id,
                    foldAngle: 90,
                    foldStage: baseStage,
                    side: 'inside',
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
        sizes: {
            inner: { length: round(L), width: round(W), depth: round(D) },
            knife: { length: round(spec.Lk), width: round(spec.Wk), depth: round(spec.Dk + (kind === 'hsc' ? spec.OF : 2 * spec.OF)) },
            outer: { length: round(L + 2 * t), width: round(W + 2 * t), depth: round(D + (kind === 'hsc' ? 2 * t : 4 * t)) },
            foldOffset: round(spec.OF),
        },
    });
}

export function generateRsc(params: BoxParams): DielineResult {
    return generateSlotted(params);
}
