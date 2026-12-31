import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { polygonToPath, polygonsToPath, pt, rect, round, roundPt, segmentToPath, toMm, type Segment } from '../geometry';
import { offsetOutline } from '../outlineOffset';
import { SAFE_MM } from '../result';
import { withWindow } from './options';
import { clamp, dims, hinge } from './parts';
import { roundLockFlaps, roundLockSheet } from './tuckRoundLock110080Rules';

/**
 * Pacdora 110080 "Tuck-end box variations round lock / mortiselock boxes",
 * public page + free DXF download (no login) 2026-12-23:
 * https://www.pacdora.com/dielines-detail/custom-dimensions-tuck-end-box-variations-round-lock-mortiselock-boxes-dieline-110080
 *
 * Recorded reference (Manufacture dimensions, 230 x 10 x 310 mm):
 * - 300g white t=0.42: design area (cut bounds) 488.0 x 469.27 mm,
 *   inner 229.50 x 9.50 x 309.50, outer 230.34 x 10.34 x 310.34
 * - 350g white t=0.50 (default): 488.0 x 469.25, inner 229.40 x 9.40 x 309.40,
 *   outer 230.40 x 10.40 x 310.40
 * - 400g white t=0.55: 488.0 x 469.50, inner 229.30 x 9.30 x 309.30,
 *   outer 230.40 x 10.40 x 310.40
 * (converted from the editor's inch readouts; see
 * docs/pacdora-reverse-engineering/tuck-round-lock-110080.md)
 *
 * The downloaded DXF (mm, layers cuts/folds/bleeds) contains the same blank
 * twice, offset by (30, 60); one blank's cut bounds are exactly the reported
 * design area, 488 x 469.25. Measured from it at t=0.5: glue strip 8.5,
 * back 230, spine 10 (= width), front 230, side strip 9.5; front height 310,
 * back height 309 (one caliper less); lid wall 10.5, arched flap straight
 * part 52 plus a half-ellipse rise of 77.5 (rx = L/2); mortise slot
 * 12 x 45.5 with 2 mm corner radius; bottom wall 9.25 + notched tuck 10;
 * round lock in the back panel: two opposing semicircular cuts of radius
 * 21.5 whose centres sit 10 apart (= width), joined by two creases, with
 * 1.5 mm relief arcs at the crease ends; bleed 3.
 *
 * Corrugated B-flute t=3 DXF downloaded from Pacdora 2026-12-24 (signed-in
 * account, no payment), fixture
 * tuck-round-lock-110080-230x10x310-corrugated-b-3mm-reference.dxf, design
 * area 487 x 469.5, cut length 2270.23, crease length 2242. Edge-to-edge
 * vs the paper DXF it differs in: bleed 5 (not 3), glue 8, side strip 9,
 * back 230 x 306.5, lid wall 13 (= W + t), arch straight/rise unchanged
 * (52 + 77.5), mortise slot 22 x 58 r2 centred y=51.5, bottom wall 7
 * (= W - t) + tuck 10 (total 17), round lock r21.5 / neck 10 unchanged,
 * dust-tip outlines and bottom-tuck outline reshaped (see polygons below).
 * Har-flute DXFs downloaded 2026-12-24 (N t=1, F t=1.2, E t=1.5,
 * B t=2.5 and t=3) verified the t-formulas edge to edge: bleed 5, glue 8,
 * side 9, lid W + t, slot (10 + 4t) x (43 + 5t), bottom wall W - t,
 * tuck inset/notch/slit = t, dust crease offset min(t, 1.75), back
 * height max(D - 3.5, D - 2t) (308/307.6/307/306.5/306.5), design area
 * 487 x 469.5 at every flute. Checklist audit 2026-12-28 compared all
 * six fixtures edge to edge (cuts/folds/bleeds sampled both ways):
 * folds exact, cuts within 0.15 mm after fixing the bottom-wall corner
 * ears, the paper relief slit (straddles the crease), the side dust
 * tip mirror, dust shoulder anchors per measured flute and stray cut
 * segments along dust clip edges. Bleed outline shape still deviates
 * in the dust-tip concavities (generic offset; bounds exact).
 */
