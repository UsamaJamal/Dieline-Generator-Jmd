import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { arcPoints, pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims, fluteMeasured, hinge } from './parts';

/**
 * Pacdora 150040 — FEFCO 0421 tray with self-locking end walls and a hinged lid.
 *
 * Reference evidence (2026-12-24): Pacdora DXF at 310 × 203.5 × 62 mm, E-flute
 * t=1.5 (fixture fefco-0421-150040-310x203.5x62-corrugated-e-1.5mm-reference.dxf).
 * Sheet x = DXF x − 30, sheet y = 629 − DXF y. Cut bounds 588.5 × 564 mm,
 * bleed 5 mm (bounds 598.5 × 574), 18 fold segments, no glue flap.
 *
 * Measured layout (mm, t=1.5): base 203.5 (W) × 310 (L) with two 41 × 3 lock
 * slots at each end (centres ±41 from the base centre, slot width 2t). Left
 * long wall D−t=60.5 deep, right long wall D=62 deep carrying the lid on its
 * top crease; both walls L−5=305 long (ends inset t+1). Corner dust flaps
 * 78 long on a 2t hinge band at each long-wall end, r=t corner reliefs.
 * End walls D−t=60.5, rim band 2t=3, inner end walls 200.5 (W−2t) × 59.75
 * (D−1.5t) with two 37-wide lock tabs protruding 3.75 (2.5t) into the base
 * slots (tab shoulders run t at the top end, 2 at the bottom end, as drawn).
 * Lid 202 (W−t) × 311.5 (L+t) with 45° hinge-end chamfers, front tuck flap
 * 60.5 (D−t) × 302.5 (L−5t) with r15 free corners. No lid ears, no thumb notch.
 *
 * Per-flute DXFs 2026-12-24 (N/F/E/B/C/BE/A + custom, multiwall greyed):
 * overall N590x563 F589.6x563.8 E588.5x564 B584x568 C/BE581x570 A578x572.
 * Wall depth D-max(1,t)-ish, rim 2t, inner depth from the
 * fluteMeasured table in flapSpecs; lid W-t, tuck D-t. Edited E-flute
 * live 2026-12-26: t=1.1 cuts 589.8x563.4 and t=2 cuts 587x566, which
 * fixes the lock tab formula in flapSpecs (tab 3 at t=1.1, 5 at t=2);
 * only the overall was observed at those thicknesses.
 *
 * Edge-to-edge recheck 2026-12-28 against those per-flute DXFs: cut and
 * fold lines now match within 0.06 mm on every flute. The corner hinge
 * inset, relief radius, lid hinge arc/chamfer/shoulder, corner extent
 * (81 on every flute), dust diagonal and tab width/shoulders are
 * per-flute measured tables; they previously only matched E, with A up
 * to 6.8 mm off at the lid chamfer. Paper geometry remains unverified.
 *
 * Range-extreme DXFs 2026-12-28 (each flute at its custom-thickness
 * min/max: N 0.8/1, F 1/1.2, E 1.1/2, B 2.5/3, C 3.5/4, BE 4/5,
 * A 4.5/5): overall sizes already matched, but interpolating the
 * nominal tables put detail edges up to 0.74 mm off. The allowances
 * are grid formulas in t (hinge inset round(1.5t to 0.5), wall
 * deduction round(t to 0.5) floored at 1, relief/dust offset from
 * round(1.5t-1), tuck drop round(3t to 0.5) floored at 3 with a 15°
 * shoulder, tab shoulder round(t to 0.25)), exact at every nominal
 * and extreme measured. Thicknesses between measured points follow
 * the same formulas and remain unverified live.
 *
 * Three-size DXFs 2026-12-24 (t=1.5, sess-1338815756): 186x122.1x37.2 ->
 * 351.3x340.8, 310x203.5x62 -> 588.5x564, 465x305.25x93 -> 885x843. The
 * sheet is NOT a uniform scale: corner-flap hinge-to-tip extent is
 * round(0.4W) (49/81/122), lock slot length and tab-centre offset are
 * round(0.2W) (24/41/61, tab width slot-4), and the tuck free-corner radius
 * is min(15, round(tuck/4)) (9/15/15, capped). Chamfer leg 3.957, shoulder
 * run 1.206, rim/tab/slot-width (t-based) stay fixed across sizes. The three
 * sizes scale L/W/D together, so which dimension drives each rounded term
 * is inferred from the structure; independent L/W/D variation, inner/outer
 * modes and flap min/max remain UNVERIFIED.
 */
