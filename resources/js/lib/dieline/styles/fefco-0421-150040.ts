import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { fefco0421Board, fefco0421Drawn } from '../fefco0421Board';
import { resolveFlaps } from '../flaps';
import { arcPoints, pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims, hinge } from './parts';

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
 * The allowances, the lock tabs and the Details bounds were fitted on 2026-12-30 to Pacdora's own drawings
 * at 140 sizes and boards (20 to 930 mm, 0.2 to 5 mm; see `fefco0421Board`), a dozen of which are kept in
 * fixtures/dielines/knife-150040.json. The DXFs of 24 to 28 December (every flute, and each flute's
 * thinnest and thickest board, at 310 x 203.5 x 62) agree with them.
 *
 * Where the size is too small for the chosen board, Pacdora draws a thinner one (`fefco0421Limit`) but keeps the round at
 * the lid's crease of the chosen one; read with 1.5 mm drawn at 0.5 only. Inner and outer size modes are unverified.
 */
export const FEFCO_0421_150040_REFERENCE = {
    id: 150040,
    size: [310, 203.5, 62] as const,
    thickness: 1.5,
    designArea: { width: 588.5, height: 564 },
    bleed: 5,
} as const;

/** To the nearest `step`, a half upwards. */
const to = (v: number, step: number) => Math.round(v / step + 1e-6) * step;

/** Lock slot, length along x, `depth` along y, its corners rounded by `r`, centred on (cx, cy). */
function slotHole(cx: number, cy: number, length: number, depth: number, r: number): Pt[] {
    const [x0, x1] = [cx - length / 2 + r, cx + length / 2 - r];
    const [y0, y1] = [cy - depth / 2 + r, cy + depth / 2 - r];
    return [
        ...arcPoints(pt(x1, y0), r, -Math.PI / 2, 0, 12),
        ...arcPoints(pt(x1, y1), r, 0, Math.PI / 2, 12),
        ...arcPoints(pt(x0, y1), r, Math.PI / 2, Math.PI, 12),
        ...arcPoints(pt(x0, y0), r, Math.PI, 1.5 * Math.PI, 12),
    ];
}