export const TUCK_ROUND_LOCK_110080 = {
    glue: 8.5,
    side: 9.5,
    lidWall: 10.5,
    archStraight: 52,
    archRise: 77.5,
    slotWidth: 12,
    slotHeight: 45.5,
    bottom: 19.25,
    lockRadius: 21.5,
    lockNeck: 10,
    bleed: 3,
} as const;

export type TuckRoundLockFlaps = {
    glue: number;
    side: number;
    lidWall: number;
    archStraight: number;
    archRise: number;
    slotWidth: number;
    slotHeight: number;
    bottom: number;
    lockRadius: number;
    lockNeck: number;
    bleed: number;
};

/** Pacdora has no Details for this box: left alone these fields are its own sizes (tuckRoundLock110080Rules.ts). */
export function isTuckRoundLockCorrugated(params: BoxParams): boolean {
    const { t } = dims(params);
    return params.measuredEditorStock?.startsWith('corrugated-') ?? t >= 1;
}

export function tuckRoundLockFlapSpecs(params: BoxParams): Record<keyof TuckRoundLockFlaps, [number, number, number]> {
    const { L, W, D, t } = dims(params);
    const std = roundLockFlaps(L, W, D, t);
    const specs: Record<keyof TuckRoundLockFlaps, [number, number, number]> = {
        glue: [std.glue, 2, Math.max(10, L / 4)],
        side: [std.side, 2, Math.max(10, L / 4)],
        lidWall: [std.lidWall, 2, Math.max(12, D / 4)],
        archStraight: [std.archStraight, 5, Math.max(20, D / 2)],
        archRise: [std.archRise, 5, Math.max(20, D / 2)],
        slotWidth: [std.slotWidth, 3, Math.max(10, L / 4)],
        slotHeight: [std.slotHeight, 5, Math.max(20, D / 3)],
        bottom: [std.bottom, 4, Math.max(12, D / 4)],
        lockRadius: [std.lockRadius, 4, Math.max(10, L / 3)],
        lockNeck: [std.lockNeck, 2, Math.max(10, L / 4)],
        // Bleed goes by the stock, not the board: 3 on paper, 5 on corrugated.
        bleed: [isTuckRoundLockCorrugated(params) ? 5 : TUCK_ROUND_LOCK_110080.bleed, 0, 10],
    };
    // The limits are ours and must never clamp Pacdora's own size.
    for (const key of Object.keys(specs) as (keyof TuckRoundLockFlaps)[]) {
        const [fallback, min, max] = specs[key];
        specs[key] = [fallback, Math.min(min, fallback), Math.max(max, fallback)];
    }
    return specs;
}

const FLAP_KEYS = {
    glue: 'roundLockGlue',
    side: 'roundLockSide',
    lidWall: 'roundLockLidWall',
    archStraight: 'roundLockArch',
    archRise: 'roundLockRise',
    slotWidth: 'roundLockSlotWidth',
    slotHeight: 'roundLockSlotHeight',
    bottom: 'roundLockBottom',
    lockRadius: 'roundLockRadius',
    lockNeck: 'roundLockNeck',
    bleed: 'bleed',
} as const;

function resolveFlaps(params: BoxParams): TuckRoundLockFlaps {
    const specs = tuckRoundLockFlapSpecs(params);
    const given = params.flapSizes ?? {};
    const out = {} as TuckRoundLockFlaps;
    for (const key of Object.keys(specs) as (keyof TuckRoundLockFlaps)[]) {
        const [fallback, min, max] = specs[key];
        const value = given[FLAP_KEYS[key]];
        out[key] = clamp(
            typeof value === 'number' && Number.isFinite(value)
                ? toMm(value, params.unit)
                : fallback,
            min, max,
        );
    }
    return out;
}