export const FEFCO_0421_150040_REFERENCE = {
    id: 150040,
    size: [310, 203.5, 62] as const,
    thickness: 1.5,
    designArea: { width: 588.5, height: 564 },
    bleed: 5,
} as const;

/** Rounded-rectangle lock slot, length along x, width along y, centred on (cx, cy). */
function slotHole(cx: number, cy: number, length: number, width: number): Pt[] {
    const r = width / 2;
    const x0 = cx - length / 2 + r;
    const x1 = cx + length / 2 - r;
    return [
        pt(x0, cy - r), pt(x1, cy - r),
        ...arcPoints(pt(x1, cy), r, -Math.PI / 2, Math.PI / 2, 16).slice(1),
        pt(x0, cy + r),
        ...arcPoints(pt(x0, cy), r, Math.PI / 2, (3 * Math.PI) / 2, 16).slice(1, -1),
    ];
}

export function generateFefco0421_150040(params: BoxParams): DielineResult {
    const raw = dims(params);
    const L = Math.max(60, raw.L);
    const W = Math.max(60, raw.W);
    const D = Math.max(15, raw.D);
    const t = clamp(raw.t, 0.1, 12);
    const f = resolveFlaps(params);

    const dust = f.cornerFlap; // 78 at the reference size
    const lidDepth = f.lidDepth; // W − t = 202
    const tuck = f.tuck; // D − t = 60.5
    const tab = f.tab; // 2.5t = 3.75
    const rim = f.foldOffset; // 2t = 3
    const innerDepth = f.innerBody; // D − 1.5t = 59.75
    const slotWidth = f.slotWidth; // 2t = 3
    // Tab centres ±round(0.2W): 24/41/61 at W=122.1/203.5/305.25 in the
    // three-size DXFs, matching the slot length. The W/4 cap only guards
    // degenerate widths so the two tabs and slots never meet.
    const tabOffset = Math.max(5, Math.min(Math.round(W * 0.2), W * 0.25));
    const slotLength = Math.min(f.slotLength, tabOffset * 2 - 2); // 41
    // Tab width deduction round(2t+1 to 0.5) on the extreme DXFs
    // (2.5 at t=0.8 … 11 at t=5); paper keeps the legacy deduction.
    const tabWidth = Math.max(5, slotLength - (t < 0.8 ? fluteMeasured(t, [3, 3.5, 4, 7, 9, 11], 4) : Math.round(4 * t + 2) / 2));

    // Wall deduction round(t to 0.5) floored at 1: a 1 mm plateau
    // through t=1.2 on the extreme DXFs, then t on the 0.5 grid.
    const wallDepth = t < 0.8 ? D - Math.round(t * 2) / 2 : D - Math.max(1, Math.round(t * 2) / 2);
    const x0 = wallDepth; // base left crease: 60.5
    const x1 = x0 + W; // base right crease: 264
    const lidX0 = x1 + D; // lid hinge (right wall is D deep): 326
    const lidX1 = lidX0 + lidDepth; // tuck crease: 528
    const endRun = tab + innerDepth + rim + wallDepth; // 127
    const y0 = endRun; // base top crease
    const y1 = y0 + L; // base bottom crease: 437
    // Per-flute DXFs (2026-12-24) plus range extremes (2026-12-28): the
    // corner-flap hinge sits round(1.5t to 0.5) inside the base end
    // (1 at t=0.8, 1.5/2/2.5/4.5/6/7.5 at the nominals), not t+1. The
    // dust offset is round(1.5t-1) clamped to 3…6 and the corner relief
    // radius is half of it, except r=1 at t<1 where the 3 mm slit is
    // bridged by a tangent diagonal (see dustPanel). The long-wall
    // crease ends one relief radius short of the hinge. The lid hinge
    // arc radius is t/2 (floored at 0.5) below t=1.5, 1 through t=2,
    // then the relief radius. The inner wall inset is t through t=2,
    // then the relief radius (it drops to 1.5 at B-min t=2.5). Paper
    // (t<0.8) keeps the legacy values; unverified against a DXF.
    const hingeInset = t < 0.8 ? t + 1 : Math.round(3 * t) / 2;
    const dustOffset = t < 0.8 ? 2 * t : clamp(Math.round(1.5 * t - 1), 3, 6);
    const reliefR = t < 0.8 ? t : t < 1 ? 1 : clamp(Math.round(1.5 * t - 1) / 2, 1.5, 3);
    const lidR = t < 0.8 ? 1 : t < 1.5 ? Math.max(0.5, t / 2) : t < 2.5 ? 1 : reliefR;
    const wallY0 = y0 + hingeInset; // corner hinge line: 129.5 at E
    const wallY1 = y1 - hingeInset; // 434.5
    const creaseY0 = wallY0 - reliefR; // long-wall crease ends: 128 at E
    const creaseY1 = wallY1 + reliefR;
    const dustEdgeX = wallDepth - dustOffset; // left dust edge: 57.5 at E
    const innerInset = t <= 2 ? t : reliefR;
    const cx = x0 + W / 2;
    const tabCentres = [cx - tabOffset, cx + tabOffset];

    const panels: Panel[] = [
        {
            id: 'base', name: 'Base', polygon: rect(x0, y0, W, L), foldAngle: 0, side: 'outside',
            holes: [
                ...tabCentres.map((c) => slotHole(c, y0 + slotWidth / 2, slotLength, slotWidth)),
                ...tabCentres.map((c) => slotHole(c, y1 - slotWidth / 2, slotLength, slotWidth)),
            ],
        },
        {
            // North/south edges end in the corner relief arcs (centre one relief
            // radius inside the base crease, as drawn in the per-flute DXFs).
            id: 'left', name: 'Left wall',
            polygon: [
                pt(0, wallY0), pt(x0 - reliefR, wallY0),
                ...arcPoints(pt(x0 - reliefR, creaseY0), reliefR, Math.PI / 2, 0, 6).slice(1),
                pt(x0, creaseY1),
                ...arcPoints(pt(x0 - reliefR, creaseY1), reliefR, 0, -Math.PI / 2, 6).slice(1),
                pt(0, wallY1),
            ],
            hinge: hinge(pt(x0, creaseY0), pt(x0, creaseY1)),
            parentId: 'base', foldAngle: 90, foldStage: [0, 0.3], side: 'outside',
        },
        {
            id: 'right', name: 'Right wall (lid hinge)',
            polygon: [
                pt(x1, creaseY0),
                ...arcPoints(pt(x1 + reliefR, creaseY0), reliefR, Math.PI, Math.PI / 2, 6).slice(1),
                pt(lidX0 - lidR, wallY0),
                ...arcPoints(pt(lidX0, wallY0), lidR, Math.PI, Math.PI / 2, 4).slice(1),
                pt(lidX0, wallY1 - lidR),
                ...arcPoints(pt(lidX0, wallY1), lidR, -Math.PI / 2, -Math.PI, 4).slice(1),
                pt(x1 + reliefR, wallY1),
                ...arcPoints(pt(x1 + reliefR, creaseY1), reliefR, -Math.PI / 2, -Math.PI, 6).slice(1),
            ],
            hinge: hinge(pt(x1, creaseY0), pt(x1, creaseY1)),
            parentId: 'base', foldAngle: 90, foldStage: [0, 0.3], side: 'outside',
        },
    ];

    // Corner dust flaps on the long-wall ends, trapped inside the doubled end
    // walls. Body is `dust` long past a 2t hinge band (hinge-to-tip extent is
    // round(0.4W) on every flute DXF); relief arc at the base corner.
    // Tangent point on the relief circle from the dust-body corner:
    // when the dust offset is twice the relief radius the tangent is
    // the vertical dust edge itself; at t<1 (offset 3, r=1) it is the
    // diagonal slit edge drawn in the N-min DXF.
    const tangentPt = (p: Pt, c: Pt, side: number, top: boolean): Pt => {
        const dx = p.x - c.x;
        const dy = p.y - c.y;
        const l2 = dx * dx + dy * dy;
        const r = reliefR;
        if (l2 <= r * r) return pt(c.x + side * r, c.y);
        const a = (r * r) / l2;
        const b = (r * Math.sqrt(l2 - r * r)) / l2;
        const cand = [pt(c.x + a * dx - b * dy, c.y + a * dy + b * dx), pt(c.x + a * dx + b * dy, c.y + a * dy - b * dx)];
        // The arc runs from the tangent point to the hinge end of the
        // circle, so keep the candidate on the dust side of the centre
        // and towards the hinge.
        return cand.find((q) => (q.x - c.x) * side > -0.001 && (q.y - c.y) * (top ? 1 : -1) > -0.001) ?? cand[0];
    };
    const dustPanel = (id: string, parentId: 'left' | 'right', top: boolean): Panel => {
        const s = top ? -1 : 1; // away from the base along y
        const hingeY = top ? wallY0 : wallY1;
        // Diagonal shoulder meets the dust body max(3, hingeInset) from
        // the hinge on every DXF; the tip stays dust + 2t from the hinge.
        const bodyNearY = hingeY + s * (t < 0.8 ? 2 * t : Math.max(3, hingeInset));
        const farY = hingeY + s * (dust + 2 * t);
        const reliefY = hingeY + s * reliefR; // crease-end line at the relief arc
        let polygon: Pt[];
        let hingeSeg: { a: Pt; b: Pt };
        if (parentId === 'left') {
            const centre = pt(x0 - reliefR, reliefY);
            const tan = tangentPt(pt(dustEdgeX, bodyNearY), centre, -1, top);
            let tanAngle = Math.atan2(tan.y - centre.y, tan.x - centre.x);
            if (!top && tanAngle > 0) tanAngle -= 2 * Math.PI;
            polygon = [
                pt(0, hingeY), pt(t, bodyNearY), pt(t, farY), pt(dustEdgeX, farY),
                pt(dustEdgeX, bodyNearY), tan,
                ...arcPoints(centre, reliefR, tanAngle, top ? Math.PI / 2 : -Math.PI / 2, 6).slice(1),
            ];
            hingeSeg = hinge(pt(0, hingeY), pt(x0 - reliefR, hingeY));
        } else {
            const dustLeft = x1 + dustOffset;
            const dustRight = lidX0 - lidR;
            const centre = pt(x1 + reliefR, reliefY);
            const tan = tangentPt(pt(dustLeft, bodyNearY), centre, 1, top);
            polygon = [
                pt(dustLeft, farY), pt(dustRight, farY), pt(dustRight, hingeY),
                pt(x1 + reliefR, hingeY),
                ...arcPoints(centre, reliefR, top ? Math.PI / 2 : -Math.PI / 2, Math.atan2(tan.y - centre.y, tan.x - centre.x), 6).slice(1),
                pt(dustLeft, bodyNearY),
            ];
            hingeSeg = hinge(pt(x1 + reliefR, hingeY), pt(dustRight, hingeY));
        }
        return {
            id, name: `Corner dust flap ${parentId} ${top ? 'top' : 'bottom'}`, polygon,
            hinge: hingeSeg, parentId, foldAngle: 90, foldStage: [0.2, 0.35],
            side: 'inside', stackLayer: 1,
        };
    };
    panels.push(
        dustPanel('corner-left-top', 'left', true), dustPanel('corner-left-bottom', 'left', false),
        dustPanel('corner-right-top', 'right', true), dustPanel('corner-right-bottom', 'right', false),
    );

    // Doubled end walls: outer wall, rim band, inner wall whose lock tabs drop
    // into the base slots. Inner wall is inset t from each base side.
    for (const top of [true, false]) {
        const s = top ? -1 : 1;
        const name = top ? 'top' : 'bottom';
        const baseY = top ? y0 : y1;
        const rimOuterY = baseY + s * wallDepth;
        const rimInnerY = rimOuterY + s * rim;
        const innerFreeY = rimInnerY + s * innerDepth;
        const tabTipY = innerFreeY + s * tab;
        // Tab shoulder run round(t to 0.25) at the top end and 0.5 more
        // at the bottom end, on every nominal and extreme DXF.
        const shoulder = t < 0.8 ? (top ? t : 2) : Math.round(t * 4) / 4 + (top ? 0 : 0.5);
        const inner: Pt[] = [pt(x0 + innerInset, rimInnerY), pt(x0 + innerInset, innerFreeY)];
        for (const c of tabCentres) {
            inner.push(
                pt(c - tabWidth / 2 - shoulder, innerFreeY), pt(c - tabWidth / 2, tabTipY),
                pt(c + tabWidth / 2, tabTipY), pt(c + tabWidth / 2 + shoulder, innerFreeY),
            );
        }
        inner.push(pt(x1 - innerInset, innerFreeY), pt(x1 - innerInset, rimInnerY));
        panels.push(
            {
                id: `end-${name}`, name: `End wall ${name}`,
                polygon: rect(x0, Math.min(baseY, rimOuterY), W, wallDepth),
                hinge: hinge(pt(x0, baseY), pt(x1, baseY)),
                parentId: 'base', foldAngle: 90, foldStage: [0.2, 0.4], side: 'outside',
            },
            {
                id: `rim-${name}`, name: `End rim ${name}`,
                polygon: [pt(x0, rimOuterY), pt(x1, rimOuterY), pt(x1 - innerInset, rimInnerY), pt(x0 + innerInset, rimInnerY)],
                hinge: hinge(pt(x0, rimOuterY), pt(x1, rimOuterY)),
                parentId: `end-${name}`, foldAngle: 90, foldStage: [0.35, 0.5], side: 'outside',
            },
            {
                id: `inner-${name}`, name: `Inner end wall ${name} (lock tabs)`, polygon: inner,
                hinge: hinge(pt(x0 + innerInset, rimInnerY), pt(x1 - innerInset, rimInnerY)),
                parentId: `rim-${name}`, foldAngle: 90, foldStage: [0.42, 0.57],
                side: 'outside', stackLayer: 2,
            },
        );
    }

    // Hinged lid off the right wall: L+t long (t/2 overhang each end), 45°
    // chamfers at the hinge ends, diagonal shoulders into the tuck crease.
    const lidY0 = y0 - t / 2; // 126.25
    const lidY1 = y1 + t / 2; // 437.75
    // Tuck crease drop from the lid edge is round(3t to 0.5) floored
    // at 3 on every DXF (3 at t=0.8/1, 3.5 at F/E-min, 4.5 at E), so
    // the inset from the base end is that drop minus t/2.
    const tuckDrop = t < 0.8 ? 3 * t : Math.max(3, Math.round(6 * t) / 2);
    const tuckInset = tuckDrop - t / 2;
    const tuckY0 = y0 + tuckInset; // 130.75
    const tuckY1 = y1 - tuckInset; // 433.25
    // 45° chamfer from the hinge arc (centre lidX0/wallY0, radius lidR) to
    // the lid edge: leg = hingeInset + lidR/√2 + t/2 on every flute DXF
    // (2.353/3.025/3.957/7.414/9.768/12.122), not the fixed E value.
    const chamfer = hingeInset + lidR / Math.SQRT2 + t / 2;
    const arcOff = lidR / Math.SQRT2;
    // Diagonal shoulder into the tuck crease runs at 15° to the drop.
    const shoulderRun = t < 0.8 ? 1.206 : tuckDrop * Math.tan(Math.PI / 12);
    panels.push({
        id: 'lid', name: 'Lid',
        polygon: [
            pt(lidX0, wallY0 + lidR),
            ...arcPoints(pt(lidX0, wallY0), lidR, Math.PI / 2, Math.PI / 4, 3).slice(1),
            pt(lidX0 + arcOff + chamfer, lidY0),
            pt(lidX1 - shoulderRun, lidY0), pt(lidX1, tuckY0),
            pt(lidX1, tuckY1), pt(lidX1 - shoulderRun, lidY1),
            pt(lidX0 + arcOff + chamfer, lidY1),
            pt(lidX0 + arcOff, wallY1 - arcOff),
            ...arcPoints(pt(lidX0, wallY1), lidR, -Math.PI / 4, -Math.PI / 2, 3).slice(1),
        ],
        hinge: hinge(pt(lidX0, wallY0 + lidR), pt(lidX0, wallY1 - lidR)),
        parentId: 'right', foldAngle: 90, foldStage: [0.8, 0.96], side: 'outside',
    });

    // Front tuck flap: folds down outside the left wall. Free-corner radius
    // min(15, round(tuck/4)): 9 at tuck=35.7, capped at 15 for 60.5/91.5.
    const r = Math.max(0, Math.min(15, Math.round(tuck / 4), tuck / 2, (tuckY1 - tuckY0) / 2));
    panels.push({
        id: 'lid-tuck', name: 'Lid tuck flap',
        polygon: [
            pt(lidX1, tuckY0), pt(lidX1 + tuck - r, tuckY0),
            ...arcPoints(pt(lidX1 + tuck - r, tuckY0 + r), r, -Math.PI / 2, 0, 20).slice(1),
            pt(lidX1 + tuck, tuckY1 - r),
            ...arcPoints(pt(lidX1 + tuck - r, tuckY1 - r), r, 0, Math.PI / 2, 20).slice(1),
            pt(lidX1, tuckY1),
        ],
        hinge: hinge(pt(lidX1, tuckY0), pt(lidX1, tuckY1)),
        parentId: 'lid', foldAngle: 90, foldStage: [0.88, 1], foldFollow: 'tuck',
        side: 'inside', stackLayer: 1,
    });

    const result = buildDielineResult(panels, {
        bleed: f.bleed,
        sizes: {
            // Cavity between the inner end walls and inside the long walls.
            inner: { length: L - 2 * rim, width: W - 2 * t, depth: D - t },
            knife: { length: L, width: W, depth: D },
            outer: { length: L + 2 * t, width: W + 2 * t, depth: D + t },
            foldOffset: rim,
        },
    });
    return { ...result, dxfBleed: f.bleed > 0 };
}
