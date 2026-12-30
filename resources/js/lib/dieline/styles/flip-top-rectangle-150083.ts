import type { BoxParams, DielineResult, FlapKey, Panel, Pt } from '../../../types/design';
import { pt, rect, round } from '../geometry';
import nativeBleed from '../reference/bleed-150083-3mm.json';
import corrugatedBleed from '../reference/bleed-150083-5mm.json';
import smallBleed from '../reference/bleed-150083-90x90x48-3mm.json';
import largeBleed from '../reference/bleed-150083-225x225x120-3mm.json';
import { buildDielineResult } from '../result';
import { flipTopBleed } from './flipTopBleed';
import { clamp, dims, hinge } from './parts';

/**
 * Pacdora 150083 "Flip top rectangle packaging box" (Manufacture sizes): a base with four walls, a pleated gusset at
 * each corner, and a lid on the back wall with double side walls whose return flaps lock through a slit beside the lid's
 * crease, and a front tuck with a wing at each end.
 *
 * Every size and board step below comes from Pacdora's own drawings of 2026-12-30: 97 readings, 40–450 x 40–450 x
 * 30–240 mm, boards 0.2–1 mm. It draws nothing thicker than 1 mm for this box (1.1 mm asked came out as 1), so its
 * F-flute DXF of 2026-12-24 is the 1 mm drawing. The N-flute DXF of that day has the lock slit 0.5 mm nearer the crease
 * than its drawing of a 1 mm board has now; the 2026-12-30 drawing is followed.
 *
 * Not read from Pacdora: how it draws a flap size moved off its default, the slit on boards of 0.4–0.45 and 0.55–0.9 mm
 * once the lid wall is 30 mm or more, and 1 mm board with a lid wall of 28–33 mm (docs/pacdora-150083.md).
 */
export const FLIP_TOP_RECTANGLE_150083_DEFAULTS = {
    length: 150,
    width: 150,
    depth: 80,
    thickness: 0.5,
    unit: 'mm',
    construction: 'folding',
} as const;

const EPS = 1e-7;
const whole = (v: number) => Math.floor(v + 0.5 + EPS);

/** The board's own steps: `t` as drawn, `hinge` the half step it takes at a wrap, `tie` how far the return flap's ends drop, `bevel` of the lock tab. */
export function flipTopRectangle150083Board(thickness: number) {
    const t = Math.min(1, thickness);
    return { t, hinge: whole(2 * t) / 2, tie: Math.min(t, whole(10 * t) / 10), bevel: whole(4 * t) / 4 };
}

/** How far the lock slit lies inside the lid's crease; `wall` is the lid's side wall. */
function slitInset(t: number, bevel: number, wall: number): number {
    const more = wall >= 30 ? (t >= 0.4 - EPS ? t : 0) : wall >= 16 && t >= 0.85 ? t / 2 : 0;
    return 2 * bevel + more;
}

/** The slits (and lock tabs) along each lid edge: one, or two over 200 mm of width; `offsets` are their centres from the middle. */
export function flipTopRectangle150083LockTabs(W: number) {
    const count = W > 200 + EPS ? 2 : 1;
    const length = whole((0.4 * W) / count);
    return { count, length, offsets: count === 2 ? [-length, length] : [0] };
}

