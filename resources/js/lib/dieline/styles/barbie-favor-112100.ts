import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { arcPoints, pt, rect } from '../geometry';
import { buildDielineResult } from '../result';
import { favor112100Board, favor112100Hole, favor112100Sizes } from './favor112100Rules';
import { clamp, dims, hinge } from './parts';

/**
 * Pacdora 112100 "Barbie favor box" — tall window carton with twin
 * semicircular carry handles and slotted top flaps, 150 x 93 x 350 mm,
 * white 350g board t=0.5 (task evidence 2026-12-24).
 *
 * Reference DXF (signed-in download, saved as fixture
 * resources/js/fixtures/dielines/barbie-favor-112100-150x93x350-white-0.5mm-reference.dxf):
 * layers cuts/folds/bleeds, one net, DXF x 30..531.5, y 63..631.5 (y up).
 * Cut bounds 501.5 x 568.5 mm; bleed bounds 491.5 x 574.5 mm (3 mm bleed,
 * glue unprinted, so bleed stops 3 mm past the back panel, not the glue).
 * Sheet here: x = DXF x - 30, walls y 0 (top crease, DXF 481.5) .. 350
 * (bottom crease, DXF 131.5), top closure negative, bottom below 350.
 *
 * Details (task evidence): G 16, K1 22, RW 56, W2 46, slot 3, bleed 3.
 * Net read point-by-point from the DXF: walls 92.5/150/93/150 (first wall
 * trimmed 0.5), height 350, glue 16 with 15-degree end tapers, vertical
 * creases stop 0.2 short of the bottom crease. Front window 120 x 310,
 * r8 corners, 15 in from the panel sides, 20 from top and bottom.
 * Front/back top: handle flap inset 0.5, base 46.2 deep (W2 + 0.2), then a
 * semicircular handle ring, outer r56 (RW) centred 1 past the base edge,
 * inner r45, r1 fillets where the ring meets the base top edge, leg creases
 * 10 wide at the base edge. Side top: tall flap 150 deep (= L), diagonal
 * sides to a 30.076-wide flat top with r9 corners, centre slot 3 wide with
 * r1.5 ends running 20..129.5 deep; its crease sits 0.5 above the wall top.
 * Bottom: 68.5 deep (= W2 + K1 + 0.5); front flap inset 0.5 with a
 * 57-wide, 22-deep (K1) notch in its free edge, r6 corners; back flap a
 * trapezoid stepping in at 46.5 deep to a 56.5-wide neck and 44.5 flat;
 * side flaps diagonal auto-lock style with r6 arc and step at 46.5 deep.
 * Bottom creases inset 0.4 from the vertical creases (first panel's left
 * end runs to the sheet edge). Bleed 3 mm.
 *
 * Corrugated DXFs (signed-in, 2026-12-24, same 150x93x350 Manufacture):
 * N-flute t=1 and F-flute t=1.2 are entity-identical — cut bounds
 * 501 x 568.5, bleed 5 (bleeds x 25..520, y 60..638.5; glue unprinted).
 * Against paper: first wall trimmed 1 (walls 92/150/93/150, glue to 501),
 * relief 1, handle base 46.0 deep (ring centre 47, top 103), slot 5 wide
 * r2.5 with the same extreme ends (18.5..131 above the top crease), tall
 * flap flat top 29.55 wide, back bottom neck/flat 56/44. Bottom depth
 * 68.5, step 46.5, crease insets 0.4, vertical creases stopping 0.2 short
 * and the window are unchanged. So corrugated geometry is category-fixed,
 * not caliper-driven between t=1 and t=1.2; edited thickness regenerates
 * sizes/3D only. Greyed verified live: corrugated enabled ONLY N, F and
 * Custom; E/B/C/BE/A and all multiwall greyed (boxStock.ts). Live
 * Pacdora white-custom (2026-12-26): overall 501.5 x 568.5 at both
 * t=0.2 and t=0.5, so the first-wall trim is the paper category step
 * 0.5 (as on 110090/112060), not the caliper. Paper detail geometry
 * at other calipers remains UNVERIFIED.
 *
 * Parametric DXFs (sess-1338815756 -20/-24/-27, t=0.5, proportional 0.6x/1x/1.5x) and, from 30 December 2026,
 * Pacdora's own answers at 97 sizes and boards: the rules are in favor112100Rules.ts, the check in knife-112100.test.ts.
 */
