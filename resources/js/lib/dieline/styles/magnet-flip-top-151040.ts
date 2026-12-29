import type { BoxParams, Panel, Pt } from '../../../types/design';
import { arcPoints, pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims } from './parts';

/**
 * Pacdora 151040 "Magnet box flip top" (new10 Group C, 2026-12-28).
 * Built from the signed-in DXFs in sess-4090179603 (default white-350g
 * t=0.5, custom t=0.2 and t=0.8; the DXF holds the blank twice offset
 * (30,60), one blank is the design area). Manufacture size read from
 * the DXF name/creases: 200.6 x 100.9 x 50.45 mm.
 *
 * One blank, top to bottom in the editor: lid/back panel (D deep, a
 * r7.5 semicircular thumb notch in its free edge) with a shaped ear
 * flap on each side, the L x W base with a gusset wing on each side
 * (two diagonal creases from the wing's outer midpoint to the base
 * corners), the front wall (D deep, ears like the lid's), the front
 * face, and the tapered magnet flap (1.5-degree sides, r6 corners).
 * The column panels sit inset (1-t) from the L-wide crease span, so
 * the panel width is L-2(1-t); the wings are D wide, giving a constant
 * overall width L+2D. Rows: D + W + D + (W-1+t) + (D+t-1.157), so the
 * overall height grows 2 mm per mm of board. Bleed 3 mm.
 * Single-blank cut bounds: 301.5 x 351.393 (t=0.2), 301.5 x 351.993
 * (t=0.5), 301.5 x 352.593 (t=0.8). Corner relief arcs at the base
 * corners are r=(1-t). Intermediate thicknesses and other sizes
 * follow these formulas; they were not read live on Pacdora (see
 * docs/pacdora-new10-c-111100-151040.md).
 */
