import type { BoxParams, Panel, Pt } from '../../../types/design';
import { arcPoints, pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims } from './parts';

/**
 * Pacdora 151040 "Magnet box flip top", by the rules of its Manufacture knife
 * at 111 sizes and boards (2026-12-30, fixtures/dielines/knife-151040.json).
 *
 * One blank, top to bottom in the editor: lid/back panel (D deep, a
 * semicircular thumb notch in its free edge) with a shaped ear flap on each
 * side, the L x W base with a gusset wing on each side (two diagonal creases
 * from the wing's outer edge to the base corners), the front wall (D deep,
 * ears like the lid's), the front face, and the tapered magnet flap
 * (1.5-degree sides, round corners). The column panels sit one board inside
 * the L-wide crease span; the wings are D wide, giving a constant overall
 * width L+2D. Rows: D + W + D + (W-t) + (D-t), so the overall height falls
 * 2 mm per mm of board. Bleed 3 mm.
 *
 * The three signed-in DXFs of 2026-12-28 (sess-4090179603) agree at t=0.5.
 * Those filed as t=0.2 and t=0.8 are the knife's drawings at 0.8 and 0.2, the
 * other way round; the knife states its board in the drawing's own Details
 * (OF = R = t), so it decides here.
 */
export const MAGNET_151040_REFERENCE = {
    size: [200.6, 100.9, 50.45] as const,
    // [thickness, overall width, overall height] of the cut, from the knife.
    points: [
        [0.2, 301.5, 352.593],
        [0.5, 301.5, 351.993],
        [0.8, 301.5, 351.393],
    ] as const,
};

/** Degrees the wing's ends and the magnet flap's sides lean in. */
const LEAN = Math.tan(1.5 * Math.PI / 180);
const whole = (v: number) => Math.floor(v + 0.5 + 1e-6);

/** What Pacdora's Details open at, by size and board (its names in brackets). */
export function magnetFlipTop151040Specs(L: number, W: number, D: number, t: number) {
    const earStep = clamp(whole(D / 10), 1, 5);
    const earShelf = clamp(whole(D / 20), 1, 3);
    const earR = Math.max(1, whole(D / 10));
    // Centre of the ear's round, from the wing's outer edge, and where the ear's straight end meets it:
    // Pacdora moves the first three times as fast with the board as the ear's slanted side.
    const slant = earShelf + earR + earR * Math.SQRT2;
    return {
        /** Step beside the lid (X), its drop (Y), the ear's round (R1). */
        earStep, earShelf, earR,
        earCentre: slant + (3 * t - 1) * Math.SQRT1_2,
        earEnd: slant + t * Math.SQRT2,
        /** Thumb notch: half its width (R2) and its depth (R3). */
        notchR: Math.min(7.5, D / 2), notchDepth: Math.min(7.5, D / 4),
        /** Magnet flap's corners (TR). */
        flapR: Math.max(1, whole((D - t) / 8)),
    };
}

const mirrorX = (poly: Pt[], width: number): Pt[] =>
    poly.map((p) => pt(width - p.x, p.y)).reverse();

