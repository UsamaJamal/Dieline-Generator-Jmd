import type { BoxParams, Panel, Pt } from '../../../types/design';
import { arcPoints, offset, polygonsToPath, pt, rect, union } from '../geometry';
import { buildDielineResult } from '../result';
import { clamp, dims, hinge } from './parts';

/**
 * Pacdora 157080 Packaging Renovate Box (gift flip-lid box with sleeve).
 * Reference evidence, 2026-12-23, public page + free DXF download at defaults
 * (no login): Manufacture 150 x 60 x 60 mm on 350g white (t = 0.5).
 * The DXF (mm, layers cuts/folds/bleeds) contains two identical sheets offset
 * by (30, 60); one sheet's cut bounds are 385.0 x 399.353 mm, matching the
 * page's design area 15.1575 x 15.7226 in. Layout read from that sheet:
 * a separate sleeve strip (band width 90, panels 62/62.5/62/62 + glue
 * trapezoid 13) and a main blank: tip trapezoid 13, lid panel 150 x 84.853
 * with three 30 x 36.742 oval holes and diamond side flaps reaching 42.426
 * (r3 rounded corners, sampled on the DXF arcs), walls 149 x 60/60 — inset
 * 0.5 from the 150 column, so their folds span x166..315 — with 10-wide
 * side tabs hinged on those folds and edge slots, base row 61 carrying
 * 69.5 wing/gusset flaps with diagonal creases, wall 60, stepped bottom
 * flap 60.5. Panel polygons below are the DXF coordinates (x-30,
 * 462.353-y) at factory size, scaled parametrically for other sizes.
 *
 * Thickness calibration: authoritative design-area sweep 2026-12-23, every
 * enabled grade selected one by one at fixed Manufacture 150 x 60 x 60.
 * Width shrinks as paperboard thickens, drops at N-flute, jumps at F/E,
 * then drops again at B-flute; height grows throughout.
 *
 * Stepped formula (2026-12-28 checklist): every recorded point is exact
 * under wing = W + 10 - t, spacing stepped 6 (t <= 1) / 10 (t > 1),
 * sheet height 397.853 + 3t at factory size, and sleeve panels by regime
 * (paper [W+1.5+t, D+2+t, W+1.5+t, D+1.5+t]; corrugated [W-0.5+4t,
 * D+0.5+3t, W+0.5+4t, D+0.5+3t]). Interpolating the design area between
 * N (t=1) and F (t=1.2) instead smoothed over the spacing step and put
 * E-flute at its 1.1 mm floor 2 mm narrow with a 67.9 wing; the stepped
 * formula gives 387.8 wide with wing 68.9. Custom thicknesses between
 * recorded points follow the formula, still not live-measured.
 */
