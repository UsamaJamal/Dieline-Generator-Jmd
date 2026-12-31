import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { arcPoints, cleanPolygon, polygonsToPath, pt, round } from '../geometry';
import { resolveFlaps } from '../flaps';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
import { insertDrawingParams, measuredInsert } from './insertEditorPresets';
import { support310140Row } from './support310140Profile';
import { dims, hinge } from './parts';

/**
 * Inserts / dividers with a support, laid out like Pacdora's dieline 310140 (read off its 7.8976 × 3.9606 ×
 * 1.9803 in = 200.6 × 100.6 × 50.3 mm, 0.5 mm board file). Top to bottom of the sheet:
 *
 *              [ leg, support tab      ]
 *              [ shelf, W - 2t         ]
 *              [ riser, support tab    ]
 *              [ back wall, H          ]
 *   [ side ]   [ top, L × W, a pocket  ]   [ side ]
 *              [ front wall, H         ]
 *
 * The top is the platform the product sits on: its four walls go down round it to the table, and the back
 * wall's strip comes back up inside, runs under the top as a shelf at the support tab's height and stands
 * on the table at the front. The pocket in the top is a hole whose four sides fold down and rest on the
 * shelf; a thumb notch on each long side.
 *
 * Length × width × height are the top's, crease to crease. Every size on the file is one of Pacdora's
 * Details numbers (see flapSpecs.ts) or follows from L, W, H and the board.
 */

/** The order of the 3D, as Pacdora's slider shows it. */
export const INSERT_SUPPORT_MOTION = {
    front: [0, 0.12],
    sides: [0, 0.2],
    back: [0.12, 0.3],
    riser: [0.42, 0.58],
    shelf: [0.3, 0.4],
    leg: [0.33, 0.42],
    pocketLong: [0.62, 0.82],
    pocketShort: [0.7, 0.95],
} as const;

/** How much less the short walls lean than the long ones, as on the file (9.77° against 10°). */
const SHORT_LEAN = 0.97618;

const stage = (s: readonly [number, number]) => [s[0], s[1]] as [number, number];
const DEG = Math.PI / 180;

/**
 * A wall from its crease `a` → `b` (the sheet's inside on the left of it), `depth` out, its ends
 * leaning in by `inset` and its two outer corners rounded off: `radius` along the outer edge and as
 * far back along the side as a round corner of that radius would go at the wall's angle.
 */
function wall(a: Pt, b: Pt, depth: number, inset: number, radius: number, angle: number): Pt[] {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const u = pt((b.x - a.x) / len, (b.y - a.y) / len);
    const n = pt(u.y, -u.x);
    const at = (along: number, out: number) => pt(a.x + u.x * along + n.x * out, a.y + u.y * along + n.y * out);
    if (radius <= 0) return [a, at(inset, depth), at(len - inset, depth), b];
    const back = radius * Math.tan(((90 - angle) / 2) * DEG) * Math.cos(angle * DEG);
    const lean = inset / depth;
    const corner = (from: Pt, c: Pt, to: Pt) =>
        Array.from({ length: 9 }, (_, i) => {
            const s = i / 8;
            return pt((1 - s) ** 2 * from.x + 2 * s * (1 - s) * c.x + s * s * to.x, (1 - s) ** 2 * from.y + 2 * s * (1 - s) * c.y + s * s * to.y);
        });
    const d0 = depth - back;
    return [
        a,
        ...corner(at(lean * d0, d0), at(inset, depth), at(inset + radius, depth)),
        ...corner(at(len - inset - radius, depth), at(len - inset, depth), at(len - lean * d0, d0)),
        b,
    ];
}

