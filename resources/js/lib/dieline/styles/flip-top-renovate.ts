import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { polygonToPath, polygonsToPath, pt, rect, round, roundPt, segmentToPath, type Segment } from '../geometry';
import { offsetOutline } from '../outlineOffset';
import { SAFE_MM } from '../result';
import { renovateFlaps, renovateSheet } from './flipTopRenovate157080Rules';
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
 * t from the 150 column (per-flute DXFs: fold x166 white, x170 B-flute),
 * so their folds span x166..315 at defaults — with 10-wide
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
 * The sheet itself is drawn by the rules in flipTopRenovate157080Rules.ts (read 2026-12-30), which come to
 * every one of these areas. They replace the shapes scaled from the DXF above: Pacdora scales nothing.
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

/** Editable flap sizes: Pacdora has no Details for this box, so left alone these are its own. */
export function renovateFlapSpecs(params: BoxParams) {
    const { L, W, D, t } = dims(params);
    const std = renovateFlaps(L, W, D, t);
    return {
        wing: [std.wing, Math.min(5, std.wing), Math.max(10, D * 1.5, std.wing)],
        lid: [std.lid, Math.min(std.lid, Math.max(10, D * 0.5)), W + D + 40],
        tip: [std.tip, 0, 60],
        sleeveBand: [std.sleeveBand, Math.min(10, std.sleeveBand), Math.max(20, L)],
        sleeveGlue: [std.sleeveGlue, 0, 40],
        spacing: [std.spacing, 0, 80],
        // Paper custom runs to 0.8 mm and still bleeds 3; only corrugated bleeds 5.
        // Without a stock, 0.8 mm is the paper custom top, so it bleeds 3.
        bleed: [(params.measuredEditorStock ? params.measuredEditorStock.startsWith('corrugated-') : t > 0.8) ? 5 : 3, 0, 10],
    } as const;
}