export const RENOVATE_157080_CALIBRATION = {
    // [thickness mm, design-area width mm, design-area height mm]
    points: [
        [0.2, 385.6, 398.45], // art 200g / art custom
        [0.26, 385.48, 398.63], // kraft 190g
        [0.27, 385.46, 398.66], // white 210g
        [0.32, 385.36, 398.81], // art 350g
        [0.33, 385.34, 398.84], // kraft 250g
        [0.35, 385.3, 398.9], // white 250g
        [0.42, 385.16, 399.11], // white 300g
        [0.46, 385.08, 399.23], // kraft 350g
        [0.5, 385.0, 399.35], // white 350g / white+kraft custom
        [0.55, 384.9, 399.5], // white 400g
        [1.0, 384.0, 400.85], // corrugated N
        [1.2, 387.6, 401.45], // corrugated F
        [1.5, 387.0, 402.35], // corrugated E / corrugated custom
        [2.5, 385.0, 405.35], // corrugated B edited thickness, DXF 2026-12-24
        [3.0, 384.0, 406.85], // corrugated B
    ] as const,
    /**
     * Design-area offset from the t = 0.5 sheet, interpolated between points.
     * Sweep heights are Pacdora's 2-decimal display; the DXF sheet is
     * 399.353 tall, so height offsets are taken from 399.35 and every
     * recorded height reproduces exactly at display precision.
     */
    offset(t: number): { width: number; height: number } {
        const pts = RENOVATE_157080_CALIBRATION.points;
        const at = (i: number) => ({ width: pts[i][1] - 385.0, height: pts[i][2] - 399.35 });
        if (t <= pts[0][0]) {
            const s = (t - pts[0][0]) / (pts[1][0] - pts[0][0]);
            const a = at(0), b = at(1);
            return { width: a.width + (b.width - a.width) * s, height: a.height + (b.height - a.height) * s };
        }
        for (let i = 1; i < pts.length; i++) {
            if (t <= pts[i][0]) {
                const s = (t - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
                const a = at(i - 1), b = at(i);
                return { width: a.width + (b.width - a.width) * s, height: a.height + (b.height - a.height) * s };
            }
        }
        // Past B-flute the template greys out (max 3 mm); hold the B point.
        return at(pts.length - 1);
    },
};

/** Editable flap defaults (mm at factory size); every field moves geometry. */
export function renovateFlapSpecs(params: BoxParams) {
    const { L, W, D, t } = dims(params);
    // DXF 2026-12-24 per flute: gap 6 paper/N, 10 F/E/B; bleed 3 paper, 5 corrugated.
    const gap = t > 1 ? 10 : 6;
    return {
        // Wing and lid defaults are the geometry itself at every thickness
        // (wing W + 10 - t; lid D + 24.853 fixed — per-flute DXFs 2026-12-24
        // keep the lid row 84.853 on N/F/E/B, the extra height is hinge
        // allowance below the base/front wall), so the blue labels and
        // Details fields never disagree with the drawn flap on corrugated.
        wing: [Math.max(10, W + 10 - t), 5, Math.max(10, W * 1.5)],
        lid: [D + 24.853, Math.max(10, D * 0.5), D * 2 + 40],
        tip: [13, 0, 60],
        sleeveBand: [Math.max(20, L * 0.6), 10, Math.max(20, L)],
        sleeveGlue: [13, 0, 40],
        spacing: [t > 1 ? 10 : 6, 0, 80],
        // Paper custom runs to 0.8 mm and still bleeds 3; only corrugated bleeds 5.
        // Without a stock, 0.8 mm is the paper custom top, so it bleeds 3.
        bleed: [(params.measuredEditorStock ? params.measuredEditorStock.startsWith('corrugated-') : t > 0.8) ? 5 : 3, 0, 10],
    } as const;
}

const ellipse = (cx: number, cy: number, rx: number, ry: number): Pt[] =>
    Array.from({ length: 36 }, (_, i) => {
        const a = (i / 36) * Math.PI * 2;
        return pt(cx + rx * Math.cos(a), cy + ry * Math.sin(a));
    });

/** Piecewise-linear read of a detail measured on the per-flute DXFs. */
const measured157080 = (t: number, pts: [number, number][]) => {
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
        if (t <= pts[i][0]) {
            const [t0, v0] = pts[i - 1], [t1, v1] = pts[i];
            return v0 + (v1 - v0) * (t - t0) / (t1 - t0);
        }
    }
    return pts[pts.length - 1][1];
};