export const BARBIE_FAVOR_112100_REFERENCE = {
    id: 112100,
    slug: 'barbie-favor-box',
    size: [150, 93, 350] as const,
    /** Cut outline bounds at defaults, mm (DXF). */
    cutBounds: { width: 501.5, height: 568.5 },
    /** Bleed outline bounds at defaults, mm (DXF; glue unprinted). */
    bleedBounds: { width: 491.5, height: 574.5 },
    dxfVerified: true,
    /** Proportional DXFs sess-1338815756 -20/-24/-27 at t=0.5. */
    parametric: [
        { size: [90, 55.8, 210], cut: { width: 307.1, height: 342.9 }, bleed: { width: 297.1, height: 348.9 }, glue: 16, notchDepth: 15, handleRadius: 34, lidFlap: 27.4 },
        { size: [150, 93, 350], cut: { width: 501.5, height: 568.5 }, bleed: { width: 491.5, height: 574.5 }, glue: 16, notchDepth: 22, handleRadius: 56, lidFlap: 46 },
        { size: [225, 139.5, 525], cut: { width: 763.5, height: 847.75 }, bleed: { width: 734.5, height: 853.75 }, glue: 35, notchDepth: 28, handleRadius: 84, lidFlap: 69.25 },
    ],
} as const;

/** Straight pieces of a round: never more than 0.012 mm off it, with a corner at each middle. */
const pieces = (r: number, turn: number) => 2 * Math.max(1, Math.ceil(Math.abs(turn) / (4 * Math.acos(Math.max(0, 1 - 0.012 / Math.max(r, 0.012))))));
const DEG = Math.PI / 180;
/** Round points on the sheet (y down); degrees run from the right, then down. */
const arc = (x: number, y: number, r: number, from: number, to: number): Pt[] => arcPoints(pt(x, y), r, from * DEG, to * DEG, pieces(r, (to - from) * DEG));

/** Rounded rectangle polygon (window), clockwise from the top edge. */
function roundedRect(x: number, y: number, w: number, h: number, r: number): Pt[] {
    if (r <= 0) return rect(x, y, w, h);
    return [
        ...arc(x + r, y + r, r, -90, -180).reverse(), ...arc(x + w - r, y + r, r, -90, 0),
        ...arc(x + w - r, y + h - r, r, 0, 90), ...arc(x + r, y + h - r, r, 90, 180),
    ].filter((p, i, all) => { const q = all[(i + all.length - 1) % all.length]; return Math.hypot(p.x - q.x, p.y - q.y) > 1e-9; });
}

/** The line touching two rounds, the one left of it and the one right: the angle it leans from the upright, radians. */
const lean = (left: Pt, r: number, right: Pt, q: number) => {
    const v = pt(right.x - left.x, right.y - left.y);
    return Math.acos(Math.max(-1, Math.min(1, (r + q) / Math.hypot(v.x, v.y)))) - Math.atan2(v.y, v.x);
};