export function insertSupportPanels(input: BoxParams): Panel[] {
    const params = insertDrawingParams(input);
    const measured = measuredInsert(params) ?? support310140Row(params);
    const { L, W, D: H, t } = dims(params);
    const f = resolveFlaps(params);
    const M = INSERT_SUPPORT_MOTION;
    const R = f.relief;
    const tab = f.tab;
    // The two support scores locate the live shelf on a measured row.
    // Parametrically the corrugated return takes a strip off the shelf
    // and adds it to the riser, leaving the overall height at
    // 2*tab + 2*W + 2*H - 2t (351.8 - 2t at the default size): no strip
    // on paper or N-flute (t <= 1), 2t on F-flute (t = 1.2), capped at
    // 3 mm from E-flute/custom 1.5 mm through BE/C at 4 mm, as on every
    // measured stock row. (The archived DXF named for E-flute is really
    // the B-flute drawing; it stays covered by the measured B row, and
    // a stockless 1.5 mm drawing now follows the live E/custom rule.)
    const returnStrip = measured || t <= 1.005 ? 0 : Math.min(3, 2 * t);
    const shelfDepth = measured ? measured.scores[5][1] - measured.scores[4][1] : W - 2 * t - returnStrip;
    const riserDepth = measured ? measured.scores[6][1] - measured.scores[5][1] : tab + returnStrip;
    const [x0, x1] = [H, H + L];
    const y0 = tab + riserDepth + shelfDepth + H;
    const y1 = y0 + W;
    const longInset = H * Math.tan(f.linerAngle * DEG);
    const shortInset = H * Math.tan(f.tabAngle * DEG) * SHORT_LEAN;

    // The top, its corners eased round where the walls' creases stop short of them.
    const ease = (c: Pt, from: number, to: number) => arcPoints(c, R, from * DEG, to * DEG, measured && R > 1 ? 24 : 6);
    const top: Pt[] = R > 0
        ? [...ease(pt(x0, y0), 90, 0), ...ease(pt(x1, y0), 180, 90), ...ease(pt(x1, y1), 270, 180), ...ease(pt(x0, y1), 360, 270)]
        : [pt(x0, y0), pt(x1, y0), pt(x1, y1), pt(x0, y1)];

    // The pocket: a hole in the middle of the top, a thumb notch on each long side.
    const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
    const [hl, hw] = [f.holeSize / 2, f.slotWidth / 2];
    const [px0, px1, py0, py1] = [cx - hl, cx + hl, cy - hw, cy + hw];
    const [dx, dy] = [f.pocketDepth, f.pocketDepthRight];
    const r = f.thumbRadius;
    // The old twelve chords deviate by 0.064 mm on a 7.5 mm thumb radius.
    const notch = (y: number, from: number, to: number) => arcPoints(pt(cx, y), r, from * DEG, to * DEG, measured ? 64 : 12);
    const hole: Pt[] = [pt(px0, py0), ...notch(py0, 180, 360), pt(px1, py0), pt(px1, py1), ...notch(py1, 0, 180), pt(px0, py1)];

    // The shelf's free end sweeps a larger radius than its final
    // width. Leave the front open until the thin-board return seats.
    const delayFront = (measured || t < .5) && Math.hypot(shelfDepth, riserDepth) > W;
    const panels: Panel[] = [
        { id: 'top', name: 'Top', polygon: top, holes: [hole], foldAngle: 0, side: 'outside' },
        { id: 'front', name: 'Front', polygon: wall(pt(x1 - R, y1), pt(x0 + R, y1), H, longInset, f.wallRadius, f.linerAngle), hinge: hinge(pt(x0 + R, y1), pt(x1 - R, y1)), parentId: 'top', foldAngle: -90, foldStage: delayFront ? [.58, .7] : stage(M.front), side: 'outside' },
        { id: 'side-left', name: 'Side', polygon: wall(pt(x0, y1 - R), pt(x0, y0 + R), H, shortInset, f.cornerRadius, f.tabAngle), hinge: hinge(pt(x0, y0 + R), pt(x0, y1 - R)), parentId: 'top', foldAngle: -90, foldStage: stage(M.sides), side: 'outside' },
        { id: 'side-right', name: 'Side', polygon: wall(pt(x1, y0 + R), pt(x1, y1 - R), H, shortInset, f.cornerRadius, f.tabAngle), hinge: hinge(pt(x1, y0 + R), pt(x1, y1 - R)), parentId: 'top', foldAngle: -90, foldStage: stage(M.sides), side: 'outside' },
    ];

    // The factory's three free wall outlines have different quadratic
    // tangents from a radius applied to the parametric trapezoids.
    if (measured) {
        for (const [i, panel] of panels.slice(1).entries()) {
            const [face] = svgPathToPolylines(measured.faces[i + 3], { precise: true, arcSegments: 192 });
            panel.polygon = cleanPolygon(face.pts);
        }
    }

    // The back wall and its support, all as wide as the wall's foot.
    const [sx0, sx1] = [x0 + R + longInset, x1 - R - longInset];
    const yRiser = y0 - H;
    const yShelf = yRiser - riserDepth;
    const yLeg = yShelf - shelfDepth;
    panels.push(
        { id: 'back', name: 'Back', polygon: [pt(x0 + R, y0), pt(sx0, yRiser), pt(sx1, yRiser), pt(x1 - R, y0)], hinge: hinge(pt(x0 + R, y0), pt(x1 - R, y0)), parentId: 'top', foldAngle: -90, foldStage: stage(M.back), side: 'outside' },
        { id: 'riser', name: 'Support', polygon: [pt(sx0, yRiser), pt(sx0, yShelf), pt(sx1, yShelf), pt(sx1, yRiser)], hinge: hinge(pt(sx0, yRiser), pt(sx1, yRiser)), parentId: 'back', foldAngle: -180, foldStage: stage(M.riser), side: 'outside' },
        { id: 'shelf', name: 'Shelf', polygon: [pt(sx0, yShelf), pt(sx0, yLeg), pt(sx1, yLeg), pt(sx1, yShelf)], hinge: hinge(pt(sx0, yShelf), pt(sx1, yShelf)), parentId: 'riser', foldAngle: 90, foldStage: stage(M.shelf), side: 'outside' },
        { id: 'leg', name: 'Support', polygon: [pt(sx0, yLeg), pt(sx0, 0), pt(sx1, 0), pt(sx1, yLeg)], hinge: hinge(pt(sx0, yLeg), pt(sx1, yLeg)), parentId: 'shelf', foldAngle: 90, foldStage: stage(M.leg), side: 'outside' },
    );

    // A second horizontal score divides the corrugated return. On N the
    // two recorded lines coincide, so leave a single score on the knife.
    const returnScore = measured?.scores[13];
    if (returnScore && Math.abs(returnScore[1] - yRiser) > .001) {
        const [x, y, u, v] = returnScore;
        panels.find(p => p.id === 'riser')!.creases = [hinge(pt(x, y), pt(u, v))];
    } else if (returnStrip > 0) {
        // Off-profile corrugated keeps the same second score, one strip
        // below the riser's top score, across the support's full width.
        panels.find(p => p.id === 'riser')!.creases = [hinge(pt(sx0, yRiser - returnStrip), pt(sx1, yRiser - returnStrip))];
    }

    // The pocket's sides: down into the box, the long ones first.
    const [ix0, ix1, iy0, iy1] = [px0 + dx, px1 - dx, py0 + dy, py1 - dy];
    const inner = notch;
    panels.push(
        { id: 'pocket-back', name: 'Pocket', polygon: [pt(px0, py0), pt(cx - r, py0), ...inner(py0, 180, 0).slice(1, -1), pt(cx + r, py0), pt(px1, py0), pt(ix1, iy0), pt(ix0, iy0)], hinge: hinge(pt(px0, py0), pt(px1, py0)), parentId: 'top', hingeGaps: r > 0 ? [{ a: pt(cx - r, py0), b: pt(cx + r, py0) }] : undefined, foldAngle: -90, foldStage: stage(M.pocketLong), side: 'outside' },
        { id: 'pocket-front', name: 'Pocket', polygon: [pt(px1, py1), pt(cx + r, py1), ...inner(py1, 0, -180).slice(1, -1), pt(cx - r, py1), pt(px0, py1), pt(ix0, iy1), pt(ix1, iy1)], hinge: hinge(pt(px1, py1), pt(px0, py1)), parentId: 'top', hingeGaps: r > 0 ? [{ a: pt(cx + r, py1), b: pt(cx - r, py1) }] : undefined, foldAngle: -90, foldStage: stage(M.pocketLong), side: 'outside' },
        { id: 'pocket-left', name: 'Pocket', polygon: [pt(px0, py1), pt(px0, py0), pt(ix0, iy0), pt(ix0, iy1)], hinge: hinge(pt(px0, py1), pt(px0, py0)), parentId: 'top', foldAngle: -90, foldStage: stage(M.pocketShort), side: 'outside' },
        { id: 'pocket-right', name: 'Pocket', polygon: [pt(px1, py0), pt(px1, py1), pt(ix1, iy1), pt(ix1, iy0)], hinge: hinge(pt(px1, py0), pt(px1, py1)), parentId: 'top', foldAngle: -90, foldStage: stage(M.pocketShort), side: 'outside' },
    );
    return panels;
}