/** Flap sizes (mm): [default, min, max] as Pacdora gives them (D1, F, X, XR, D2, SW); every one moves the sheet. */
export function flipTopRectangle150083FlapSpecs(params: BoxParams) {
    const { W, D, t } = dims(params);
    // Paper custom runs to 0.8 mm and still bleeds 3; only corrugated bleeds 5.
    const corrugated = params.measuredEditorStock ? params.measuredEditorStock.startsWith('corrugated-') : params.construction === 'corrugated' || t >= 0.8;
    const board = flipTopRectangle150083Board(t);
    const wall = Math.max(15, whole(D / 3)), wallMin = Math.max(15, whole(D / 5)), wallMax = whole((2 * D) / 3);
    const gusset = whole((D * Math.SQRT2) / 3);
    const slits = flipTopRectangle150083LockTabs(W);
    // A size saved outside Pacdora's range keeps drawing as it did, within what the sheet can take.
    const spec = (key: FlapKey, value: number, min: number, max: number, least: number, most: number) => {
        const v = params.flapSizes?.[key];
        const saved = typeof v === 'number' && Number.isFinite(v) ? clamp(params.unit === 'in' ? v * 25.4 : v, least, most) : value;
        return [value, Math.min(min, saved), Math.max(max, saved)] as const;
    };
    return {
        /** X, the pleat crease of the corner gusset. */
        gussetCrease: spec('gussetCrease', gusset, whole((D * Math.SQRT2) / 5), whole(D / Math.SQRT2), 5, Math.max(10, D * 1.3)),
        cornerRadius: spec('cornerRadius', whole(gusset / 3 / Math.SQRT2), 0, gusset / 2 / Math.SQRT2, 0, 40),
        lidFlap: spec('lidFlap', wall, wallMin, wallMax, 5, Math.max(10, D)),
        innerWall: spec('innerWall', wall - 1.5 * board.hinge, wall - 1.5 * board.hinge, wall - board.hinge, 3, Math.max(10, D)),
        /** SW, the lock slit; the tab that goes in it is 1 mm shorter. */
        lockLength: spec('lockLength', slits.length, whole(slits.count === 1 ? 0.3 * W : W / 6), whole(slits.count === 1 ? 0.7 * W : W / 3), 7, Math.max(17, (W * 0.9) / slits.count)),
        tuck: spec('tuck', wall, wallMin, wallMax, 5, Math.max(10, D * 1.5)),
        wing: spec('wing', wall + board.t, 15, wall + board.t, 5, Math.max(10, D * 1.5)),
        bleed: [corrugated ? 5 : 3, 0, 10],
    } as const;
}

type Specs = ReturnType<typeof flipTopRectangle150083FlapSpecs>;
/** Quarter arc from `a` to `b` round `center`, sampled on the circle. */
function arc(center: Pt, a: Pt, b: Pt): Pt[] {
    const r = Math.hypot(a.x - center.x, a.y - center.y);
    // Finer chords on the larger corner radii (r13 at 225) so the sampled
    // cut stays within 0.02 mm of the DXF arc.
    const steps = Math.max(16, Math.ceil(Math.sqrt(r) * 8));
    if (r < 1e-9) return [a, b];
    const [va, vb] = [a, b].map((p) => ({ x: (p.x - center.x) / r, y: (p.y - center.y) / r }));
    return Array.from({ length: steps + 1 }, (_, i) => {
        const u = i / steps;
        const v = { x: va.x + (vb.x - va.x) * u, y: va.y + (vb.y - va.y) * u };
        const n = Math.hypot(v.x, v.y) || 1;
        return pt(center.x + (r * v.x) / n, center.y + (r * v.y) / n);
    });
}