export function generateFlipTopRenovate(params: BoxParams) {
    const { L, W, D, t } = dims(params);
    const specs = renovateFlapSpecs(params);
    const take = (key: keyof typeof specs, flapKey: string) => {
        const v = (params.flapSizes as Record<string, number> | undefined)?.[flapKey];
        const [fallback, min, max] = specs[key];
        const mm = typeof v === 'number' && Number.isFinite(v)
            ? (params.unit === 'in' ? v * 25.4 : v) : fallback;
        return clamp(mm, min, max);
    };
    const wing = Math.max(5, take('wing', 'renovateWing'));
    const lidH = Math.max(10, take('lid', 'renovateLid'));
    const tip = take('tip', 'renovateTip');
    const sleeveBand = take('sleeveBand', 'renovateSleeve');
    const sleeveGlue = take('sleeveGlue', 'renovateGlue');
    const spacing = take('spacing', 'partGap');
    const bleed = take('bleed', 'bleed');

    // Main blank column; DXF column x 165.5..315.5, sleeve x 0..90, gap 6.
    // The diamond lid flaps reach 42.426 * L/150 sideways; on a long, narrow
    // box that passes the wing, so the column shifts right to keep the
    // spacing between the sleeve and the nearest box edge instead of
    // overlapping the sleeve piece.
    const sx = L / 150; // DXF insets scale with length
    const reach = Math.max(wing, 42.426 * sx);
    const colX = sleeveBand + spacing + reach;
    const colR = colX + L;
    // Stack, top to bottom (per-flute DXF rows): tip 13, lid 84.853 fixed,
    // wall 60, wall 60, base 60 + 2t hinge allowance, wall 60, stepped
    // bottom flap 60 + t (59.5 panel + 2t allowance at t = 0.5; B-flute
    // rows 217.853/223.853/277.853/283.853/343.853/349.853/406.853).
    // Sheet height 397.853 + 3t at factory size on every material.
    const yTip = 0;
    const yLid = yTip + tip;
    const yWall1 = yLid + lidH;
    const yWall2 = yWall1 + D;
    const yBase = yWall2 + W;
    const yWall3 = yBase + D + 2 * t;
    const yBottom = yWall3 + W;
    const sheetH = yBottom + W + t;

    const panels: Panel[] = [];
    const box = { side: 'outside' as const, part: 'tray' as const };
    // Base panel (root) with wing/gusset flaps. DXF wing outline (left):
    // (165.5,218.853)(96,218.853)(96,276.802)(106,277.853)(106,279.353)
    // (165,338.353)(165.5,338.353); folds: diagonal (106,277.353)-
    // (164.5,218.853), horizontal y278.353, diagonal (135.25,308.603)-
    // (165.5,278.353); notch slit x106..106.75, y241.353..256.353.
    panels.push({
        id: 'base', name: 'Base',
        // DXF top corners step diagonally from the 149-wide wall fold
        // (166,217.853) out to the 150 column edge (165.5,218.853).
        polygon: [
            pt(colX + measured157080(t, [[0.5, 0.5], [1, 0]]) * sx, yBase),
            pt(colR - measured157080(t, [[0.5, 0.5], [1, 0]]) * sx, yBase),
            pt(colR, yBase + 2 * t), pt(colR, yWall3), pt(colX, yWall3), pt(colX, yBase + 2 * t),
        ],
        foldAngle: 0,
        // DXF folds 2t below the base top edge (wing top edge) and at the
        // base bottom (y 277.853 factory), either side of the hinge strip.
        creases: [
            { a: pt(colX, yBase + 2 * t), b: pt(colR, yBase + 2 * t) },
            { a: pt(colX, yBase + D), b: pt(colR, yBase + D) },
        ],
        ...box,
    });
    for (const dir of [-1, 1] as const) {
        const name = dir < 0 ? 'left' : 'right';
        const edgeX = dir < 0 ? colX : colR;
        const outerX = edgeX + dir * wing;
        const notchX = edgeX + dir * (wing - 10 * sx);
        const gussetY = yBase + D + t;
        const wingTop = yBase + 2 * t;
        const outerBot = yBase + D + measured157080(t,
            [[0.5, -1.051], [1, -1.406], [1.5, -1.406], [2.5, -1.944], [3, -1.944]]);
        panels.push({
            id: `wing-${name}`, name: `Wing ${name}`,
            // DXF outline (B-flute left): diagonal (170,217.853)-(167,223.853)
            // into the wing top, outer edge to (100,275.909), notch
            // (110,277.853)-(110,286.853), diagonal to (164,340.853).
            polygon: [
                pt(edgeX, wingTop), pt(outerX, wingTop),
                pt(outerX, outerBot), pt(notchX, yBase + D),
                pt(notchX, yBase + D + 3 * t),
                pt(edgeX + dir * t * sx, yBottom - t), pt(edgeX, yBottom - t),
            ],
            hinge: hinge(pt(edgeX, wingTop), pt(edgeX, yBottom - t)),
            parentId: 'base', foldAngle: 90, foldStage: [0.1, 0.4],
            creases: [
                { a: pt(notchX, yBase + D - t), b: pt(edgeX + dir * 2 * t * sx, wingTop) },
                { a: pt(notchX, gussetY), b: pt(edgeX, gussetY) },
                { a: pt(edgeX + dir * (30 + 0.5 * t) * sx, gussetY + 30 + 0.5 * t), b: pt(edgeX, gussetY) },
                // DXF vertical folds on the notch line, either side of the slit.
                { a: pt(notchX, wingTop), b: pt(notchX, wingTop + 22.5) },
                { a: pt(notchX, wingTop + 37.5), b: pt(notchX, yBase + D - t) },
            ],
            // DXF slit opens inward from the notch line, 1.5t wide
            // (0.75 white, 4.5 B-flute), 22.5 below the wing top edge.
            slits: [
                // Diagonal cut from the wing top corner to the tab hinge foot.
                { a: pt(edgeX, wingTop), b: pt(edgeX - dir * t * sx, yBase) },
                { a: pt(notchX, wingTop + 37.5), b: pt(notchX - dir * 1.5 * t, wingTop + 37.5) },
                { a: pt(notchX - dir * 1.5 * t, wingTop + 37.5), b: pt(notchX - dir * 1.5 * t, wingTop + 22.5) },
                { a: pt(notchX - dir * 1.5 * t, wingTop + 22.5), b: pt(notchX, wingTop + 22.5) },
            ],
            ...box,
        });
    }
    // Wall below base + stepped bottom flap (DXF outline, insets x-scaled).
    panels.push({
        id: 'wall-front', name: 'Front wall', polygon: rect(colX, yWall3, L, W),
        hinge: hinge(pt(colX, yWall3), pt(colR, yWall3)),
        parentId: 'base', foldAngle: 90, foldStage: [0.1, 0.4], ...box,
    });
    const step = (v: number) => v * sx;
    const flapTop = yBottom + 2 * t;
    const step1 = measured157080(t, [[0.5, 1.718], [1, 3.034], [1.2, 3.234], [1.5, 3.534], [2.5, 5.768], [3, 6.268]]);
    const step2 = measured157080(t, [[0.5, 2.426], [1, 4.215], [1.2, 4.415], [1.5, 4.715], [2.5, 7.665], [3, 8.165]]);
    const step3 = measured157080(t, [[0.5, 3.618], [1, 6.162], [1.2, 6.344], [1.5, 6.618], [2.5, 10.581], [3, 11.011]]);
    panels.push({
        id: 'bottom-flap', name: 'Bottom flap',
        polygon: [
            // DXF step diagonals (167,343.853)-(170,349.853) on B-flute at
            // both ends of the flap fold, out to the column edges.
            pt(colX + step(t), flapTop),
            pt(colX + step(step1), flapTop + 23.25),
            pt(colX + step(t), flapTop + 23.25), pt(colX + step(t), flapTop + 36.75),
            pt(colX + step(step2), flapTop + 36.75), pt(colX + step(step3), sheetH),
            pt(colR - step(step3), sheetH), pt(colR - step(step2), flapTop + 36.75),
            pt(colR - step(t), flapTop + 36.75), pt(colR - step(t), flapTop + 23.25),
            pt(colR - step(step1), flapTop + 23.25), pt(colR - step(t), flapTop),
        ],
        slits: [
            { a: pt(colX, yBottom), b: pt(colX + step(t), flapTop) },
            { a: pt(colR, yBottom), b: pt(colR - step(t), flapTop) },
        ],
        creases: [{ a: pt(colX + step(t), flapTop), b: pt(colR - step(t), flapTop) }],
        hinge: hinge(pt(colX, yBottom), pt(colR, yBottom)),
        parentId: 'wall-front', foldAngle: 90, foldStage: [0.55, 0.75], ...box,
    });
    // Walls above base are 149 wide (x166..315), inset 0.5 from the 150
    // column the lid/base/front wall use, with 10-wide side tabs hinged on
    // the wall folds (outer edge x156/325) and edge slots (DXF cuts at
    // x165.25..166.5, 21 tall, centred in each wall row: the slot's
    // vertical sits 0.25 outside the column edge, its mouth 1 inside it,
    // crossing the tab hinge at x166).
    // Slot vertical/mouth offsets from the column edge, per-flute DXFs:
    // white -0.25/+1, N +0.5/+1.5, F +0.7/+1.7, E +0.5/+2.5, B +1/+5.
    const slotVert = measured157080(t, [[0.5, -0.25], [1, 0.5], [1.2, 0.7], [1.5, 0.5], [2.5, 1], [3, 1]]);
    const slotMouth = measured157080(t, [[0.5, 1], [1, 1.5], [1.2, 1.7], [1.5, 2.5], [2.5, 4], [3, 5]]);
    const wallSlits = (y0: number, h: number) => [-1, 1].flatMap((dir) => {
        const edgeX = dir < 0 ? colX : colR;
        const cy = y0 + h / 2;
        return [
            { a: pt(edgeX - dir * slotMouth * sx, cy - 11), b: pt(edgeX - dir * slotVert * sx, cy - 10.5) },
            { a: pt(edgeX - dir * slotVert * sx, cy - 10.5), b: pt(edgeX - dir * slotVert * sx, cy + 10.5) },
            { a: pt(edgeX - dir * slotVert * sx, cy + 10.5), b: pt(edgeX - dir * slotMouth * sx, cy + 11) },
        ];
    });
    const wallInset = measured157080(t, [[0.5, 0.5], [1, 0]]) * sx;
    const wallX = colX + wallInset, wallR = colR - wallInset;
    panels.push({
        id: 'wall-back', name: 'Back wall', polygon: rect(wallX, yWall2, wallR - wallX, W),
        // DXF wall folds span x 166..315, inset 0.5 from the column edges.
        hinge: hinge(pt(wallX, yBase), pt(wallR, yBase)),
        parentId: 'base', foldAngle: 90, foldStage: [0.1, 0.4],
        slits: wallSlits(yWall2, W), ...box,
    });
    panels.push({
        id: 'wall-top', name: 'Top wall', polygon: rect(wallX, yWall1, wallR - wallX, D),
        hinge: hinge(pt(wallX, yWall2), pt(wallR, yWall2)),
        parentId: 'wall-back', foldAngle: 90, foldStage: [0.4, 0.6],
        slits: wallSlits(yWall1, D), ...box,
    });
    // DXF tab outline (left): the upper tab runs (166,98.353) diagonally
    // to (156,108.353), down to (156,147.646), diagonally to the r0.5
    // relief arc at (165.854,157.499), arc through (166,157.853); the
    // lower tab mirrors it — arc from (166,157.853) to (165.854,158.207),
    // diagonal to (156,168.06), down to (156,207.853), diagonal to the
    // hinge foot (166,217.853). The 0.5 step at the lid (cut x166,
    // y97.853..98.353) is the wall edge above the upper tab's hinge.
    for (const [wall, y0, h, upper] of [['wall-back', yWall2, W, false], ['wall-top', yWall1, D, true]] as const) {
        for (const dir of [-1, 1] as const) {
            const edgeX = dir < 0 ? colX : colR;
            const hingeX = dir < 0 ? wallX : wallR;
            // Tab outer edge sits 60 in from the wing outer edge on every
            // DXF (x156 paper/N, x160 F/E/B at factory size).
            const outerX = (dir < 0 ? colX - wing : colR + wing) - dir * 60 * sx;
            // Relief arc centre on the slot vertical at the wall junction,
            // r0.5 white/N/F, r1 E, r2 B; diagonal ends at its 45° point.
            const reliefR = measured157080(t, [[0.5, 0.5], [1.2, 0.5], [1.5, 1], [2.5, 1.5], [3, 2]]);
            const junctionY = upper ? y0 + h : y0;
            const relief = Array.from({ length: 5 }, (_, i) => {
                const a = ((upper ? 45 - i * 11.25 : i * 11.25) * Math.PI) / 180;
                return pt(edgeX - dir * (Math.max(slotVert, 0) + reliefR * Math.cos(a)) * sx,
                    junctionY + (upper ? -reliefR : reliefR) * Math.sin(a));
            });
            const midDy = measured157080(t,
                [[0.5, 10.207], [1.2, 10.207], [1.5, 10.414], [2.5, 10.622], [3, 10.829]]);
            panels.push({
                id: `${wall}-tab-${dir < 0 ? 'left' : 'right'}`, name: 'Side tab',
                polygon: upper
                    ? [pt(hingeX, y0 + wallInset / sx), pt(outerX, y0 + 10 + t),
                        pt(outerX, y0 + h - midDy), ...relief]
                    : [...relief, pt(outerX, y0 + midDy),
                        pt(outerX, y0 + h - 10), pt(hingeX, y0 + h)],
                hinge: hinge(pt(hingeX, upper ? y0 + wallInset / sx : y0), pt(hingeX, y0 + h)),
                // DXF tab folds stop either side of the edge slot.
                hingeGaps: [{ a: pt(hingeX, y0 + h / 2 - 10.8), b: pt(hingeX, y0 + h / 2 + 10.8) }],
                parentId: wall, foldAngle: 90, foldStage: [0.5, 0.7], ...box,
            });
        }
    }
    // Lid with three oval holes: DXF ellipse centres 30/75/120 from the
    // column edge, rx 15, ry 18.371, centred in the lid row.
    const holes = [30, 75, 120].map((cx) =>
        ellipse(colX + cx * sx, yLid + lidH / 2, 15 * sx, Math.min(18.371, lidH * 0.45)));
    if (params.options?.window) {
        holes.push(rect(colX + L * 0.35, yLid + lidH * 0.3, L * 0.3, lidH * 0.4));
    }
    panels.push({
        id: 'lid', name: 'Lid', polygon: rect(colX, yLid, L, lidH), holes,
        hinge: hinge(pt(colX + 0.5 * sx, yWall1), pt(colR - 0.5 * sx, yWall1)),
        parentId: 'wall-top', foldAngle: 90, foldStage: [0.6, 0.9], ...box,
    });
    // Diamond lid flaps: DXF outline points (left, from lid top corner),
    // x offsets from the column edge, y as a fraction of the lid row.
    // The four rounded corners are DXF r3 arcs (centres below, in the same
    // local coords, joining the point pairs 3-4, 5-6, 12-13, 14-15);
    // sampling each arc in 6 chords keeps the polygon within ~0.02 mm
    // of the arc instead of cutting across it (up to 0.65 mm as a chord).
    const diamond: [number, number][] = [
        [0, 84.853], [-13.906, 70.947], [-14.142, 72.125], [-19.546, 75.471],
        [-23.247, 75.041], [-32.615, 65.673], [-33.044, 61.973],
        [-29.698, 56.569], [-28.52, 56.333], [-42.426, 42.427],
        [-28.52, 28.52], [-29.698, 28.284], [-33.044, 22.88],
        [-32.615, 19.18], [-23.247, 9.812], [-19.546, 9.383],
        [-14.142, 12.728], [-13.906, 13.907], [0, 0],
    ];
    const diamondArcs: Record<number, [number, number]> = {
        3: [-21.126, 72.92], 5: [-30.493, 63.552],
        12: [-30.493, 21.301], 14: [-21.126, 11.933],
    };
    const diamondLocal: [number, number][] = diamond.flatMap(([dx, dy], i) => {
        const centre = diamondArcs[i];
        if (!centre) return [[dx, dy] as [number, number]];
        const [ex, ey] = diamond[i + 1];
        const from = Math.atan2(dy - centre[1], dx - centre[0]);
        let sweep = Math.atan2(ey - centre[1], ex - centre[0]) - from;
        if (sweep > Math.PI) sweep -= 2 * Math.PI;
        if (sweep < -Math.PI) sweep += 2 * Math.PI;
        const arc = arcPoints(pt(centre[0], centre[1]), 3, from, from + sweep, 6)
            .slice(1, -1).map((q) => [q.x, q.y] as [number, number]);
        return [[dx, dy] as [number, number], ...arc];
    });
    for (const dir of [-1, 1] as const) {
        const edgeX = dir < 0 ? colX : colR;
        // dx is negative (outward for the left flap); mirror for the right.
        const polygon = diamondLocal.map(([dx, dy]) =>
            pt(edgeX + (dir < 0 ? dx * sx : -dx * sx), yLid + dy * lidH / 84.853));
        panels.push({
            id: `lid-flap-${dir < 0 ? 'left' : 'right'}`, name: 'Lid side flap',
            polygon,
            hinge: hinge(pt(edgeX, yLid), pt(edgeX, yWall1)),
            parentId: 'lid', foldAngle: 90, foldStage: [0.75, 0.95],
            creases: [
                { a: pt(edgeX + (dir < 0 ? -13.789 : 13.789) * sx, yLid + 70.357 * lidH / 84.853),
                  b: pt(edgeX + (dir < 0 ? -27.931 : 27.931) * sx, yLid + 56.215 * lidH / 84.853) },
                { a: pt(edgeX + (dir < 0 ? -27.931 : 27.931) * sx, yLid + 28.638 * lidH / 84.853),
                  b: pt(edgeX + (dir < 0 ? -13.789 : 13.789) * sx, yLid + 14.496 * lidH / 84.853) },
            ],
            // DXF stub cuts at the four crease ends (local diamond coords).
            slits: [
                [[-13.906, 13.907], [-13.789, 14.496], [-13.435, 14.849]],
                [[-13.906, 70.947], [-13.789, 70.357], [-13.435, 70.004]],
                [[-28.52, 28.52], [-27.931, 28.638], [-27.577, 28.992]],
                [[-28.52, 56.333], [-27.931, 56.215], [-27.577, 55.862]],
            ].flatMap((stub) => [0, 1].map((i) => ({
                a: pt(edgeX + (dir < 0 ? stub[i][0] : -stub[i][0]) * sx, yLid + stub[i][1] * lidH / 84.853),
                b: pt(edgeX + (dir < 0 ? stub[i + 1][0] : -stub[i + 1][0]) * sx, yLid + stub[i + 1][1] * lidH / 84.853),
            }))),
            ...box,
        });
    }
    if (tip > 0) {
        const inset = 3.483 * sx;
        panels.push({
            id: 'tip-flap', name: 'Tip flap',
            polygon: [pt(colX, yLid), pt(colR, yLid), pt(colR - inset, yTip), pt(colX + inset, yTip)],
            hinge: hinge(pt(colX, yLid), pt(colR, yLid)),
            parentId: 'lid', foldAngle: 90, foldStage: [0.85, 1], ...box,
        });
    }

    // Separate sleeve strip (DXF x 0..90, y 34.603..296.103): panels
    // 62/62.5/62/62 then a glue trapezoid 13 with 3.483 insets.
    // Sleeve panel heights from DXF folds per flute 2026-12-24:
    // N 268, F 270.8, E 275, B2.5 289, B3 296 total incl. 13 glue.
    // The four panels wrap the D x W cross-section in turn (top to
    // bottom D/W/D/W, so the largest panel is the second one, as in
    // every Pacdora DXF: paper 62/62.5/62/62, N-flute 63.5/64.5/63.5/63.5,
    // B-flute 69.5/72.5/69.5/71.5); paper and corrugated are separate regimes
    // (interpolating between the t=0.5 paper sheet and N-flute put white
    // custom at its 0.8 top 2.7 mm too tall). The stock decides the regime;
    // without one, past the 0.8 paper-custom top counts as corrugated.
    const corrugated = params.measuredEditorStock
        ? params.measuredEditorStock.startsWith('corrugated-') : t > 0.8;
    const sleeveBase = corrugated
        ? [D + 0.5 + 3 * t, W + 0.5 + 4 * t, D + 0.5 + 3 * t, W - 0.5 + 4 * t]
        : [D + 1.5 + t, W + 2 + t, D + 1.5 + t, W + 1.5 + t];
    const sleeveHeights = sleeveBase;
    const sleeveH = sleeveGlue + sleeveHeights.reduce((a, b) => a + b, 0);
    // Sleeve top on the DXFs: 34.603 white, 32.103 N, 31.103 F,
    // 29.603 E, 22.103 B (factory size; scales with the sheet).
    const sleeveCentre = measured157080(t,
        [[0.5, 34.603], [1, 32.103], [1.2, 31.103], [1.5, 29.603], [2.5, 24.603], [3, 22.103]])
        + (13 + sleeveHeights.reduce((a, b) => a + b, 0)) / 2;
    const sleeveY = Math.max(0, sleeveCentre - sleeveH / 2);
    const sleeve = { side: 'outside' as const, part: 'sleeve' as const };
    let sy = sleeveY;
    for (let i = 0; i < 4; i++) {
        panels.push({
            id: `sleeve-${i + 1}`, name: `Sleeve panel ${i + 1}`,
            polygon: rect(0, sy, sleeveBand, sleeveHeights[i]),
            ...(i > 0 ? {
                hinge: hinge(pt(0, sy), pt(sleeveBand, sy)),
                parentId: `sleeve-${i}`, foldAngle: 90, foldStage: [0.2 + i * 0.15, 0.45 + i * 0.15] as [number, number],
            } : { foldAngle: 0 }),
            ...sleeve,
        });
        sy += sleeveHeights[i];
    }
    if (sleeveGlue > 0) {
        const inset = 3.483 * sleeveBand / 90;
        panels.push({
            id: 'sleeve-glue', name: 'Sleeve glue flap',
            polygon: [pt(0, sy), pt(sleeveBand, sy), pt(sleeveBand - inset, sy + sleeveGlue), pt(inset, sy + sleeveGlue)],
            hinge: hinge(pt(0, sy), pt(sleeveBand, sy)),
            parentId: 'sleeve-4', foldAngle: 90, foldStage: [0.7, 0.9], ...sleeve,
        });
    }

    const result = buildDielineResult(panels, {
        bleed,
        parts: ['tray', 'sleeve'],
        combinedSheet: true,
        // Piece names above each piece's top-left, as on the other
        // multi-sheet templates; Box spans the whole blank incl. wings.
        sheetLabels: [
            { text: 'Box', x: colX - reach, y: -8, width: L + 2 * reach },
            { text: 'Sleeve', x: 0, y: sleeveY - 8, width: sleeveBand },
        ],
        sizes: {
            // Page at t = 0.5: inner 148.9 x 58.9 x 58.9, outer 150.9 cube-ish.
            inner: { length: L - 2.2 * t, width: W - 2.2 * t, depth: D - 2.2 * t },
            knife: { length: L, width: W, depth: D },
            outer: { length: L + 1.8 * t, width: W + 1.8 * t, depth: D + 1.8 * t },
            foldOffset: t,
        },
    });
    // DXF bleeds are one outline per piece, wrapping the sleeve glue flap
    // too (sleeve bleed y 31.603..299.103 at defaults); the two outlines
    // touch across the 6 mm paper gap and overlap on N-flute (gap 6,
    // bleed 5), so they are kept separate instead of merged into one blob
    // that cut across the glue flap.
    const partBleed = (part: string) => bleed > 0
        ? polygonsToPath(offset(union(result.panels.filter((p) => p.part === part).map((p) => p.polygon)), bleed))
        : '';
    const partPaths = Object.fromEntries(['tray', 'sleeve'].map((part) => {
        const local = buildDielineResult(panels.filter((p) => p.part === part), { bleed, bleedIncludesGlue: true });
        return [part, {
            cutPath: local.cutPath,
            creasePaths: local.creasePaths,
            bleedPath: bleed > 0 ? local.bleedPath : '',
        }];
    }));
    return {
        ...result,
        bleedPath: [partBleed('sleeve'), partBleed('tray')].filter(Boolean).join(' '),
        partPaths,
        dxfBleed: bleed > 0,
    };
}
