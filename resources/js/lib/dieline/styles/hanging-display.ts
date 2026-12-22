import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt, round } from '../geometry';
import { buildDielineResult } from '../result';
import { hanging102660Profile, measuredHangingDisplay } from './hanging102660Editor';
import { smoothAt } from './options';
import { dims, hinge } from './parts';
import { arc } from './rigid-lid-base';

/**
 * Hanging display box, laid out like Pacdora's tuck end box with a back that opens (dieline 102660, read
 * off its 120 × 40 × 180 mm, 0.5 mm file). The front lies in the middle of the sheet, as long as the box
 * is high (D, across the sheet) and as wide as it is long (L, down the sheet):
 *
 *                         [hang tab]
 *          (dust)  top wall, its hang tab on the edge  (dust)
 *   (tuck) end wall          [ front ]            end wall (tuck)
 *          (dust)          bottom wall               (dust)
 *                             back
 *                          (back tuck)
 *
 * The back shuts over the box from the bottom wall and tucks in behind the top wall; the end walls' tucks
 * lie just under it. The tab stands up from the top wall's edge, in line with the back, to hang the box
 * on a peg through its hole. Sizes are crease to crease, as on Pacdora.
 *
 * The original parametric path below keeps the tab, hole, flaps and locks within the box when
 * resized. Fresh catalogue drawings use the individually measured stock profiles at this size.
 */

type Key = [time: number, angle: number];
/** A fold through these angles at these times (of the whole fold, 0..1). */
function motion(...keys: Key[]): Pick<Panel, 'foldAngle' | 'foldStage' | 'foldCurve'> {
    const [from, to] = [keys[0][0], keys[keys.length - 1][0]];
    return {
        foldAngle: keys[keys.length - 1][1],
        foldStage: [from, to],
        ...(keys.length > 2 ? { foldCurve: keys.slice(1, -1).map(([time, angle]) => ({ at: smoothAt(from, to, time), angle })) } : {}),
    };
}

/** The order of the 3D. */
export const HANGING_DISPLAY_MOTION = {
    wall: [[0, 0], [0.16, 90]],
    dust: [[0.16, 0], [0.32, 90]],
    end: [[0.32, 0], [0.48, 90]],
    endTuck: [[0.48, 0], [0.62, 90]],
    back: [[0.62, 0], [0.86, 90]],
    tab: [[0.86, 0], [1, -90]],
} satisfies Record<string, Key[]>;
const M = HANGING_DISPLAY_MOTION;

/** Sizes on Pacdora's sheet that did not come from the box's size. */
export const HANGING_DISPLAY = {
    tabWidth: 50,
    tabHeight: 39.5,
    tabRadius: 5,
    /** The hole: a slot 40 × 7 with a round bump of 6 on its top edge, 24 above the tab's crease. */
    slot: 40,
    slotHeight: 7,
    bump: 6,
    holeCentre: 24,
    dust: 28,
    endTuck: 15,
    /** Its corners round off over this much of each edge. */
    endTuckRadius: 8,
    /** How far the end walls' tucks are cut free of them at each end (their locks). */
    lock: 8,
    backTuck: 16,
    backTuckAngle: 15,
} as const;

/** A cubic Bézier from p0 to p3, as `n` points after p0. */
function bezier(p0: Pt, c1: Pt, c2: Pt, p3: Pt, n = 8): Pt[] {
    return Array.from({ length: n }, (_, i) => {
        const s = (i + 1) / n;
        const u = 1 - s;
        const x = u * u * u * p0.x + 3 * u * u * s * c1.x + 3 * u * s * s * c2.x + s * s * s * p3.x;
        const y = u * u * u * p0.y + 3 * u * u * s * c1.y + 3 * u * s * s * c2.y + s * s * s * p3.y;
        return pt(round(x, 4), round(y, 4));
    });
}