/** The flaps as they fold, and under `web` the bits of the walls the knife takes with them (before and after a flap's own points). */
function favorNet(params: BoxParams): { panels: Panel[]; web: Record<string, [Pt[], Pt[]]> } {
    const { L, W, D, t: caliper } = dims(params);
    const f = resolveFlaps(params);
    const { t, trim, half, c, above, dx } = favor112100Board(caliper);
    const s = favor112100Sizes(L, W, D, caliper, f.notchDepth);
    const widths = [Math.max(10, W - trim), L, W, L];
    const xs = [0];
    for (const w of widths) xs.push(xs[xs.length - 1] + w);
    const ids = ['side-1', 'front', 'side-2', 'back'];
    const names = ['Side 1', 'Front', 'Side 2', 'Back'];
    const panels: Panel[] = [], web: Record<string, [Pt[], Pt[]]> = {};
    const angle = Math.atan2(above, dx) / DEG;
    // Where the bottom creases meet an upright one the knife cuts a round over the corner: its two halves.
    const wallEnd = D - (c - above);
    const cornerRight = (x: number) => arc(x, D + above, c, -90, -180 + angle), cornerLeft = (x: number) => arc(x, D + above, c, -90, -angle).reverse();

    // Walls. Front (window) is the root; the tube wraps
    // side-1 -> front -> side-2 -> back -> glue.
    const parents: (string | undefined)[] = ['front', undefined, 'front', 'side-2'];
    const hingeX = [xs[1], 0, xs[2], xs[3]];
    const winW = L - 2 * s.window.x, winH = D - 2 * s.window.y;
    for (let i = 0; i < 4; i++) {
        const [a, b] = [xs[i], xs[i + 1]];
        panels.push({
            id: ids[i],
            name: names[i],
            polygon: [pt(a, 0), pt(b, 0), ...cornerRight(b), ...(i ? cornerLeft(a) : [pt(0, D)])],
            ...(parents[i] ? { parentId: parents[i], hinge: hinge(pt(hingeX[i], 0), pt(hingeX[i], wallEnd)) } : {}),
            foldAngle: parents[i] ? 90 : 0,
            foldStage: [0, 0.3],
            side: 'outside',
            ...(ids[i] === 'front'
                ? { holes: [roundedRect(a + s.window.x, s.window.y, winW, winH, Math.min(20, Math.floor(Math.min(winW, winH) / 15 + 1e-6)))] }
                : {}),
        });
    }
    // Glue: 15-degree tapers at both ends.
    const taper = Math.min(D * 0.2, f.glue * Math.tan((f.glueAngle ?? 15) * DEG));
    panels.push({
        id: 'glue',
        name: 'Glue Flap',
        polygon: [pt(xs[4], 0), pt(xs[4] + f.glue, taper), pt(xs[4] + f.glue, wallEnd - taper), pt(xs[4], wallEnd)],
        hinge: hinge(pt(xs[4], 0), pt(xs[4], wallEnd)),
        parentId: 'back',
        foldAngle: 90,
        foldStage: [0.05, 0.35],
        side: 'inside',
    });

    // Top closure: tall slotted flaps on the sides, creased a board above the walls, and handle flaps front and back.
    const baseY = half - W / 2;
    const ring = Math.min(f.handleRadius, L / 2 - 2), hole = favor112100Hole(ring);
    for (let i = 0; i < 4; i++) {
        const [a, b] = [xs[i], xs[i + 1]];
        if (i % 2 === 0) {
            // The flap runs from the sheet's edge, or a board in from the wall's (square to its side), to a board in from its right edge.
            const h = L - t, narrower = (W - trim - f.lidFlap) / 2, slant = Math.atan2(narrower, h);
            const rootL = i ? a + t / Math.cos(slant) : 0, rootR = b - t / Math.cos(slant), mid = (rootL + rootR) / 2;
            const aim = (rootR - rootL) / 2 - narrower, r = s.topRound;
            const reach = Math.max(0, aim - r * Math.tan(Math.PI / 4 - slant / 2));
            // Each side touches the round of the top corner and the one round the wall's upright crease.
            const side = (sign: 1 | -1, root: Pt, q: number) => {
                const top = pt(mid + sign * reach, r - L), l = lean(pt(sign * top.x, top.y), r, pt(sign * root.x, root.y), q);
                const [cos, sin] = [Math.cos(l), Math.sin(l)];
                const tip = arc(sign * top.x, top.y, r, -90, -l / DEG).map((p) => pt(sign * p.x, p.y));
                return { tip, foot: pt(root.x - (sign * q) / cos, -t), round: q ? arc(sign * root.x, root.y, q, 180 - l / DEG, 90).map((p) => pt(sign * p.x, p.y)) : [pt(root.x, 0)] };
            };
            const left = side(-1, pt(a, -t), i ? t : 0), right = side(1, pt(b, -t), t);
            const slotHalf = f.slotWidth / 2, x = a + widths[i] / 2;
            const slotTop = Math.round(L / 2 - ring + 1e-6) + slotHalf - L, slotBottom = Math.max(slotTop, slotTop + 2 * ring + 0.5 - f.slotWidth);
            const id = `top-${ids[i]}`;
            web[id] = [[...left.round].reverse(), right.round];
            panels.push({
                id,
                name: `Slotted Top Flap ${i / 2 + 1}`,
                polygon: [left.foot, ...[...left.tip].reverse(), ...right.tip, right.foot],
                holes: [[...arc(x, slotTop, slotHalf, -180, 0), ...arc(x, slotBottom, slotHalf, 0, 180)]],
                hinge: hinge(left.foot, right.foot),
                parentId: ids[i],
                foldAngle: 90,
                foldStage: [0.88, 1],
                side: 'outside',
            });
        } else {
            const x = a + L / 2, id = `handle-base-${ids[i]}`;
            web[id] = [arc(a, -t, t, 90, 0).slice(0, -1), arc(b, -t, t, 180, 90).slice(1)];
            panels.push({
                id,
                name: `Handle Flap ${i === 1 ? 1 : 2}`,
                polygon: [
                    pt(a + t, -t), pt(a + t, baseY),
                    pt(b - t, baseY), pt(b - t, -t),
                ],
                hinge: hinge(pt(a, 0), pt(b, 0)),
                parentId: ids[i],
                foldAngle: 90,
                foldStage: [0.6, 0.74],
                side: 'outside',
            });
            panels.push({
                id: `handle-${ids[i]}`,
                name: `Carry Handle ${i === 1 ? 1 : 2}`,
                polygon: [
                    ...arc(x, baseY - 1, ring, -180, 0),
                    // A 1 mm round is cut out where each leg's side meets the flap below.
                    ...arc(x + ring, baseY, 1, -90, -180), ...arc(x, baseY, hole, 0, -180), ...arc(x - ring, baseY, 1, 0, -90),
                ],
                // Leg creases only: the chord between the legs is cut.
                hinge: hinge(pt(x - ring + 1, baseY), pt(x + ring - 1, baseY)),
                hingeGaps: [{ a: pt(x - hole, baseY), b: pt(x + hole, baseY) }],
                parentId: `handle-base-${ids[i]}`,
                // Base shut flat, handle ring folds back up upright; the two
                // handles meet back to back through the slotted top flaps.
                foldAngle: -90,
                foldStage: [0.74, 0.88],
                side: 'outside',
                stackLayer: 0,
            });
        }
    }

    // Bottom snap closure: the back's tabs go through the front's notches, a tab on each side flap under them.
    const r = s.bottomRound, yStep = D + W / 2, yBot = yStep + f.notchDepth, ySide = D + s.step, ySideBot = ySide + s.tab;
    const s15 = Math.sin(15 * DEG), c15 = Math.cos(15 * DEG);
    // The side tab's round: its line leans 15 degrees, from the step down.
    const tabX = s.tab * Math.tan(15 * DEG) - r * ((1 + s15) / c15);
    for (let i = 0; i < 4; i++) {
        const [a, b] = [xs[i], xs[i + 1]];
        const from = i ? a + dx : 0, to = b - dx;
        let polygon: Pt[];
        if (i === 1) {
            polygon = [
                ...arc(a, D + above, c, -angle, 0), pt(a + c, yBot),
                ...s.notches.flatMap(([p, q]) => [...arc(a + p - r, yBot - r, r, 90, 0), pt(a + p, yStep), pt(a + q, yStep), ...arc(a + q + r, yBot - r, r, 180, 90)]),
                pt(b - c, yBot), ...arc(b, D + above, c, -180, -180 + angle),
            ];
        } else if (i === 3) {
            polygon = [
                pt(from, D),
                ...s.notches.flatMap(([p, q]) => {
                    const [l, m] = [a + p + t / 2, a + q - t / 2];
                    return [pt(l, yStep), ...arc(l + r, yBot - r, r, 180, 90), ...arc(m - r, yBot - r, r, 90, 0), pt(m, yStep)];
                }),
                pt(to, D),
            ];
        } else if (i === 0) {
            const x = b - W / 2;
            polygon = [pt(0, D), pt(0, ySideBot), ...arc(x + tabX, ySideBot - r, r, 90, -15), pt(x, ySide), pt(to, D)];
        } else {
            const x = to - W / 2;
            polygon = [pt(from, D), pt(x, ySide), ...arc(x - tabX, ySideBot - r, r, 195, 90), pt(to, ySideBot), pt(to, D)];
        }
        panels.push({
            id: `bottom-${ids[i]}`,
            name: `Bottom Flap ${i + 1}`,
            polygon,
            hinge: hinge(pt(from, D), pt(to, D)),
            parentId: ids[i],
            foldAngle: 90,
            // Auto-lock bottom flaps interleave as they swing in together.
            foldStage: [0.3, 0.55],
            side: 'outside',
        });
    }
    return { panels, web };
}