export function generateMagnetFlipTop151040(params: BoxParams) {
    const { L, W, D, t } = dims(params);
    const flap = (key: 'wing' | 'bleed', fallback: number, min: number, max: number) => {
        const v = params.flapSizes?.[key];
        const mm = typeof v === 'number' && Number.isFinite(v)
            ? (params.unit === 'in' ? v * 25.4 : v) : fallback;
        return clamp(mm, min, max);
    };
    const bleed = flap('bleed', 3, 0, 15);
    const specs = magnetFlipTop151040Specs(L, W, D, t);
    const inset = t;
    const width = L + 2 * D;
    const colL = D + inset;
    const colR = D + L - inset;
    const mid = width / 2;
    // Rows, top to bottom.
    const yLid = 0;
    const yBase = D;
    const yFrontWall = D + W;
    const yFrontFace = 2 * D + W;
    const faceH = W - t;
    const yFlap = yFrontFace + faceH;
    const flapH = D - t;

    // Shaped ear on the left of a D-deep row; `stepAtTop` for the lid row,
    // mirrored for the front-wall row: a step, a slope as deep as the shelf,
    // the shelf, a round of 135 degrees and the slanted side back to the
    // inner corner, eased by a round as deep as the board.
    const { earStep, earShelf, earR } = specs;
    const earW = flap('wing', colL - specs.earCentre, Math.min(5, colL - specs.earCentre), Math.max(5, D));
    const earEnd = colL - earW + specs.earEnd - specs.earCentre;
    const ear = (rowTop: number, stepAtTop: boolean, shelfEnd: boolean): Pt[] => {
        const outer = colL - earW;
        const yFree = stepAtTop ? rowTop : rowTop + D;
        const yInner = stepAtTop ? rowTop + D : rowTop;
        const s = stepAtTop ? 1 : -1;
        const arc = arcPoints(pt(outer, yFree + s * (earShelf + earR)), earR, -s * Math.PI / 2, -s * Math.PI * 1.25, 16);
        return [
            pt(colL, yFree), pt(colL - earStep, yFree), pt(colL - earStep - earShelf, yFree + s * earShelf),
            // Over 1 mm board Pacdora's shelf runs past the round's start here, on every ear but the front right.
            ...(shelfEnd ? [pt(earEnd, yFree + s * earShelf)] : []),
            ...arc,
            ...arcPoints(pt(D, yInner), inset, -s * Math.PI / 4, 0, 6).slice(0, -1),
            pt(colL, yInner),
        ];
    };

    const panels: Panel[] = [];
    const add = (p: Panel) => panels.push(p);
    // Base (root): crease to crease (L x W); the column panels above and
    // below sit inset one board inside that span, as in the DXF. Each base
    // corner is relieved by a quarter arc r=t centred on the corner,
    // joining the column panel's side edge to the wing's hinge corner.
    const relief = (cx: number, cy: number, startDeg: number): Pt[] =>
        arcPoints(pt(cx, cy), inset,
            startDeg * Math.PI / 180, (startDeg - 90) * Math.PI / 180, 6).slice(1, -1);
    add({
        id: 'base', name: 'Base',
        polygon: [
            pt(colL, yBase), pt(colR, yBase),
            ...relief(D + L, yBase, 180),
            pt(D + L, yBase + inset), pt(D + L, yBase + W - inset),
            ...relief(D + L, yBase + W, 270),
            pt(colR, yBase + W), pt(colL, yBase + W),
            ...relief(D, yBase + W, 0),
            pt(D, yBase + W - inset), pt(D, yBase + inset),
            ...relief(D, yBase, 90),
        ],
        foldAngle: 0, side: 'outside',
    });
    // Lid / back panel with thumb notch.
    const { notchR, notchDepth } = specs;
    add({
        id: 'lid', name: 'Lid',
        polygon: [
            pt(colL, yLid), pt(mid - notchR, yLid),
            ...arcPoints(pt(mid, yLid), notchR, Math.PI, 0, 32).slice(1).map((p) => pt(p.x, yLid + (p.y - yLid) * notchDepth / notchR)),
            pt(colR, yLid), pt(colR, yBase), pt(colL, yBase),
        ],
        hinge: { a: pt(colL, yBase), b: pt(colR, yBase) },
        parentId: 'base', foldAngle: 90, foldStage: [0.15, 0.55], side: 'outside',
    });
    // Front wall, front face, magnet flap.
    add({
        id: 'front-wall', name: 'Front Wall', polygon: rect(colL, yFrontWall, colR - colL, D),
        hinge: { a: pt(colL, yFrontWall), b: pt(colR, yFrontWall) },
        parentId: 'base', foldAngle: 90, foldStage: [0.15, 0.55], side: 'outside',
    });
    add({
        id: 'front-face', name: 'Front Face', polygon: rect(colL, yFrontFace, colR - colL, faceH),
        hinge: { a: pt(colL, yFrontFace), b: pt(colR, yFrontFace) },
        parentId: 'front-wall', foldAngle: 90, foldStage: [0.5, 0.85], side: 'outside',
    });
    // The round starts its own radius up the side, so it ends a hair short of the flap's full depth.
    const { flapR } = specs;
    const tanY = yFlap + flapH - flapR;
    const tanL = colL + (flapH - flapR) * LEAN;
    const tanR = colR - (flapH - flapR) * LEAN;
    const lean = 1.5 * Math.PI / 180;
    const cL = pt(tanL + flapR * Math.cos(lean), tanY - flapR * Math.sin(lean));
    const cR = pt(tanR - flapR * Math.cos(lean), cL.y);
    add({
        id: 'magnet-flap', name: 'Magnet Flap',
        polygon: [
            pt(colL, yFlap), pt(colR, yFlap), pt(tanR, tanY),
            ...arcPoints(cR, flapR, lean, Math.PI / 2, 16).slice(1),
            ...arcPoints(cL, flapR, Math.PI / 2, Math.PI - lean, 16),
        ],
        hinge: { a: pt(colL, yFlap), b: pt(colR, yFlap) },
        parentId: 'front-face', foldAngle: 90, foldStage: [0.8, 1], side: 'outside',
    });
    // Ears on the lid and front-wall rows.
    for (const [rowTop, stepAtTop, prefix, parent] of [
        [yLid, true, 'lid', 'lid'],
        [yFrontWall, false, 'front', 'front-wall'],
    ] as const) {
        add({
            id: `${prefix}-ear-left`, name: `${prefix === 'lid' ? 'Lid' : 'Front'} Ear Left`,
            polygon: ear(rowTop, stepAtTop, true),
            hinge: { a: pt(colL, rowTop), b: pt(colL, rowTop + D) },
            parentId: parent, foldAngle: 90, foldStage: [0.05, 0.4], side: 'outside',
        });
        add({
            id: `${prefix}-ear-right`, name: `${prefix === 'lid' ? 'Lid' : 'Front'} Ear Right`,
            polygon: mirrorX(ear(rowTop, stepAtTop, stepAtTop), width),
            hinge: { a: pt(colR, rowTop), b: pt(colR, rowTop + D) },
            parentId: parent, foldAngle: 90, foldStage: [0.05, 0.4], side: 'outside',
        });
    }
    // Gusset wings beside the base.
    // Wing hinge corners sit one board inside the base corners (the relief
    // arc ends); the ends lean in 1.5 degrees from there.
    const wingInset = D * LEAN;
    const wingLeft: Pt[] = [
        pt(D, yBase + inset), pt(0, yBase + inset + wingInset),
        pt(0, yBase + W - inset - wingInset), pt(D, yBase + W - inset),
    ];
    const gussets = (sign: 1 | -1) => {
        const outerX = sign < 0 ? 0 : width;
        const off = inset / (1 - LEAN); // where 45 degrees from the base corner meets the wing's leaning end
        const hingeX = sign < 0 ? D - off : width - D + off;
        // The diagonals run at 45 degrees to the base corners; when the
        // width outgrows twice the depth their outer ends leave the wing
        // midpoint and sit 2D / W down the outer edge instead (probes
        // 2026-12-29: starts at 90.9/110.9 for 200.6x110.9x45.45 and
        // 80.9/100.9 for 200.6x100.9x40.45, midpoint at the default).
        const midY = yBase + W / 2;
        return [
            { a: pt(outerX, Math.min(midY, 2 * D)), b: pt(hingeX, yBase + off) },
            { a: pt(outerX, Math.max(midY, W)), b: pt(hingeX, yBase + W - off) },
        ];
    };
    // Wing creases stop one board short of the base corners (relief arcs).
    const wingGaps = (x: number) => [
        { a: pt(x, yBase), b: pt(x, yBase + inset) },
        { a: pt(x, yBase + W - inset), b: pt(x, yBase + W) },
    ];
    add({
        id: 'wing-left', name: 'Side Wing Left', polygon: wingLeft,
        hinge: { a: pt(D, yBase), b: pt(D, yBase + W) }, hingeGaps: wingGaps(D),
        parentId: 'base', foldAngle: 90, foldStage: [0.05, 0.45],
        creases: gussets(-1), side: 'outside',
    });
    add({
        id: 'wing-right', name: 'Side Wing Right', polygon: mirrorX(wingLeft, width),
        hinge: { a: pt(width - D, yBase), b: pt(width - D, yBase + W) }, hingeGaps: wingGaps(width - D),
        parentId: 'base', foldAngle: 90, foldStage: [0.05, 0.45],
        creases: gussets(1), side: 'outside',
    });

    const result = buildDielineResult(panels, { bleed, tidyBleed: true, bleedIncludesGlue: true });
    // Pacdora's overall height adds the rows up with the magnet flap a
    // full D-t deep (352.15 at t=0.5); the flap's rounded corners cut
    // 0.157 short of that, so the cut bounds are 351.993. The dimension
    // label follows Pacdora's row sum.
    const labelMm = 3 * D + 2 * W - 2 * t;
    return {
        ...result, bleedPath: bleed > 0 ? result.bleedPath : '', dxfBleed: bleed > 0,
        editorHeight: { mm: result.overallSize.height, labelMm },
    };
}
