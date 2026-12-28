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
 * to 6.8 mm off at the lid chamfer. Thicknesses between the measured
 * flute points are interpolated; paper geometry remains unverified.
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
    const tabWidth = Math.max(5, slotLength - fluteMeasured(t, [3, 3.5, 4, 7, 9, 11], 4)); // 38/37.5/37/34/32/30

    const wallDepth = t < 1 ? D - Math.round(t * 2) / 2 : D - fluteMeasured(t, [1, 1, 1.5, 3, 4, 5], t); // thin: 0.5 grid (live overall 2026-12-28)
    const x0 = wallDepth; // base left crease: 60.5
    const x1 = x0 + W; // base right crease: 264
    const lidX0 = x1 + D; // lid hinge (right wall is D deep): 326
    const lidX1 = lidX0 + lidDepth; // tuck crease: 528
    const endRun = tab + innerDepth + rim + wallDepth; // 127
    const y0 = endRun; // base top crease
    const y1 = y0 + L; // base bottom crease: 437
    // Per-flute DXFs (2026-12-24, edge to edge): the corner-flap hinge sits
    // 1.5/2/2.5/4.5/6/7.5 inside the base end (N/F/E/B/C/A), not t+1 —
    // that only matched E. The corner relief radius is 1.5/1.5/1.5/2/2.5/3
    // and the long-wall crease ends one relief radius short of the hinge.
    // The lid hinge arc radius is 0.5/0.6/1/2/2.5/3. Paper (t<0.8) keeps
    // the legacy values; paper geometry is unverified against a DXF.
    const hingeInset = fluteMeasured(t, [1.5, 2, 2.5, 4.5, 6, 7.5], t + 1);
    const reliefR = fluteMeasured(t, [1.5, 1.5, 1.5, 2, 2.5, 3], t);
    const lidR = fluteMeasured(t, [0.5, 0.6, 1, 2, 2.5, 3], 1);
    const wallY0 = y0 + hingeInset; // corner hinge line: 129.5 at E
    const wallY1 = y1 - hingeInset; // 434.5
    const creaseY0 = wallY0 - reliefR; // long-wall crease ends: 128 at E
    const creaseY1 = wallY1 + reliefR;
    const dustEdgeX = wallDepth - fluteMeasured(t, [3, 3, 3, 4, 5, 6], 2 * t); // left dust edge: 57.5 at E
    const innerInset = fluteMeasured(t, [1, 1.2, 1.5, 2, 2.5, 3], t);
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
            // North/south edges end in the corner relief arcs (centre on the
            // dust-flap edge, radius reliefR, as drawn in the per-flute DXFs).
            id: 'left', name: 'Left wall',
            polygon: [
                pt(0, wallY0), pt(dustEdgeX + reliefR, wallY0),
                ...arcPoints(pt(dustEdgeX + reliefR, creaseY0), reliefR, Math.PI / 2, 0, 6).slice(1),
                pt(x0, creaseY1),
                ...arcPoints(pt(dustEdgeX + reliefR, creaseY1), reliefR, 0, -Math.PI / 2, 6).slice(1),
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
    const dustPanel = (id: string, parentId: 'left' | 'right', top: boolean): Panel => {
        const s = top ? -1 : 1; // away from the base along y
        const hingeY = top ? wallY0 : wallY1;
        // Diagonal shoulder meets the dust body 3/3/3/4.5/6/7.5 from the
        // hinge per flute DXF; the tip stays dust + 2t from the hinge.
        const bodyNearY = hingeY + s * fluteMeasured(t, [3, 3, 3, 4.5, 6, 7.5], 2 * t);
        const farY = hingeY + s * (dust + 2 * t);
        const reliefY = hingeY + s * reliefR; // crease-end line at the relief arc
        let polygon: Pt[];
        let hingeSeg: { a: Pt; b: Pt };
        if (parentId === 'left') {
            polygon = [
                pt(0, hingeY), pt(t, bodyNearY), pt(t, farY), pt(dustEdgeX, farY),
                pt(dustEdgeX, reliefY),
                ...arcPoints(pt(dustEdgeX + reliefR, reliefY), reliefR, Math.PI, top ? Math.PI / 2 : (3 * Math.PI) / 2, 6).slice(1),
            ];
            hingeSeg = hinge(pt(0, hingeY), pt(dustEdgeX + reliefR, hingeY));
        } else {
            const dustLeft = x1 + fluteMeasured(t, [3, 3, 3, 4, 5, 6], 2 * t);
            const dustRight = lidX0 - lidR;
            polygon = [
                pt(dustLeft, farY), pt(dustRight, farY), pt(dustRight, hingeY),
                pt(x1 + reliefR, hingeY),
                ...arcPoints(pt(x1 + reliefR, reliefY), reliefR, top ? Math.PI / 2 : -Math.PI / 2, 0, 6).slice(1),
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
        // Tab shoulder runs per flute DXF: top 1/1.25/1.5/3/4/5,
        // bottom 1.5/1.75/2/3.5/4.5/5.5 (N/F/E/B/C/A).
        const shoulder = top
            ? fluteMeasured(t, [1, 1.25, 1.5, 3, 4, 5], t)
            : fluteMeasured(t, [1.5, 1.75, 2, 3.5, 4.5, 5.5], 2);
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
    // Tuck crease inset from the base end: 2.5/2.9/3.75/7.5/10/12.5 per
    // flute DXF (2.5t except F), so tuckY0 is not lidY0 + 3t on F.
    const tuckInset = fluteMeasured(t, [2.5, 2.9, 3.75, 7.5, 10, 12.5], 2.5 * t);
    const tuckY0 = y0 + tuckInset; // 130.75
    const tuckY1 = y1 - tuckInset; // 433.25
    // 45° chamfer from the hinge arc (centre lidX0/wallY0, radius lidR) to
    // the lid edge: leg = hingeInset + lidR/√2 + t/2 on every flute DXF
    // (2.353/3.025/3.957/7.414/9.768/12.122), not the fixed E value.
    const chamfer = hingeInset + lidR / Math.SQRT2 + t / 2;
    const arcOff = lidR / Math.SQRT2;
    // Diagonal shoulder run into the tuck crease per flute DXF.
    const shoulderRun = fluteMeasured(t, [0.804, 0.938, 1.206, 2.412, 3.215, 4.019], 1.206);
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