export function generateFefco0421_150040(entered: BoxParams): DielineResult {
    // Pacdora lowers a height over the length to the length; so does the size form (`pacdoraFormSize`).
    const params = entered.depth > entered.length ? { ...entered, depth: entered.length } : entered;
    const raw = dims(params);
    // Every size the editor takes is drawn as it is entered, as on Pacdora; this only keeps a drawing from collapsing.
    const L = Math.max(10, raw.L);
    const W = Math.max(10, raw.W);
    const D = Math.max(10, raw.D);
    const board = clamp(raw.t, 0.1, 12);
    const t = fefco0421Drawn(board, L, W, D);
    const f = resolveFlaps(params);
    const b = fefco0421Board(t, board);

    const dust = f.mailerCorner; // N, from the crease: 81 at the reference size
    const lidDepth = f.lidDepth; // W − t = 202
    const tuck = f.tuck; // D − t = 60.5
    const rim = f.foldOffset; // SD: 2t = 3
    const innerDepth = Math.min(f.innerBody, f.mailerInner); // D2: D − 1.5t = 59.75
    const tab = f.mailerInner - innerDepth; // DC − D2 = 3.75
    const slotWidth = f.slotWidth; // 2t = 3
    const count = Math.max(1, Math.round(f.mailerLockCount));
    const slotLength = f.slotLength; // 41
    const tabWidth = Math.min(f.lidTabWidth, slotLength + 1);

    const wallDepth = D - b.wall;
    const x0 = wallDepth; // base left crease: 60.5
    const x1 = x0 + W; // base right crease: 264
    const lidX0 = x1 + D; // lid hinge (right wall is D deep): 326
    const lidX1 = lidX0 + lidDepth; // tuck crease: 528
    // On a thin board the inner wall's own height starts at the end wall's crease: the rim is part of it.
    const innerRun = innerDepth - (b.thin ? rim : 0);
    const y0 = tab + innerRun + rim + wallDepth; // base top crease: 127
    const y1 = y0 + L; // base bottom crease: 437
    const { hingeInset } = b;
    const dustOffset = f.mailerCornerSetback; // NX
    const reliefR = Math.min(f.mailerCornerRadius, dustOffset / 2); // R
    const slope = f.dustShoulderHeight; // NY
    const lidR = f.relief; // R1
    const wallY0 = y0 + hingeInset; // corner hinge line: 129.5 at E
    const wallY1 = y1 - hingeInset; // 434.5
    const creaseY0 = wallY0 - reliefR; // long-wall crease ends: 128 at E
    const creaseY1 = wallY1 + reliefR;
    const dustEdgeX = wallDepth - dustOffset; // left dust edge: 57.5 at E
    const innerInset = f.mailerInnerSetback; // SX
    const cx = x0 + W / 2;
    const tabCentres = Array.from({ length: count }, (_, i) => cx + (i - (count - 1) / 2) * f.mailerSlotPitch);
    const slotR = Math.min(f.slotRadius, slotWidth / 2, slotLength / 2); // CR
    const holes = b.thin ? [] : [
        ...tabCentres.map((c) => slotHole(c, y0 + slotWidth / 2, slotLength, slotWidth, slotR)),
        ...tabCentres.map((c) => slotHole(c, y1 - slotWidth / 2, slotLength, slotWidth, slotR)),
    ];

    const panels: Panel[] = [
        {
            id: 'base', name: 'Base', polygon: rect(x0, y0, W, L), foldAngle: 0, side: 'outside',
            ...(holes.length ? { holes } : {}),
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

    // Corner dust flaps on the long-wall ends, trapped inside the doubled end walls.
    // Tangent point on the relief circle from the dust-body corner: where the gap (NX) is twice the
    // relief radius (R) the tangent is the vertical dust edge itself, else a slanted slit edge.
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
        const bodyNearY = hingeY + s * slope;
        const farY = hingeY + s * dust;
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
        const innerFreeY = rimInnerY + s * innerRun;
        const tabTipY = innerFreeY + s * tab;
        // The tip is the same at both ends; at the bottom end the tab's foot is half a millimetre wider at either side.
        const tip = Math.max(0.5, tabWidth / 2 - b.slant), foot = tabWidth / 2 + (top ? 0 : 0.5);
        const inner: Pt[] = [pt(x0 + innerInset, rimInnerY), pt(x0 + innerInset, innerFreeY)];
        for (const c of tab > 0.01 ? tabCentres : []) {
            inner.push(pt(c - foot, innerFreeY), pt(c - tip, tabTipY), pt(c + tip, tabTipY), pt(c + foot, innerFreeY));
        }
        inner.push(pt(x1 - innerInset, innerFreeY), pt(x1 - innerInset, rimInnerY));
        panels.push(
            {
                id: `end-${name}`, name: `End wall ${name}`,
                polygon: rect(x0, Math.min(baseY, rimOuterY), W, wallDepth),
                hinge: hinge(pt(x0, baseY), pt(x1, baseY)),
                ...(b.thin ? {
                    hingeGaps: tabCentres.map((c) => ({ a: pt(c - slotLength / 2, baseY), b: pt(c + slotLength / 2, baseY) })),
                    slits: tabCentres.flatMap((c) => {
                        const [left, right, out, foot] = [c - slotLength / 2, c + slotLength / 2, baseY + s * b.cutUp, baseY - s * slotWidth];
                        return [
                            { a: pt(left, out), b: pt(left, foot) }, { a: pt(left, foot), b: pt(right, foot) }, { a: pt(right, foot), b: pt(right, out) },
                        ];
                    }),
                } : {}),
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
                // Pacdora draws the rim's inner crease on flutes only.
                ...(b.thin ? { hingeGaps: [{ a: pt(x0, rimInnerY), b: pt(x1, rimInnerY) }] } : {}),
                parentId: `rim-${name}`, foldAngle: 90, foldStage: [0.42, 0.57],
                side: 'outside', stackLayer: 2,
            },
        );
    }

    // Hinged lid off the right wall: L+t long (t/2 overhang each end), 45°
    // chamfers at the hinge ends, diagonal shoulders into the tuck crease.
    const lidY0 = y0 - t / 2; // 126.25
    const lidY1 = y1 + t / 2; // 437.75
    const tuckDrop = to(1.5 * b.rim, 0.5);
    const tuckInset = tuckDrop - t / 2;
    const tuckY0 = y0 + tuckInset; // 130.75
    const tuckY1 = y1 - tuckInset; // 433.25
    // 45° chamfer from the hinge arc (centre lidX0/wallY0, radius lidR) to the lid edge.
    const chamfer = hingeInset + lidR / Math.SQRT2 + t / 2;
    const arcOff = lidR / Math.SQRT2;
    // Diagonal shoulder into the tuck crease runs at 15° to the drop.
    const shoulderRun = tuckDrop * Math.tan(Math.PI / 12);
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

    // Front tuck flap: folds down outside the left wall.
    const r = Math.max(0, Math.min(f.tuckRadius, tuck / 2, (tuckY1 - tuckY0) / 2)); // GR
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
