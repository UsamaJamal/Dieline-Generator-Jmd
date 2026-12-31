import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { arcPoints, bounds, pt, rect, round } from '../geometry';
import { buildDielineResult } from '../result';
import { askedBoard } from '../drawnBoard';
import { christmasHeart112060Rules } from './christmasHeart112060Rules';
import { clamp, dims, hinge } from './parts';
import { thinOutline } from './thinOutline';

/**
 * Pacdora 112060 "Christmas fruit gift box" — heart-shaped tuck-end carton,
 * 120 x 120 x 120 mm cube, white board t=0.5 (task evidence 2026-12-24).
 *
 * Reference DXF (signed-in download, saved as fixture
 * resources/js/fixtures/dielines/christmas-heart-112060-120x120x120-white-0.5mm-reference.dxf):
 * layers cuts/folds/bleeds, one net, DXF x 30..525.5, y 63..384 (y up).
 * Cut bounds 495.5 x 321 mm; bleed bounds 485.5 x 327 mm (3 mm bleed, glue
 * unprinted, so bleed starts 3 mm left of panel 1, not of the glue edge).
 * Sheet here: x = DXF x - 30, walls y 0 (top hinge, DXF 279) .. 120 (bottom
 * hinge, DXF 159), top closure negative, bottom closure below 120.
 *
 * Net read point-by-point from the DXF: glue 16 wide, top taper 15 degrees,
 * bottom edge a quadratic spline to (16, 119.8); walls 120/120/120/119.5
 * (last wall trimmed 0.5), height 120, vertical creases stop 0.2 short of
 * the bottom hinge. Panels 1/3 top: lid flap 60 deep, 0.5 relief inset,
 * centre slit 16 wide x 30.5 long with r8 U end, heart tab 45 deep on a
 * 30-wide base: diagonal sides to (cx+-26.736, -82.075), r15 lobes centred
 * (cx+-14, -90), tops -105, centre dip -95.385; heart hinge split by slit.
 * Panels 2/4 top: tuck flap 75 deep, diagonal sides to a 59-wide shoulder
 * at 60 deep (tip crease there, split by the slit), tip lobes 22.5 wide
 * with r1 corners, centre slit 15 wide from the tip to r7.5 U end 37 deep
 * from the wall hinge. Bottom: panels 1/3 flap 96 deep — long diagonal
 * left edge, centre peak 60 deep with r4 notch arcs, right edge inset 3
 * with r4 spline corner and a relief notch at the root, diagonal crease
 * from the peak to (x+112.906, D+7.048); panels 2/4 trapezoid 60 deep,
 * top edge from x+22.238 to x+60. Bottom creases inset 0.4 (last panel's
 * right end runs to the sheet edge). Bleed 3 mm.
 *
 * Corrugated DXFs downloaded 2026-12-24 (sess-1385303146 files -13/-16/-19/
 * -22; -24 is a geometric duplicate of the E-flute file): N t=1, F t=1.2,
 * E t=1.5, B t=3, identified from the relief inset (= t capped at 2) and
 * slit width in each file. Every flute is exactly 495 x 321 mm (last wall
 * trimmed 1, bleed 5, glue unprinted so bleed bounds 489 x 331); the heart,
 * tuck slit (15 wide, r7.5) and wall row do not move. Corrugated picker: N/F/E/B + Custom on, C and thicker greyed. See
 * docs/pacdora-reverse-engineering/christmas-heart-112060.md.
 *
 * Since 30 December 2026 drawn by the rules of christmasHeart112060Rules.ts at every size and board, checked against
 * Pacdora's own answers (knife-112060.test.ts); the numbers above are the default's.
 */
export const CHRISTMAS_HEART_112060_REFERENCE = {
    id: 112060,
    slug: 'christmas-heart-112060',
    size: [120, 120, 120] as const,
    /** Cut outline bounds at defaults, mm (DXF). */
    cutBounds: { width: 495.5, height: 321 },
    /** Bleed outline bounds at defaults, mm (DXF; glue unprinted). */
    bleedBounds: { width: 485.5, height: 327 },
    /** Cut bounds on every enabled corrugated flute N/F/E/B, mm (DXF). */
    corrugatedCutBounds: { width: 495, height: 321 },
    /** Bleed bounds on corrugated (5 mm bleed, glue unprinted), mm. */
    corrugatedBleedBounds: { width: 489, height: 331 },
    dxfVerified: true,
} as const;

const DEG = Math.PI / 180;
const near = (v: number) => Math.round(v + 1e-6);
/** Straight pieces of a round: never more than 0.012 mm off it, with a corner at each middle. */
const pieces = (r: number, turn: number) => 2 * Math.max(1, Math.ceil(Math.abs(turn) / (4 * Math.acos(Math.max(0, 1 - 0.012 / Math.max(r, 0.012))))));
/** Round points on the sheet (y down); angles run from the right, then down, in radians. */
const arc = (x: number, y: number, r: number, from: number, to: number): Pt[] => (r > 1e-6 ? arcPoints(pt(x, y), r, from, to, pieces(r, to - from)) : [pt(x, y)]);