export const barbieFavor112100Panels = (params: BoxParams): Panel[] => favorNet(params).panels;

export function generateBarbieFavor112100(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const { panels, web } = favorNet(params);
    // The knife takes the web between a top flap and its wall; it belongs to the
    // score allowance, not to the moving flap in the folded model.
    const knife = panels.map((panel) => {
        const ends = web[panel.id];
        if (!ends) return panel;
        const [first, last] = [ends[0][0], ends[1][ends[1].length - 1]];
        return { ...panel, polygon: [...ends[0], ...panel.polygon, ...ends[1]], bends: [hinge(first, last)] };
    });
    const result = buildDielineResult(knife, {
        // Blue cut chord across each handle ring base (DXF cuts
        // 152.5..242.5 / 395.5..485.5 at defaults), red leg creases
        // split either side of it (user report 2026-12-29, random size).
        cutAlongHinges: panels
            .filter((p) => p.id.startsWith('handle-') && !p.id.startsWith('handle-base-'))
            .flatMap((p) => p.hingeGaps ?? []),
        bleed: clamp(f.bleed, 0, 15),
        // The tall flap's diagonal meets the sheet's left edge at a shallow
        // angle; offsetting that corner spikes 0.5 mm past the DXF bleed
        // line. Start the bleed diagonal a little way up its own line (the
        // offset line is unchanged) so the bleed edge stays at x = -bleed.
        bleedPolygon: (panel) => {
            if (panel.id !== 'top-side-1') return panel.polygon;
            const [root, tangent, ...rest] = panel.polygon;
            const len = Math.hypot(tangent.x - root.x, tangent.y - root.y) || 1;
            const k = Math.min(12, len / 2) / len;
            return [pt(root.x + (tangent.x - root.x) * k, root.y + (tangent.y - root.y) * k), tangent, ...rest];
        },
        tidyBleed: true,
        sizes: {
            inner: { length: L - 2 * t, width: W - 2 * t, depth: D - 2 * t },
            knife: { length: L, width: W, depth: D },
            outer: { length: L + t, width: W + t, depth: D + t },
            foldOffset: t,
        },
    });
    // Keep the original fold meshes and their offsets.
    const moving = result.panels.map((panel, i) => {
        const ends = web[panel.id];
        return ends ? { ...panel, polygon: panel.polygon.slice(ends[0].length, panel.polygon.length - ends[1].length), bends: panels[i].bends } : panel;
    });
    return { ...result, panels: moving, dxfBleed: result.bleedPath.length > 0 };
}