export function hangingDisplayPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const S = HANGING_DISPLAY;
    // Written as on Pacdora's file: x across the sheet from the front's left crease, y up from its foot.
    const P = (x: number, y: number) => pt(round(x, 4), round(-y, 4));
    const B = (p0: [number, number], c1: [number, number], c2: [number, number], p3: [number, number], n?: number) =>
        bezier(P(...p0), P(...c1), P(...c2), P(...p3), n);

    /* The corner relief between an end wall and a wall's dust flap: a little hook cut round the crease ends. */
    const relief = (y0: number, s: 1 | -1): Pt[] => [
        ...B([0, y0], [0.25, y0], [0.48, y0 + s * 0.15], [0.59, y0 + s * 0.37], 3),
        ...B([0.59, y0 + s * 0.37], [0.7, y0 + s * 0.6], [0.66, y0 + s * 0.87], [0.5, y0 + s * 1.07], 3),
    ];
    const hingeStart = 1.07;

    /* A wall's left dust flap, from its crease's start (s: 1 up the sheet, -1 down) to the wall's edge `far` from the front. */
    const dust = Math.min(S.dust, L / 2 - 2);
    const dustFlap = (y0: number, far: number, s: 1 | -1): Pt[] => {
        const y = (v: number) => y0 + s * v;
        const reach = 0.5 - dust;
        return [
            P(t, y(hingeStart)),
            P(t, y(far)),
            P(-5.5, y(far)),
            P(-8.5, y(far - 3)),
            P(-22.85 + (S.dust - dust), y(far - 6.31)),
            ...B([-22.85 + (S.dust - dust), y(far - 6.31)], [-25.57 + (S.dust - dust), y(far - 6.94)], [reach, y(far - 9.37)], [reach, y(far - 12.16)], 6),
            P(reach, y(4.5)),
            P(-3, y(3.5)),
            P(0.37, y(1.19)),
            ...B([0.37, y(1.19)], [0.42, y(1.15)], [0.46, y(1.11)], [t, y(hingeStart)], 2).slice(0, -1),
        ];
    };

    /* The top wall: its edge a board short of the back, which shuts onto it; the tab on that edge. */
    const topFar = W - t;
    const tabWidth = Math.min(S.tabWidth, D - 4 * S.tabRadius);
    const [tab0, tab1] = [(D - tabWidth) / 2, (D + tabWidth) / 2];
    const top: Panel = {
        id: 'top',
        name: 'Top Wall',
        polygon: [
            P(0, L),
            ...relief(L, 1),
            P(t, L + topFar),
            P(tab0, L + topFar),
            P(tab0, L + W),
            P(tab1, L + W),
            P(tab1, L + topFar),
            P(D - t, L + topFar),
            ...relief(L, 1).map((q) => pt(round(D - q.x, 4), q.y)).reverse(),
            P(D, L),
        ],
        hinge: hinge(P(0, L), P(D, L)),
        parentId: 'front',
        ...motion(...M.wall),
        side: 'outside',
    };
    const tabTop = L + W + S.tabHeight;
    const r = S.tabRadius;
    const [cx, cy] = [D / 2, L + W + S.holeCentre];
    const [half, slotR] = [S.slot / 2, S.slotHeight / 2];
    const hole: Pt[] = [
        ...arc(cx - half + slotR, -cy, slotR, Math.PI / 2, (3 * Math.PI) / 2, 12),
        // The bump: a round notch up into the tab, from the slot's top edge.
        ...arc(cx, -(cy + slotR), S.bump, -Math.PI, 0, 24),
        ...arc(cx + half - slotR, -cy, slotR, -Math.PI / 2, Math.PI / 2, 12),
    ].map((q) => pt(round(q.x, 4), round(q.y, 4)));
    const tab: Panel = {
        id: 'hang-tab',
        name: 'Hang Tab',
        polygon: [
            P(tab0, L + W),
            ...arc(tab0 + r, -(tabTop - r), r, Math.PI, (3 * Math.PI) / 2, 8),
            ...arc(tab1 - r, -(tabTop - r), r, (3 * Math.PI) / 2, 2 * Math.PI, 8),
            P(tab1, L + W),
        ],
        hinge: hinge(P(tab0, L + W), P(tab1, L + W)),
        parentId: 'top',
        ...motion(...M.tab),
        holes: [hole],
        side: 'outside',
    };

    /* The bottom wall, the back on it and the back's tuck. */
    const bottomFar = W - 0.6 * t;
    const bottom: Panel = {
        id: 'bottom',
        name: 'Bottom Wall',
        polygon: [
            P(D, 0),
            ...relief(0, -1).map((q) => pt(round(D - q.x, 4), q.y)),
            P(D - t, -bottomFar),
            P(D - t, -W),
            P(t, -W),
            P(t, -bottomFar),
            ...relief(0, -1).reverse(),
            P(0, 0),
        ],
        hinge: hinge(P(D, 0), P(0, 0)),
        parentId: 'front',
        ...motion(...M.wall),
        side: 'outside',
    };
    const backEnd = W + L;
    const back: Panel = {
        id: 'back',
        name: 'Back',
        polygon: [P(D - t, -W), P(D - t, -backEnd), P(t, -backEnd), P(t, -W)],
        hinge: hinge(P(D - t, -W), P(t, -W)),
        parentId: 'bottom',
        ...motion(...M.back),
        side: 'outside',
    };
    const taper = S.backTuck * Math.tan((S.backTuckAngle * Math.PI) / 180);
    const backTuck: Panel = {
        id: 'back-tuck',
        name: 'Back Tuck Flap',
        polygon: [P(D - t, -backEnd), P(D - t - taper, -(backEnd + S.backTuck)), P(t + taper, -(backEnd + S.backTuck)), P(t, -backEnd)],
        hinge: hinge(P(D - t, -backEnd), P(t, -backEnd)),
        parentId: 'back',
        foldAngle: 90,
        // It curls in with the back as that shuts, and goes in behind the top wall.
        foldFollow: 'tuck',
        stackLayer: 1,
        side: 'inside',
    };

    /* The left end wall, cut free of its tuck at each end (the locks), and the tuck. */
    const endDepth = W - 1.5 * t;
    const lock = S.lock;
    const lockCut = (y: number, s: 1 | -1): Pt[] => [P(-W, y + s * (lock - 0.5)), ...B([-W, y + s * (lock - 0.5)], [-W, y + s * (lock - 0.22)], [-W + 0.22, y + s * lock], [-W + 0.5, y + s * lock], 3)];
    const end: Panel = {
        id: 'end-left',
        name: 'Left End Wall',
        polygon: [
            P(0, 0),
            P(-W, 0),
            P(-W, t),
            ...lockCut(0, 1),
            P(-endDepth, lock),
            P(-endDepth, L - lock),
            ...lockCut(L, -1).reverse(),
            P(-W, L - t),
            P(-W, L),
            P(0, L),
        ],
        hinge: hinge(P(0, 0), P(0, L)),
        parentId: 'front',
        ...motion(...M.end),
        // The cut of each lock runs on a little past the crease, into the wall.
        slits: [
            { a: P(-endDepth, lock), b: P(-(W - 2.5 * t), lock) },
            { a: P(-endDepth, L - lock), b: P(-(W - 2.5 * t), L - lock) },
        ],
        side: 'outside',
    };
    const tuckOut = endDepth + S.endTuck;
    const tr = Math.min(S.endTuckRadius, (L - 2 * t) / 2 - 1, S.endTuck - 1);
    const endTuck: Panel = {
        id: 'end-left-tuck',
        name: 'Left End Tuck Flap',
        polygon: [
            P(-endDepth, lock),
            ...lockCut(0, 1).reverse(),
            P(-W, t),
            // Its corners: curves pulled to the square corner (quadratic), not quarter circles.
            P(-(tuckOut - tr), t),
            ...B([-(tuckOut - tr), t], [-(tuckOut - tr / 3), t], [-tuckOut, t + tr / 3], [-tuckOut, t + tr], 8),
            P(-tuckOut, L - t - tr),
            ...B([-tuckOut, L - t - tr], [-tuckOut, L - t - tr / 3], [-(tuckOut - tr / 3), L - t], [-(tuckOut - tr), L - t], 8),
            P(-W, L - t),
            ...lockCut(L, -1),
            P(-endDepth, L - lock),
        ],
        hinge: hinge(P(-endDepth, lock), P(-endDepth, L - lock)),
        parentId: 'end-left',
        ...motion(...M.endTuck),
        side: 'outside',
    };

    const dustTopLeft: Panel = {
        id: 'dust-top-left',
        name: 'Top Left Dust Flap',
        polygon: dustFlap(L, topFar, 1),
        hinge: hinge(P(t, L + hingeStart), P(t, L + topFar)),
        parentId: 'top',
        ...motion(...M.dust),
        side: 'inside',
    };
    const dustBottomLeft: Panel = {
        id: 'dust-bottom-left',
        name: 'Bottom Left Dust Flap',
        polygon: dustFlap(0, bottomFar, -1).reverse(),
        hinge: hinge(P(t, -bottomFar), P(t, -hingeStart)),
        parentId: 'bottom',
        ...motion(...M.dust),
        side: 'inside',
    };

    const left = [end, endTuck, dustTopLeft, dustBottomLeft];
    const flip = (q: Pt) => pt(round(D - q.x, 4), q.y);
    const seg = (s: { a: Pt; b: Pt }) => ({ a: flip(s.a), b: flip(s.b) });
    const right = (p: Panel): Panel => ({
        ...p,
        id: p.id.replace('left', 'right'),
        name: p.name.replace('Left', 'Right'),
        parentId: p.parentId!.replace('left', 'right'),
        polygon: p.polygon.map(flip).reverse(),
        hinge: p.hinge && { a: flip(p.hinge.b), b: flip(p.hinge.a) },
        ...(p.slits ? { slits: p.slits.map(seg) } : {}),
    });

    return [
        { id: 'front', name: 'Front', polygon: [P(0, 0), P(D, 0), P(D, L), P(0, L)], foldAngle: 0, side: 'outside' },
        top,
        tab,
        bottom,
        back,
        backTuck,
        ...left,
        ...left.map(right),
    ];
}

/** Inside and outside as Pacdora gives them, in boards. */
export function generateHangingDisplay(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const size = (l: number, w: number, d: number) => ({ length: round(L + l * t), width: round(W + w * t), depth: round(D + d * t) });
    const sizes = { inner: size(-1.2, -1.2, -3.2), knife: size(0, 0, 0), outer: size(0.8, 0.8, 0.8), foldOffset: round(t) };
    const panels = hangingDisplayPanels(params);
    const measured = hanging102660Profile(params);
    return measured ? measuredHangingDisplay(panels, measured, sizes) : buildDielineResult(panels, { sizes });
}