/** Quadratic curve from `a` to `b`, pulled towards `c`, each piece at most 0.012 mm off it. */
function quad(a: Pt, c: Pt, b: Pt): Pt[] {
    const steps = 2 * Math.ceil(Math.sqrt(Math.hypot(a.x - 2 * c.x + b.x, a.y - 2 * c.y + b.y) / 0.048) / 2);
    return Array.from({ length: steps + 1 }, (_, i) => {
        const u = i / steps, v = 1 - u;
        return pt(v * v * a.x + 2 * v * u * c.x + u * u * b.x, v * v * a.y + 2 * v * u * c.y + u * u * b.y);
    });
}

/** How far in the glue flap's curve is pulled: below where the touching lines of the round through both its ends cross. 0 unless the box is too low for it. */
function curvePull(width: number, height: number, r: number): number {
    const span = Math.hypot(width, height), out = Math.sqrt(Math.max(0, r * r - (span * span) / 4)) / span;
    const x = width / 2 + out * height, y = height / 2 + out * width;
    const [foot, top] = [(x - width) / y, (y - height) / x];
    return clamp(((height - width * foot) * top) / (1 - foot * top), 0, width);
}

/** The heart on a lid's edge: two round lobes, each left where a line from the foot's mirror point about the lobe's middle touches it. */
function heartTab(cx: number, baseY: number, height: number, foot: number, r: number, out: number): Pt[] {
    const y = height - r;
    const touch = Math.atan2(y, out - foot) - Math.acos(Math.min(1, r / Math.hypot(foot - out, y)));
    // The right half, from the dip between the lobes down to the foot; each lobe has a corner at its top and at its widest.
    const half = [...arc(out, -y, r, -Math.PI + Math.acos(out / r), -Math.PI / 2), ...arc(out, -y, r, -Math.PI / 2, 0).slice(1), ...arc(out, -y, r, 0, touch).slice(1), pt(foot, 0)];
    return [...half.map((p) => pt(cx - p.x, baseY + p.y)).reverse(), ...half.slice(1).map((p) => pt(cx + p.x, baseY + p.y))];
}