/**
 * Thickness calibration for 110080 from the exact per-grade design-area
 * sweep on Pacdora 2026-12-23 at 230 x 10 x 310 Manufacture. Every enabled
 * grade was selected one by one; the thickness shown on selection (not the
 * menu label) is authoritative. Paper grades: width 488, heights below.
 * Corrugated N/F/E/B/Custom (t = 1/1.2/1.5/3/1.5): all 487 x 469.5.
 * The sheet comes to these by the rules in tuckRoundLock110080Rules.ts.
 */
export const TUCK_ROUND_LOCK_CALIBRATION = {
    // [thickness, overall width, overall height] at the factory size.
    points: [
        [0.2, 488.0, 469.4], // art 200g
        [0.26, 488.0, 469.36], // kraft 190g
        [0.27, 488.0, 469.37], // white 210g
        [0.32, 488.0, 469.32], // art 350g
        [0.33, 488.0, 469.33], // kraft 250g
        [0.35, 488.0, 469.35], // white 250g
        [0.42, 488.0, 469.27], // white 300g
        [0.46, 488.0, 469.26], // kraft 350g
        [0.5, 488.0, 469.25], // white 350g / white custom
        [0.55, 488.0, 469.5], // white 400g
        [1.0, 487.0, 469.5], // corrugated N
        [1.2, 487.0, 469.5], // corrugated F
        [1.5, 487.0, 469.5], // corrugated E / custom
        [3.0, 487.0, 469.5], // corrugated B
    ] as const,
} as const;

/**
 * The whole sheet is Pacdora's at every size and board read: tuckRoundLock110080Rules.ts. Front is the root; the back and
 * the last side stand on its two edges and each side's dust flaps fold in under the lid and bottom walls.
 */