export function generateInsertSupport(input: BoxParams): DielineResult {
    const params = insertDrawingParams(input);
    const measured = measuredInsert(params) ?? support310140Row(params);
    const { L, W, D, t } = dims(params);
    const size = (d: number) => ({ length: round(L + d * t), width: round(W + d * t), depth: round(D + d * t) });
    const bleed = resolveFlaps(params).bleed;
    const sheet = buildDielineResult(insertSupportPanels(params), {
        bleed: measured?.bleedMm === bleed ? 0 : bleed,
        fillsHole: (p) => p.id.startsWith('pocket-'),
        sizes: { inner: size(-2), knife: size(0), outer: size(0), foldOffset: round(t) },
    });
    // Pacdora 310140 shows no safe line at any size/material (2026-12-31).
    if (!measured) return { ...sheet, safePath: '' };
    if (bleed !== measured.bleedMm) return { ...sheet, safePath: '', bleedPath: bleed > 0 ? sheet.bleedPath : '', dxfBleed: bleed > 0 };
    const [margin] = svgPathToPolylines(measured.bleed, { precise: true, arcSegments: 192 });
    const bleedPath = polygonsToPath([margin.pts.map(q => pt(q.x - bleed, q.y - bleed))]);
    return { ...sheet, safePath: '', bleed, bleedPath, dxfBleed: true };
}