export function christmasHeart112060Panels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const s = christmasHeart112060Rules(L, W, D, t, askedBoard(params)), b = s.board;
    const relief = Math.max(0.05, f.relief);
    const widths = [L, W, L, Math.max(10, W - b.trim)];
    const xs = [f.glue];
    for (const w of widths) xs.push(xs[xs.length - 1] + w);
    const ids = ['back', 'side-1', 'front', 'side-2'];
    const names = ['Back', 'Side 1', 'Front', 'Side 2'];
    const panels: Panel[] = [];
    // The round cut over a wall's bottom corner: where it meets the wall's crease, and its two halves.
    const end = D - (b.relief - b.reliefDrop), meet = Math.atan2(b.reliefDrop, b.gap);
    const right = (x: number) => arc(x, D + b.reliefDrop, b.relief, -Math.PI / 2, meet - Math.PI);
    const left = (x: number) => arc(x, D + b.reliefDrop, b.relief, -meet, -Math.PI / 2);

    // Walls. Front is the root; the tube wraps back -> side-1 -> front -> side-2 -> glue.
    const parents: (string | undefined)[] = ['side-1', 'front', undefined, 'front'];
    const hingeX = [xs[1], xs[2], 0, xs[3]];
    for (let i = 0; i < 4; i++) {
        panels.push({
            id: ids[i],
            name: names[i],
            polygon: [pt(xs[i], 0), pt(xs[i + 1], 0), ...(i < 3 ? right(xs[i + 1]) : [pt(xs[4], D)]), ...left(xs[i])],
            ...(parents[i] ? { parentId: parents[i], hinge: hinge(pt(hingeX[i], 0), pt(hingeX[i], end)) } : {}),
            foldAngle: parents[i] ? 90 : 0,
            foldStage: [0, 0.3],
            side: 'outside',
            ...(params.options?.window && ids[i] === 'front'
                ? { holes: [rect(xs[i] + L * 0.25, D * 0.3, L * 0.5, D * 0.35)] } : {}),
        });
    }
    // Glue: 15-degree top taper, a curve at the bottom as high as a round of a third over the flap's width would be.
    const taper = Math.min(D * 0.25, f.glue * Math.tan((f.glueAngle ?? 15) * DEG));
    const round = Math.max(f.glue, near((4 * f.glue) / 3));
    const curve = Math.max(0, Math.min(Math.sqrt(round * round - (round - f.glue) ** 2), D - (b.relief - b.reliefDrop) - taper - 0.3));
    panels.push({
        id: 'glue',
        name: 'Glue Flap',
        polygon: [pt(0, taper), pt(f.glue, 0), ...quad(pt(f.glue, end), pt(curvePull(f.glue, curve, round), end), pt(0, end - curve))],
        hinge: hinge(pt(f.glue, 0), pt(f.glue, end)),
        parentId: 'back',
        foldAngle: 90,
        foldStage: [0.05, 0.35],
        side: 'inside',
    });

    // Top closure: heart-tab lid flaps on panels 1/3, tuck flaps on 2/4.
    for (let i = 0; i < 4; i++) {
        const x = xs[i];
        const w = widths[i];
        const cx = x + w / 2;
        if (i % 2 === 0) {
            const depth = f.lidFlap;
            const half = f.slotWidth / 2;
            const slitCentreY = -depth + Math.max(0, f.slitLength - half);
            panels.push({
                id: `lid-${ids[i]}`,
                name: `Heart Lid ${i / 2 + 1}`,
                polygon: [
                    // Root relief arcs r=relief, centres on the panel corners.
                    ...arc(x, -relief, relief, Math.PI / 2, 0),
                    pt(x + relief, -depth), pt(cx - half, -depth),
                    ...arc(cx, slitCentreY, half, Math.PI, 0),
                    pt(cx + half, -depth), pt(x + w - relief, -depth),
                    ...arc(x + w, -relief, relief, Math.PI, Math.PI / 2),
                ],
                hinge: hinge(pt(x, 0), pt(x + w, 0)),
                parentId: ids[i],
                foldAngle: 90,
                foldStage: [0.55, 0.8],
                side: 'outside',
            });
            panels.push({
                id: `heart-${ids[i]}`,
                name: `Heart Tab ${i / 2 + 1}`,
                polygon: heartTab(cx, -depth, f.lidTab, s.heartFoot, s.lobe, s.lobeOut),
                hinge: hinge(pt(cx - s.heartFoot, -depth), pt(cx + s.heartFoot, -depth)),
                // Crease is the two segments either side of the slit; across
                // the slit the heart base is a cut (DXF cuts 98-114 at
                // defaults), drawn via cutAlongHinges in the generator.
                hingeGaps: [{ a: pt(cx - half, -depth), b: pt(cx + half, -depth) }],
                parentId: `lid-${ids[i]}`,
                // Heart-tab family closed 3D: lid shut flat, hearts fold UP
                // upright at the centre hinge, interlocked back to back.
                foldAngle: -90,
                foldStage: [0.8, 1],
                side: 'outside',
                stackLayer: 0,
            });
        } else {
            const crease = f.tuck - (s.tuck - s.lid), r = s.tuckRound;
            const slit = s.tuckSlitHalf, wide = s.tuckHalf + relief;
            // One half, from the wall's corner out to the slit, seen from the middle outwards.
            const side = (sign: 1 | -1, rooted: boolean): Pt[] => {
                const shoulder = pt(w / 2 - s.tuckHalf, -crease);
                // The side leaves the wall's corner along a round about it; a flap wider than the wall leaves it along one that turns outwards.
                const inner = W / 2 - s.tuckHalf > -1e-9, away = Math.hypot(shoulder.x, shoulder.y + relief);
                const spread = Math.acos(Math.min(1, relief / away)), aim = Math.atan2(shoulder.y + relief, shoulder.x);
                const touch = pt(relief * Math.cos(aim - spread), relief * Math.sin(aim - spread) - relief);
                const root = !rooted ? [pt(0, 0)] : inner ? arc(0, -relief, relief, Math.PI / 2, aim + spread)
                    : arc(touch.x, touch.y + relief, relief, Math.atan2(-touch.y - relief, -touch.x), -Math.PI / 2);
                const at = (d: number, y: number) => pt(w / 2 - d, y);
                return [
                    ...root, shoulder, at(wide, -crease - relief),
                    ...arc(w / 2 - wide + r, r - f.tuck, r, -Math.PI, -Math.PI / 2),
                    ...arc(w / 2 - slit - r, r - f.tuck, r, -Math.PI / 2, 0),
                ].map((p) => pt(cx - sign * (w / 2 - p.x), p.y));
            };
            panels.push({
                id: `tuck-${ids[i]}`,
                name: `Tuck Flap ${i === 1 ? 1 : 2}`,
                polygon: [
                    ...side(1, true),
                    ...arc(cx, s.tuckSlitPast - crease - slit, slit, Math.PI, 0),
                    ...side(-1, i < 3).reverse(),
                ],
                hinge: hinge(pt(x, 0), pt(x + w, 0)),
                // Tip crease, split by the centre slit (DXF folds).
                creases: [
                    { a: pt(cx - s.tuckHalf, -crease), b: pt(cx - slit, -crease) },
                    { a: pt(cx + slit, -crease), b: pt(cx + s.tuckHalf, -crease) },
                ],
                parentId: ids[i],
                foldAngle: 90,
                foldStage: [0.3, 0.5],
                side: 'outside',
            });
        }
    }

    // Bottom closure: deep hooked flaps on panels 1/3, half as deep as the box is wide on 2/4.
    const half = W / 2, bottom = f.dust, hook = bottom - half;
    for (let i = 0; i < 4; i++) {
        const [x, m] = [xs[i], xs[i + 1]];
        let polygon: Pt[];
        let creases: Panel['creases'];
        if (i % 2 === 0) {
            const mid = x + L / 2, cut = s.corner * Math.SQRT1_2, board = (t * Math.SQRT1_2) / 2;
            const corner = pt(m - b.gap / 2 - cut, D + cut - b.gap / 2), tab = pt(corner.x + board, corner.y + board);
            const edge = m - s.tabGap, reach = D + bottom, r = s.round;
            polygon = [
                ...arc(x, D + b.reliefDrop, b.relief, -meet, 0),
                pt(x + b.relief + Math.tan(5 * DEG) * (bottom - b.reliefDrop), D + bottom),
                pt(mid - (hook - r), D + bottom),
                // The hook's round, between its 45-degree end and the step down from the peak.
                ...arc(mid - r, D + half + r * (2 - Math.SQRT2), r, Math.PI / 4, 0),
                pt(mid, D + half),
                pt(m - b.gap - half + 2 * board + reach - D - half, reach),
                ...quad(pt(edge - r, reach), pt(edge, reach), pt(edge, reach - r)),
                pt(edge, tab.y + edge - tab.x), tab, corner, pt(m - b.gap, D),
            ];
            creases = [{ a: pt(mid, D + half), b: tab }];
        } else {
            polygon = [
                pt(x + b.gap, D), pt(x + b.gap + Math.tan(20 * DEG) * half, D + half),
                pt(x + half, D + half), pt(m - (i < 3 ? b.gap : 0), D),
            ];
        }
        panels.push({
            id: `bottom-${ids[i]}`,
            name: `Bottom Flap ${i + 1}`,
            polygon,
            hinge: hinge(pt(x, D), pt(m, D)),
            hingeGaps: [
                { a: pt(x, D), b: pt(x + b.gap, D) },
                ...(i < 3 ? [{ a: pt(m - b.gap, D), b: pt(m, D) }] : []),
            ],
            ...(creases ? { creases } : {}),
            parentId: ids[i],
            foldAngle: 90,
            foldStage: [0.25, 0.45],
            side: 'outside',
        });
    }
    return panels;
}