export const MAGNET_151040_REFERENCE = {
    size: [200.6, 100.9, 50.45] as const,
    // [thickness, overall width, overall height] from the DXF cut bounds.
    points: [
        [0.2, 301.5, 351.393],
        [0.5, 301.5, 351.993],
        [0.8, 301.5, 352.593],
    ] as const,
    inset: (t: number) => clamp(1 - t, 0.1, 1),
};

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
    const inset = MAGNET_151040_REFERENCE.inset(t);
    const width = L + 2 * D;
    const colL = D + inset;
    const colR = D + L - inset;
    const mid = width / 2;
    // Rows, top to bottom.
    const yLid = 0;
    const yBase = D;
    const yFrontWall = D + W;
    const yFrontFace = 2 * D + W;
    const faceH = Math.max(10, W - 1 + t);
    const yFlap = yFrontFace + faceH;
    const flapH = Math.max(10, D + t - 1.157);
    const yBottom = yFlap + flapH;

    // Ear width anchors in D at t=0.8 (probes 2026-12-29 sess-3223050430:
    // 29.276 at D=40.45, 31.862 at D=45.45, 35.862 at D=50.45), moving
    // 1.122 per mm of board (read at the default depth); between the
    // anchors it is interpolated, outside them the end slopes run on.
    const earBase = D <= 40.45 ? 29.276 + (D - 40.45) * 0.517
        : D <= 45.45 ? 29.276 + (D - 40.45) * 0.517
        : D <= 50.45 ? 31.862 + (D - 45.45) * 0.8
        : 35.862 + (D - 50.45) * 0.8;
    const earW = flap('wing', clamp(earBase + 1.122 * (t - 0.8), 5, Math.max(5, D - 2)), 5, Math.max(5, D));
    // Shaped ear on the left of a D-deep row; `stepAtTop` for the lid row,
    // mirrored for the front-wall row. Probes 2026-12-29: the step inset
    // and arc centre sit round(0.16 D) from the free edge (8/7/6 at
    // D=50.45/45.45/40.45), the outer corner radius is round(D/10)
    // capped at 5 (5/5/4), and the step shelf is centre minus radius
    // (3/2/2) below the free edge; diagonal cut back to the inner corner.
    const earStep = clamp(Math.round(D * 0.16), 2, 12);
    const earR = clamp(Math.round(D / 10), 2, 5);
    const earShelf = Math.max(0, earStep - earR);
    const ear = (rowTop: number, stepAtTop: boolean): Pt[] => {
        const outer = colL - earW;
        const yFree = stepAtTop ? rowTop : rowTop + D;
        const yInner = stepAtTop ? rowTop + D : rowTop;
        const s = stepAtTop ? 1 : -1;
        const arcC = pt(outer, yFree + s * earStep);
        // Around the outer (left) side of the corner, not through the ear.
        const arc = arcPoints(arcC, earR,
            Math.atan2(s * -earR, 0.353), Math.atan2(s * earR * 0.707, -earR * 0.707) - s * 2 * Math.PI, 10);
        return [
            pt(colL, yFree), pt(colL - (earStep - earShelf), yFree), pt(colL - earStep, yFree + s * earShelf),
            pt(outer + 0.353, yFree + s * earShelf),
            ...arc.slice(1),
            pt(colL - 0.146, yInner - s * 0.354),
            pt(colL, yInner),
        ];
    };

    const panels: Panel[] = [];
    const add = (p: Panel) => panels.push(p);
    // Base (root): crease to crease (L x W); the column panels above and
    // below sit inset (1-t) inside that span, as in the DXF. Each base
    // corner is relieved by a quarter arc r=(1-t) centred on the corner,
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
    const notchR = Math.min(7.5, D / 3, L / 8);
    add({
        id: 'lid', name: 'Lid',
        polygon: [
            pt(colL, yLid), pt(mid - notchR, yLid),
            ...arcPoints(pt(mid, yLid), notchR, Math.PI, 0, 16).slice(1),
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
    const taper = Math.tan(1.5 * Math.PI / 180);
    const tanY = yBottom - 5.843;
    const tanL = colL + Math.max(0, flapH - 5.843) * taper;
    const tanR = colR - Math.max(0, flapH - 5.843) * taper;
    const cL = pt(tanL + 5.998, yBottom - 6);
    const cR = pt(tanR - 5.998, yBottom - 6);
    add({
        id: 'magnet-flap', name: 'Magnet Flap',
        polygon: [
            pt(colL, yFlap), pt(colR, yFlap), pt(tanR, tanY),
            ...arcPoints(cR, 6, Math.atan2(0.157, 5.998), Math.PI / 2, 10).slice(1),
            pt(cL.x, yBottom),
            ...arcPoints(cL, 6, Math.PI / 2, Math.atan2(0.157, -5.998), 10).slice(1),
        ],
        hinge: { a: pt(colL, yFlap), b: pt(colR, yFlap) },
        parentId: 'front-face', foldAngle: 90, foldStage: [0.8, 1], side: 'outside',
    });
    // Ears on the lid and front-wall rows.
    for (const [rowTop, stepAtTop, prefix, parent] of [
        [yLid, true, 'lid', 'lid'],
        [yFrontWall, false, 'front', 'front-wall'],
    ] as const) {
        const left = ear(rowTop, stepAtTop);
        add({
            id: `${prefix}-ear-left`, name: `${prefix === 'lid' ? 'Lid' : 'Front'} Ear Left`,
            polygon: left,
            hinge: { a: pt(colL, rowTop), b: pt(colL, rowTop + D) },
            parentId: parent, foldAngle: 90, foldStage: [0.05, 0.4], side: 'outside',
        });
        add({
            id: `${prefix}-ear-right`, name: `${prefix === 'lid' ? 'Lid' : 'Front'} Ear Right`,
            polygon: mirrorX(left, width),
            hinge: { a: pt(colR, rowTop), b: pt(colR, rowTop + D) },
            parentId: parent, foldAngle: 90, foldStage: [0.05, 0.4], side: 'outside',
        });
    }
    // Gusset wings beside the base.
    // Wing hinge corners sit (1-t) inside the base corners (the relief
    // arc ends); the outer corners are a further 1.321 in (DXF diagonal).
    const wingInset = Math.min(1.321, W / 4);
    const wingLeft: Pt[] = [
        pt(D, yBase + inset), pt(0, yBase + inset + wingInset),
        pt(0, yBase + W - inset - wingInset), pt(D, yBase + W - inset),
    ];
    const gussets = (sign: 1 | -1) => {
        const outerX = sign < 0 ? 0 : width;
        const off = inset + 0.013;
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
    // DXF wing creases stop (1-t) short of the base corners (relief arcs).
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
    // full D+t-1 deep (352.15 at t=0.5); the flap's rounded corners cut
    // 0.157 short of that, so the cut bounds are 351.993. The dimension
    // label follows Pacdora's row sum, the geometry stays DXF-exact.
    const labelMm = 3 * D + 2 * W + 2 * t - 2;
    return {
        ...result, bleedPath: bleed > 0 ? result.bleedPath : '', dxfBleed: bleed > 0,
        editorHeight: { mm: result.overallSize.height, labelMm },
    };
}