export function generateFlipTopRenovate(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const specs = renovateFlapSpecs(params);
    const take = (key: keyof typeof specs, flapKey: string) => {
        const v = (params.flapSizes as Record<string, number> | undefined)?.[flapKey];
        const [fallback, min, max] = specs[key];
        return clamp(typeof v === 'number' && Number.isFinite(v) ? (params.unit === 'in' ? v * 25.4 : v) : fallback, min, max);
    };
    const f = {
        wing: take('wing', 'renovateWing'), lid: take('lid', 'renovateLid'), tip: take('tip', 'renovateTip'),
        sleeveBand: take('sleeveBand', 'renovateSleeve'), sleeveGlue: take('sleeveGlue', 'renovateGlue'), spacing: take('spacing', 'partGap'),
    };
    const bleed = take('bleed', 'bleed');
    const sheet = renovateSheet(L, W, D, t, f);
    const { other, flipFold, inset, hall, mid, top, lidTop, sleeve } = sheet;
    const all = [...sheet.outline, ...sleeve.outline];
    const dx = -Math.min(...all.map((p) => p.x)), dy = -Math.min(...all.map((p) => p.y));
    const at = (p: Pt) => roundPt(pt(p.x + dx, p.y + dy));
    const move = (points: Pt[]) => points.map(at);
    const line = (s: Segment): Segment => ({ a: at(s.a), b: at(s.b) });
    const joined = (s: Segment) => { const l = line(s); return hinge(l.a, l.b); };
    const across = (x0: number, x1: number, y: number): Segment => ({ a: pt(x0, y), b: pt(x1, y) });
    const down = (x: number, y0: number, y1: number): Segment => ({ a: pt(x, y0), b: pt(x, y1) });
    const pieces = (points: Pt[]): Segment[] => points.slice(1).map((b, i) => ({ a: points[i], b }));
    /** A left-hand panel's points, or the same on the right. */
    const sides = [['left', (p: Pt[]) => p, (s: Segment) => s], ['right', other, flipFold]] as const;
    const box = { side: 'outside' as const, part: 'tray' as const };
    // Off the default proportions Pacdora's wing creases run on past the wing: the sheet draws them so, the panel stops them.
    const onWing = ({ a, b }: Segment): Segment[] => {
        const [l, r] = a.x < b.x ? [a, b] : [b, a], from = Math.max(l.x, -f.wing), to = Math.min(r.x, 0);
        const point = (x: number) => (r.x === l.x ? l : pt(x, l.y + ((r.y - l.y) * (x - l.x)) / (r.x - l.x)));
        if (r.x === l.x) return l.x >= -f.wing && l.x <= 0 ? [{ a, b }] : [];
        return to - from > 0.01 ? [{ a: point(from), b: point(to) }] : [];
    };
    const holes = [...sheet.holes, ...(params.options?.window ? [rect(L * 0.35, lidTop + f.lid * 0.3, L * 0.3, f.lid * 0.4)] : [])];

    const panels: Panel[] = [{
        id: 'base', name: 'Base', foldAngle: 0, ...box,
        polygon: move([pt(inset, hall), pt(L - inset, hall), pt(L, 0), pt(L, W), pt(0, W), pt(0, 0)]),
        creases: [across(0, L, 0), across(0, L, W)].map(line),
    }];
    for (const [name, go, turn] of sides) {
        panels.push({
            id: `wing-${name}`, name: `Wing ${name}`, polygon: move(go(sheet.wing)), hinge: joined(turn(down(0, 0, W + D - t))),
            parentId: 'base', foldAngle: 90, foldStage: [0.1, 0.4],
            creases: sheet.wingFolds.flatMap(onWing).map((s) => line(turn(s))), slits: pieces(sheet.clasp).map((s) => line(turn(s))), ...box,
        });
    }
    panels.push({
        id: 'wall-front', name: 'Front wall', polygon: move(rect(0, W, L, D)), hinge: joined(across(0, L, W)),
        parentId: 'base', foldAngle: 90, foldStage: [0.1, 0.4], ...box,
    }, {
        id: 'bottom-flap', name: 'Bottom flap', polygon: move([...sheet.flapPlain, ...other(sheet.flapPlain).reverse()]),
        creases: [line(across(inset, L - inset, sheet.flapTop))], hinge: joined(across(0, L, W + D)),
        parentId: 'wall-front', foldAngle: 90, foldStage: [0.55, 0.75], ...box,
    });
    const [back, upper] = sheet.walls;
    const slots = (slot: Pt[]) => sides.flatMap(([, , turn]) => pieces(slot).map((s) => line(turn(s))));
    panels.push({
        id: 'wall-back', name: 'Back wall', polygon: move(rect(inset, mid, L - 2 * inset, D)), hinge: joined(across(inset, L - inset, hall)),
        parentId: 'base', foldAngle: 90, foldStage: [0.1, 0.4], slits: slots(back.slot), ...box,
    }, {
        id: 'wall-top', name: 'Top wall', polygon: move(rect(inset, top, L - 2 * inset, W)), hinge: joined(across(inset, L - inset, mid)),
        parentId: 'wall-back', foldAngle: 90, foldStage: [0.4, 0.6], slits: slots(upper.slot), ...box,
    });
    for (const [wall, tab, edge, hole] of [
        ['wall-back', sheet.backTab, down(inset, mid, hall), back.hole], ['wall-top', sheet.topTab, down(inset, top + t, mid), upper.hole],
    ] as const) {
        for (const [name, go, turn] of sides) {
            panels.push({
                id: `${wall}-tab-${name}`, name: 'Side tab', polygon: move(go(tab)), hinge: joined(turn(edge)),
                // The fold stops either side of the slot.
                hingeGaps: [line(turn(hole))], parentId: wall, foldAngle: 90, foldStage: [0.5, 0.7], ...box,
            });
        }
    }
    panels.push({
        id: 'lid', name: 'Lid', polygon: move(rect(0, lidTop, L, f.lid)), holes: holes.map(move), hinge: joined(across(inset, L - inset, top)),
        parentId: 'wall-top', foldAngle: 90, foldStage: [0.6, 0.9], ...box,
    });
    for (const [name, go, turn] of sides) {
        panels.push({
            id: `lid-flap-${name}`, name: 'Lid side flap', polygon: move(go(sheet.lidFlap)), hinge: joined(turn(down(0, lidTop, top))),
            parentId: 'lid', foldAngle: 90, foldStage: [0.75, 0.95], creases: sheet.lidFlapFolds.map((s) => line(turn(s))),
            slits: sheet.lidFlapCuts.flatMap((cut) => pieces(cut)).map((s) => line(turn(s))), ...box,
        });
    }
    if (f.tip > 0) {
        panels.push({
            id: 'tip-flap', name: 'Tip flap', hinge: joined(across(0, L, lidTop)),
            polygon: move([pt(0, lidTop), pt(L, lidTop), pt(L - sheet.tipIn, lidTop - f.tip), pt(sheet.tipIn, lidTop - f.tip)]),
            parentId: 'lid', foldAngle: 90, foldStage: [0.85, 1], ...box,
        });
    }
    const band = { side: 'outside' as const, part: 'sleeve' as const };
    const { rows, x0, right } = sleeve;
    for (let i = 0; i < 4; i++) {
        panels.push({
            id: `sleeve-${i + 1}`, name: `Sleeve panel ${i + 1}`, polygon: move(rect(x0, rows[i], right - x0, rows[i + 1] - rows[i])),
            ...(i > 0 ? {
                hinge: joined(across(x0, right, rows[i])),
                parentId: `sleeve-${i}`, foldAngle: 90, foldStage: [0.2 + i * 0.15, 0.45 + i * 0.15] as [number, number],
            } : { foldAngle: 0 }),
            ...band,
        });
    }
    if (f.sleeveGlue > 0) {
        panels.push({
            id: 'sleeve-glue', name: 'Sleeve glue flap', polygon: move(sleeve.glue), hinge: joined(across(x0, right, rows[4])),
            parentId: 'sleeve-4', foldAngle: 90, foldStage: [0.7, 0.9], ...band,
        });
    }

    const upright = [
        down(0, 0, W + D - t), down(0, lidTop, top),
        { a: pt(inset, hall), b: back.hole.b }, { a: back.hole.a, b: upper.hole.b }, { a: upper.hole.a, b: pt(inset, top + t) },
        ...sheet.wingFolds, ...sheet.lidFlapFolds,
    ];
    const creases: Record<'tray' | 'sleeve', Segment[]> = {
        tray: [
            across(0, L, 0), across(0, L, W), across(0, L, W + D), across(inset, L - inset, sheet.flapTop),
            ...[hall, mid, top].map((y) => across(inset, L - inset, y)), ...(f.tip > 0 ? [across(0, L, lidTop)] : []),
            ...upright, ...upright.map(flipFold),
        ],
        sleeve: rows.slice(1, f.sleeveGlue > 0 ? 5 : 4).map((y) => across(x0, right, y)),
    };
    const open = [sheet.clasp, back.slot, upper.slot, ...sheet.lidFlapCuts];
    const drawing = (part: 'tray' | 'sleeve', x = 0, y = 0) => {
        const shift = (points: Pt[]) => move(points).map((p) => roundPt(pt(p.x - x, p.y - y)));
        const outline = part === 'tray' ? sheet.outline : sleeve.outline;
        const cuts = part === 'tray' ? [...open, ...open.map(other)] : [];
        return {
            cutPath: [
                polygonToPath(shift(outline)), ...(part === 'tray' ? holes : []).map((h) => polygonToPath(shift(h))),
                ...cuts.map((cut) => polygonToPath(shift(cut)).replace(/ Z$/, '')),
            ].join(' '),
            creasePaths: creases[part].map((s) => { const [a, b] = shift([s.a, s.b]); return segmentToPath({ a, b }); }),
            // One bleed outline per piece, round the sleeve's glue strip too.
            bleedPath: bleed > 0 ? polygonsToPath(offsetOutline(shift(outline), bleed)) : '',
        };
    };
    const sheets = (['tray', 'sleeve'] as const).map((part) => {
        const points = move(part === 'tray' ? sheet.outline : sleeve.outline);
        const x = Math.min(...points.map((p) => p.x)), y = Math.min(...points.map((p) => p.y));
        return { part, whole: drawing(part), own: drawing(part, x, y) };
    });
    const [blank, sleeved] = sheets;
    const size = move(all);
    return {
        panels, bleed, dxfBleed: bleed > 0, parts: ['tray', 'sleeve'], combinedSheet: true,
        cutPath: `${blank.whole.cutPath} ${sleeved.whole.cutPath}`,
        creasePaths: [...blank.whole.creasePaths, ...sleeved.whole.creasePaths],
        bleedPath: [sleeved.whole.bleedPath, blank.whole.bleedPath].filter(Boolean).join(' '),
        safePath: polygonsToPath(panels.flatMap((p) => offsetOutline(p.polygon, -SAFE_MM))),
        partPaths: Object.fromEntries(sheets.map(({ part, own }) => [part, own])),
        overallSize: { width: round(Math.max(...size.map((p) => p.x))), height: round(Math.max(...size.map((p) => p.y))) },
        sizes: {
            // Page at t = 0.5: inner 148.9 x 58.9 x 58.9, outer 150.9 cube-ish.
            inner: { length: L - 2.2 * t, width: W - 2.2 * t, depth: D - 2.2 * t },
            knife: { length: L, width: W, depth: D },
            outer: { length: L + 1.8 * t, width: W + 1.8 * t, depth: D + 1.8 * t },
            foldOffset: t,
        },
    };
}