export function generateTuckRoundLock(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const sheet = roundLockSheet(L, W, D, t, f);
    const left = -Math.min(...sheet.outline.map((p) => p.x)), top = -Math.min(...sheet.outline.map((p) => p.y));
    const at = (p: Pt) => roundPt(pt(p.x + left, p.y + top));
    const move = (polygon: Pt[]) => polygon.map(at);
    const line = (s: Segment): Segment => ({ a: at(s.a), b: at(s.b) });
    const joined = (s: Segment) => { const l = line(s); return hinge(l.a, l.b); };
    const across = (x0: number, x1: number, y: number): Segment => ({ a: pt(x0, y), b: pt(x1, y) });
    const upright = (x: number, inset = 0): Segment => ({ a: pt(x, inset), b: pt(x, D - inset) });
    const { inset, dust, corner, folds } = sheet;

    const strip = (id: string, name: string, key: 'back' | 'last', hingeAt: number, outer: number): Panel[] => {
        const [upper, lower] = [`${key}Top`, `${key}Bottom`] as (keyof typeof folds)[];
        const dustPanel = (end: 'top' | 'bottom', edge: typeof upper): Panel => ({
            id: `${id}-dust-${end}`, name: `${name} ${end === 'top' ? 'Top' : 'Bottom'} Dust`, polygon: move(dust[edge]), hinge: joined(folds[edge]),
            parentId: id, foldAngle: 90, foldStage: [0.35, 0.6], side: 'outside',
        });
        return [
            {
                id, name, hinge: joined(upright(hingeAt)), parentId: 'front', foldAngle: 90, foldStage: [0.1, 0.35], side: 'outside',
                polygon: move([
                    pt(outer, inset), ...(key === 'back' ? [folds[upper].a] : []), ...corner[upper],
                    ...[...corner[lower]].reverse(), ...(key === 'back' ? [folds[lower].a] : []), pt(outer, D - inset),
                ].filter((p, i, all) => !i || Math.hypot(p.x - all[i - 1].x, p.y - all[i - 1].y) > 1e-6)),
            },
            dustPanel('top', upper), dustPanel('bottom', lower),
        ];
    };
    const pieces = (points: Pt[]) => points.slice(1).map((b, i) => ({ a: points[i], b }));
    const panels = withWindow([
        { id: 'front', name: 'Front', polygon: move(rect(0, 0, L, D)), foldAngle: 0, side: 'outside' },
        {
            id: 'lid-wall', name: 'Lid Wall', polygon: move(rect(0, sheet.lidFold, L, -sheet.lidFold)), hinge: joined(across(0, L, 0)),
            parentId: 'front', foldAngle: 90, foldStage: [0.55, 0.8], side: 'outside',
        },
        {
            // Not a tuck tongue: it folds down OUTSIDE the back after the lid wall has closed over the top, on its own late
            // stage. Following the lid (foldFollow) sank it into the back while the lid wall was still diagonal.
            id: 'arch-flap', name: 'Arched Lock Flap', polygon: move(sheet.arch), holes: [move(sheet.slot)],
            hinge: joined(across(0, L, sheet.lidFold)), parentId: 'lid-wall', foldAngle: 90, foldStage: [0.75, 1], side: 'outside',
        },
        {
            id: 'bottom-wall', name: 'Bottom Wall', polygon: move(sheet.wall), hinge: joined(across(0, L, D)),
            parentId: 'front', foldAngle: 90, foldStage: [0.3, 0.55], side: 'outside', slits: sheet.slitEnds.map(line),
        },
        {
            id: 'bottom-tuck', name: 'Bottom Tuck Flap', polygon: move(sheet.tuck), hinge: joined(across(sheet.reach, L - sheet.reach, sheet.crease)),
            parentId: 'bottom-wall', foldAngle: 90, foldStage: [0.5, 0.75], side: 'outside',
        },
        ...strip('spine', 'Spine', 'back', 0, -W),
        {
            id: 'back', name: 'Back', polygon: move(rect(sheet.back, inset, L, D - 2 * inset)), hinge: joined(upright(-W, inset)),
            parentId: 'spine', foldAngle: 90, foldStage: [0.2, 0.5], side: 'outside',
            slits: sheet.locks.flatMap(({ cut }) => pieces(cut)).map(line), creases: sheet.locks.map(({ fold }) => line(fold)),
        },
        {
            id: 'glue', name: 'Glue Flap', polygon: move([sheet.glue[1], sheet.glue[0], sheet.glue[3], sheet.glue[2]]), hinge: joined(upright(sheet.back, inset)),
            parentId: 'back', foldAngle: 90, foldStage: [0.4, 0.65], side: 'inside',
        },
        ...strip('side-strip', 'Side Strip', 'last', L, L + f.side),
    ], 'front', params.options?.window);

    const creases: Segment[] = [
        across(0, L, 0), across(0, L, sheet.lidFold), across(0, L, D), across(sheet.reach, L - sheet.reach, sheet.crease),
        upright(0), upright(L), upright(-W, inset), upright(sheet.back, inset),
        ...sheet.locks.map(({ fold }) => fold), folds.backTop, folds.backBottom, folds.lastTop, folds.lastBottom,
    ].map(line);
    const outline = move(sheet.outline);
    const open = (points: Pt[]) => polygonToPath(move(points)).replace(/\s*Z\s*$/, '');
    const outer = Math.min(0.8 * t, 0.4);
    return {
        panels, bleed: f.bleed, dxfBleed: f.bleed > 0,
        cutPath: [
            polygonToPath(outline), ...panels.flatMap((p) => p.holes ?? []).map(polygonToPath),
            ...sheet.slits.map(open), ...sheet.locks.map(({ cut }) => open(cut)),
        ].join(' '),
        creasePaths: creases.map(segmentToPath),
        // Glue is not printed: the bleed starts at the back.
        bleedPath: f.bleed > 0 ? polygonsToPath(offsetOutline(outline.slice(1, -1), f.bleed)) : '',
        safePath: polygonsToPath(panels.flatMap((p) => offsetOutline(p.polygon, -SAFE_MM))),
        overallSize: { width: round(Math.max(...outline.map((p) => p.x))), height: round(Math.max(...outline.map((p) => p.y))) },
        sizes: {
            inner: { length: Math.max(1, L - 1.2 * t), width: Math.max(1, W - 1.2 * t), depth: Math.max(1, D - 1.2 * t) },
            knife: { length: L, width: W, depth: D },
            outer: { length: L + outer, width: W + outer, depth: D + outer },
            foldOffset: t,
        },
    };
}