export function generateFlipTopRectangle150083(params: BoxParams): DielineResult {
    const { L, W, D, t: thickness } = dims(params);
    const specs = flipTopRectangle150083FlapSpecs(params);
    const take = (key: keyof Specs) => {
        const v = params.flapSizes?.[key];
        const [fallback, min, max] = specs[key];
        const mm = typeof v === 'number' && Number.isFinite(v) ? (params.unit === 'in' ? v * 25.4 : v) : fallback;
        return clamp(mm, min, max);
    };
    // Designs saved before 2026-12-30 hold the gusset's reach and the lock tab's tip instead of the crease and the slit.
    const older = (key: 'cornerFlap' | 'slotLength') => {
        const v = params.flapSizes?.[key];
        return typeof v === 'number' && Number.isFinite(v) ? (params.unit === 'in' ? v * 25.4 : v) : undefined;
    };
    const reach = params.flapSizes?.gussetCrease === undefined ? older('cornerFlap') : undefined;
    const e = Math.min(reach === undefined ? take('gussetCrease') / Math.SQRT2 : clamp(reach, 3, Math.max(10, D * 0.95)), D - 1); // gusset reach
    const r = Math.min(take('cornerRadius'), e, D - e); // gusset outer corner radius
    const sideWall = take('lidFlap'); // lid side wall depth (27)
    const returnW = take('innerWall'); // return flap width at its ends (26.25)
    const tip = params.flapSizes?.lockLength === undefined ? older('slotLength') : undefined;
    const slit = tip === undefined ? take('lockLength') : clamp(tip + 2, specs.lockLength[1], Math.max(17, W * 0.9));
    const tuckH = take('tuck'); // front tuck depth (27)
    const wingW = take('wing'); // tuck wing width (27.5)
    const bleed = take('bleed');
    const { t, tie, bevel } = flipTopRectangle150083Board(thickness);
    const a = 0.5; // the lid's side creases lie this far outside the base's
    const s = slitInset(t, bevel, sideWall);
    const tabW = sideWall + a + 1;

    // Sheet stack, top to bottom: tuck, lid, back wall, base, front wall.
    const x0 = D; // base left edge; side walls are D wide
    const x1 = D + L; // base right edge
    const yTuck = tuckH; // tuck/lid crease
    const yLid = tuckH + whole(2 * (W + t)) / 2; // lid/back hinge
    const yBase = yLid + D; // back/base crease
    const yFront = yBase + W; // base/front crease
    const ySheet = yFront + D;
    const lidMidY = (tuckH - t + yLid) / 2; // middle of the lid's side wall
    const tabCentres = flipTopRectangle150083LockTabs(W).offsets.map((o) => lidMidY + o);
    const slitHalf = slit / 2;
    const gapHalf = slitHalf + s; // the crease stops this far from the slit's middle
    const tabHalf = (slit - 1) / 2;

    const panels: Panel[] = [
        { id: 'base', name: 'Base', polygon: rect(x0, yBase, L, W), foldAngle: 0, side: 'outside' },
        {
            id: 'back',
            name: 'Back Wall',
            polygon: rect(x0, yLid, L, D),
            hinge: hinge(pt(x0, yBase), pt(x1, yBase)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.05, 0.3],
            side: 'outside',
        },
        {
            id: 'front',
            name: 'Front Wall',
            polygon: rect(x0, yFront, L, D),
            hinge: hinge(pt(x0, yFront), pt(x1, yFront)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.05, 0.3],
            side: 'outside',
        },
        {
            id: 'left',
            name: 'Left Wall',
            polygon: rect(0, yBase, D, W),
            hinge: hinge(pt(x0, yBase), pt(x0, yFront)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.05, 0.3],
            side: 'outside',
        },
        {
            id: 'right',
            name: 'Right Wall',
            polygon: rect(x1, yBase, D, W),
            hinge: hinge(pt(x1, yBase), pt(x1, yFront)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.05, 0.3],
            side: 'outside',
        },
    ];

    // Corner gussets: two halves per corner joined on the diagonal crease.
    // The front/back half lies down on its own wall (180), the side half on
    // the front/back wall (90), pleating along the diagonal as walls rise.
    for (const [end, sy, cy] of [
        ['back', -1, yBase],
        ['front', 1, yFront],
    ] as const) {
        for (const [side, sx, cx] of [
            ['left', -1, x0],
            ['right', 1, x1],
        ] as const) {
            const corner = pt(cx, cy);
            const diag = pt(cx + sx * e, cy + sy * e);
            const endArc = arc(pt(cx + sx * (e - r), cy + sy * (D - r)), pt(cx + sx * e, cy + sy * (D - r)), pt(cx + sx * (e - r), cy + sy * D));
            panels.push({
                id: `gusset-${end}-${side}`,
                name: `${end} ${side} Corner Gusset`,
                polygon: [corner, diag, ...endArc, pt(cx, cy + sy * D)],
                hinge: hinge(corner, pt(cx, cy + sy * D)),
                parentId: end,
                foldAngle: 180,
                foldFollow: 'gusset',
                foldStage: [0.25, 0.4],
                creases: [{ a: corner, b: diag }],
                side: 'inside',
            });
            const sideArc = arc(pt(cx + sx * (D - r), cy + sy * (e - r)), pt(cx + sx * (D - r), cy + sy * e), pt(cx + sx * D, cy + sy * (e - r)));
            panels.push({
                id: `gusset-${side}-${end}`,
                name: `${side} ${end} Corner Gusset`,
                polygon: [corner, diag, ...sideArc, pt(cx + sx * D, cy)],
                hinge: hinge(corner, pt(cx + sx * D, cy)),
                parentId: side,
                foldAngle: 90,
                foldFollow: 'gusset',
                foldStage: [0.25, 0.4],
                side: 'inside',
            });
        }
    }

    // Lid, with the lock slit notched into each side edge.
    const lidSide = (sx: number) => {
        const hx = sx < 0 ? x0 - a : x1 + a; // lid crease, 0.5 mm outside the base edge
        const slitX = hx - sx * s; // slit cut s inside the crease
        return [
            pt(hx, yTuck - t),
            ...tabCentres.flatMap((cy) => [
                pt(hx, cy - gapHalf),
                pt(slitX, cy - slitHalf),
                pt(slitX, cy + slitHalf),
                pt(hx, cy + gapHalf),
            ]),
            pt(hx, yLid),
        ];
    };
    panels.push({
        id: 'lid',
        name: 'Lid',
        polygon: [pt(x0 + t - a, yTuck), pt(x1 - t + a, yTuck), ...lidSide(1), ...lidSide(-1).reverse()],
        // On boards under 0.5 mm the lid runs on past the tuck's crease; the corner is not cut there.
        ...(t < a ? { bends: [hinge(pt(x0 + t - a, yTuck), pt(x0, yTuck)), hinge(pt(x1, yTuck), pt(x1 - t + a, yTuck))] } : {}),
        ...(params.options?.window ? { holes: [rect(x0 + L * 0.3, yTuck + W * 0.3, L * 0.4, W * 0.4)] } : {}),
        hinge: hinge(pt(x0, yLid), pt(x1, yLid)),
        parentId: 'back',
        foldAngle: 90,
        foldStage: [0.6, 0.9],
        side: 'outside',
    });

    // Lid side walls (A) with the lock strip, and their return flaps (B).
    for (const [side, sx] of [
        ['left', -1],
        ['right', 1],
    ] as const) {
        const hx = sx < 0 ? x0 - a : x1 + a;
        const ax = hx + sx * sideWall; // A/B crease
        panels.push({
            id: `lid-side-${side}`,
            name: `Lid ${side} Wall`,
            polygon: [pt(ax, yTuck - t), ...lidSide(sx), pt(ax, yLid)],
            hinge: hinge(pt(hx, yTuck - t), pt(hx, yLid)),
            hingeGaps: tabCentres.map((cy) => ({ a: pt(hx, cy - gapHalf), b: pt(hx, cy + gapHalf) })),
            parentId: 'lid',
            foldAngle: 90,
            foldStage: [0.3, 0.45],
            side: 'outside',
        });
        const endX = ax + sx * returnW;
        const tabX = ax + sx * tabW;
        panels.push({
            id: `lid-return-${side}`,
            name: `Lid ${side} Return Flap`,
            polygon: [
                pt(ax, yTuck - t),
                pt(ax + sx * s, yTuck - t + tie),
                pt(endX, yTuck - t + tie),
                ...tabCentres.flatMap((cy) => [
                    pt(endX, cy - tabHalf),
                    pt(tabX, cy - tabHalf + bevel),
                    pt(tabX, cy + tabHalf - bevel),
                    pt(endX, cy + tabHalf),
                ]),
                pt(endX, yLid - tie),
                pt(ax + sx * s, yLid - tie),
                pt(ax, yLid),
            ],
            hinge: hinge(pt(ax, yTuck - t), pt(ax, yLid)),
            parentId: `lid-side-${side}`,
            foldAngle: 180,
            foldStage: [0.4, 0.55],
            side: 'inside',
        });
    }

    // Front tuck flap and its corner wings.
    panels.push({
        id: 'tuck',
        name: 'Front Tuck Flap',
        polygon: rect(x0, 0, L, tuckH),
        hinge: hinge(pt(x0, yTuck), pt(x1, yTuck)),
        parentId: 'lid',
        foldAngle: 90,
        foldFollow: 'tuck',
        foldStage: [0.88, 1],
        side: 'outside',
    });
    for (const [side, sx, hx] of [
        ['left', -1, x0],
        ['right', 1, x1],
    ] as const) {
        panels.push({
            id: `tuck-wing-${side}`,
            name: `Tuck ${side} Wing`,
            // The wing's lower corner runs to the lid's side crease and back along a slant to the tuck's own crease.
            polygon: [
                pt(hx, 0),
                pt(hx + sx * t, t),
                pt(hx + sx * wingW, t),
                pt(hx + sx * wingW, tuckH - t),
                pt(hx + sx * a, tuckH - t),
                ...(t === a ? [] : [pt(hx + sx * (a - t), tuckH)]),
                pt(hx, tuckH),
            ],
            ...(t < a ? { bends: [hinge(pt(hx, tuckH), pt(hx + sx * (a - t), tuckH))] } : {}),
            hinge: hinge(pt(hx, 0), pt(hx, tuckH)),
            parentId: 'tuck',
            foldAngle: 90,
            foldStage: [0.75, 0.9],
            side: 'outside',
        });
    }
    void ySheet;

    const sheet = buildDielineResult(panels, {
        bleed,
        tidyBleed: params.flapSizes?.bleed !== undefined,
        sizes: {
            // Manufacture (crease to crease): base L x W, walls D; inside a
            // board smaller, outside a board larger (lid/tuck wrap). The
            // inner/outer readings are derived, not Pacdora-verified.
            inner: { length: round(L - 2 * thickness), width: round(W - 2 * thickness), depth: round(D - thickness) },
            knife: { length: round(L), width: round(W), depth: round(D) },
            outer: { length: round(L + 2 * thickness), width: round(W + 2 * thickness), depth: round(D + thickness) },
            foldOffset: round(thickness),
        },
    });
    // At a measured size the bleed outline is the DXF's own contour,
    // spline corners included; elsewhere it is the offset outline.
    const plain =
        !Object.entries(params.flapSizes ?? {}).some(([k, v]) => k !== 'standard' && k !== 'bleed' && v !== undefined) &&
        !params.options?.window;
    const atSize = (l: number, w: number, d: number) => Math.abs(L - l) + Math.abs(W - w) + Math.abs(D - d) < 1e-9;
    // The measured 5 mm contour is identical on N (t = 1) and F (t = 1.2).
    const native =
        plain && Math.abs(thickness - 0.5) < 1e-9 && bleed === 3
            ? atSize(150, 150, 80)
                ? nativeBleed
                : atSize(90, 90, 48)
                  ? smallBleed
                  : atSize(225, 225, 120)
                    ? largeBleed
                    : null
            : plain && atSize(150, 150, 80) && thickness >= 1 && thickness <= 1.2 && bleed === 5
              ? corrugatedBleed
              : null;
    return {
        ...sheet,
        dxfBleed: true,
        ...(native ? { bleedPath: flipTopBleed(native as number[][]) } : {}),
    };
}