export function generateChristmasHeart112060(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const panels = christmasHeart112060Panels(params);
    const result = buildDielineResult(panels, {
        // Blue cut across the slit at each heart base (DXF cuts), while
        // the red crease stays split either side of it.
        cutAlongHinges: panels
            .filter((p) => p.id.startsWith('heart-'))
            .flatMap((p) => {
                const lid = panels.find((q) => q.id === p.parentId)!.polygon;
                const y = p.hinge!.a.y, xs = lid.filter((q) => Math.abs(q.y - y) < 1e-6).map((q) => q.x);
                // The lid's own edge stays cut where the tuck flaps of a narrow box lie over it with their crease.
                return [...(p.hingeGaps ?? []), { a: pt(Math.min(...xs), y), b: p.hinge!.a }, { a: p.hinge!.b, b: pt(Math.max(...xs), y) }];
            }),
        bleed: clamp(f.bleed, 0, 15),
        bleedPolygon: (panel) => thinOutline(panel.polygon),
        tidyBleed: true,
        sizes: {
            inner: { length: L - 1.2 * t, width: W - 1.2 * t, depth: D - 3.2 * t },
            knife: { length: L, width: W, depth: D },
            outer: { length: L + 0.8 * t, width: W + 0.8 * t, depth: D + 0.8 * t },
            foldOffset: t,
        },
    });
    // Pacdora's overall width (its totalX) runs from the glue flap to the end of the last wall at every size read
    // (2026-12-31), also where a long box's last tuck flap reaches past that wall: 1884.5 of the 2024.75 cut at 800 x 120 x 120.
    const x = (list: Panel[]) => bounds(list.map((p) => p.polygon));
    const sheet = x(panels), row = x(panels.filter((p) => p.id === 'glue' || p.id === 'side-2'));
    return {
        ...result,
        dxfBleed: result.bleedPath.length > 0,
        ...(sheet.width - row.width > 0.01 ? { editorLeft: round(row.minX - sheet.minX), editorWidth: round(row.width) } : {}),
    };
}
