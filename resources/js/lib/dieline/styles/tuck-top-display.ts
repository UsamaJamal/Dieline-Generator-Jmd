import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { measuredDisplay } from './display15130001';
import { resolveFlaps } from '../flaps';
import { pt, round } from '../geometry';
import { buildDielineResult } from '../result';
import { smoothAt } from './options';
import { dims, hinge } from './parts';
import { arc, mirrored } from './rigid-lid-base';

/**
 * Tuck top display box, laid out like Pacdora's (dieline 15130001, read off its 103 × 107 × 73 mm, 0.5 mm
 * sheet): a tray with double side walls, whose front swings down between them to show what is inside, and
 * a lid made into a tray of its own that shuts over the outside.
 *
 *                    (front flap) front (front flap)
 *    inner wall   side wall        [ base ]        side wall   inner wall
 *                    (back flap)   back  (back flap)
 *                    (lid side)    lid   (lid side)
 *                    (lid wing)  lid front (lid wing)
 *
 * The front is at the top of the sheet. Its flaps are cut to an oval about the crease below, so they slide
 * between the two layers of the side walls as it opens. Sizes are crease to crease, as on Pacdora.
 */

type Key = [time: number, angle: number];
/** A fold through these angles at these times (of the whole fold, 0..1); flat before, the last one after. */
function motion(...keys: Key[]): Pick<Panel, 'foldAngle' | 'foldStage' | 'foldCurve'> {
    const [from, to] = [keys[0][0], keys[keys.length - 1][0]];
    return {
        foldAngle: keys[keys.length - 1][1],
        foldStage: [from, to],
        ...(keys.length > 2 ? { foldCurve: keys.slice(1, -1).map(([time, angle]) => ({ at: smoothAt(from, to, time), angle })) } : {}),
    };
}

/**
 * The order of Pacdora's 3D: the lid is made into a tray; the flaps and the side walls come up, the back
 * and the front; the inner walls roll in; the front goes down and up again, and the lid shuts over it.
 */
export const TUCK_TOP_DISPLAY_MOTION = {
    lidFront: [[0, 0], [0.07, 90]],
    wing: [[0.03, 0], [0.1, 90]],
    lidSide: [[0.1, 0], [0.22, 90]],
    flap: [[0.2, 0], [0.32, 90]],
    side: [[0.31, 0], [0.44, 90]],
    back: [[0.44, 0], [0.58, 90]],
    front: [[0.47, 0], [0.6, 90], [0.73, 90], [0.8, 15], [0.84, 15], [0.91, 90]],
    lid: [[0.5, 0], [0.6, -40], [0.72, -20], [0.79, 0], [0.85, 45], [0.91, 45], [1, 90]],
} satisfies Record<string, Key[]>;
const M = TUCK_TOP_DISPLAY_MOTION;

/** When the inner walls roll in. On most boxes the two together are longer than the box: the second then starts this much later. */
export const ROLL_STAGE: [number, number] = [0.59, 0.72];
const ROLL_LAG = 0.045;

/**
 * An inner wall rolling in. It is as long as the wall is high, so its tab only gets to the slot with the
 * edge still nearly upright: it comes down along the wall first (the two angles then make 180°) and the
 * edge lies down after, taking it with it. 'early', on a box higher than it is long, where it could not
 * turn inside: it is rolled most of the way before its side wall comes up.
 */
function roll(when: 'both' | 'first' | 'second' | 'early') {
    const from = ROLL_STAGE[0] + (when === 'second' ? ROLL_LAG : 0);
    const to = ROLL_STAGE[1] - (when === 'first' ? ROLL_LAG : 0);
    const down = to - 0.02;
    const before: Key[] = when === 'early' ? [[0.2, 0], [0.31, 1], [from, 1]] : [[from, 0]];
    const keys = (most: number, lying: number): Key[] => [...before.map(([time, part]): Key => [time, part * most]), [down, lying], [to, 90]];
    return { edge: motion(...keys(10, 20)), inner: motion(...keys(155, 160)) };
}

export function tuckTopDisplayPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);

    // The front and the back stand just inside the side walls, which reach a little past their creases.
    const inset = 0.6 * t;
    const past = 0.2 * t;
    const [top, foot] = [past, W - past];
    const backEnd = foot + D + t;
    // The lid goes over the outside: wider than the base, and a board longer.
    const over = 2 * t;
    const [lidLeft, frontLeft] = [-over, -over + inset];
    const lidEnd = backEnd + W + t;
    const lidFoot = lidEnd + f.lidFlap;

    /* The side wall, its edge over the top (bent there twice, without a crease line) and the inner wall. */
    const reachIn = D + 8 * t;
    const [rollLeft, rollRight] = reachIn > L * 0.95 ? [roll('early'), roll('early')] : 2 * reachIn > L ? [roll('first'), roll('second')] : [roll('both'), roll('both')];
    const tabLength = f.lockLength;
    const [tab0, tab1] = [(W - tabLength) / 2, (W + tabLength) / 2];
    const rim = -D - 3 * t;
    const end = -D - D - 1.5 * t;
    const side: Panel = {
        id: 'side-left',
        name: 'Left Side',
        // The slot is cut a little into the base: that strip of it stays on the wall.
        polygon: [pt(0, -past), pt(0, tab0), pt(3 * t, tab0 + t), pt(3 * t, tab1 - t), pt(0, tab1), pt(0, W + past), pt(-D, W + past), pt(-D, -past)],
        hinge: hinge(pt(0, -past), pt(0, W + past)),
        hingeGaps: [hinge(pt(0, tab0), pt(0, tab1))],
        parentId: 'base',
        ...motion(...M.side),
        side: 'outside',
    };
    const edge: Panel = {
        id: 'side-left-edge',
        name: 'Left Side Edge',
        polygon: [pt(-D, -past), pt(-D, W + past), pt(rim, W + past - t), pt(rim, t - past)],
        hinge: hinge(pt(-D, -past), pt(-D, W + past)),
        parentId: 'side-left',
        ...rollLeft.edge,
        side: 'outside',
    };
    const inner: Panel = {
        id: 'side-left-inner',
        name: 'Left Inner Wall',
        polygon: [
            pt(rim, t - past),
            pt(rim, W + past - t),
            pt(end, W + past - t),
            pt(end, tab1),
            pt(end - 4.5 * t, tab1 - t),
            pt(end - 4.5 * t, tab0 + t),
            pt(end, tab0),
            pt(end, t - past),
        ],
        hinge: hinge(pt(rim, t - past), pt(rim, W + past - t)),
        hingeKind: 'bend',
        parentId: 'side-left-edge',
        ...rollLeft.inner,
        // Its tab goes into the slot.
        stackLayer: 1,
        side: 'inside',
    };

    /* The front's flap: a quarter of an oval, a round corner, and straight along the floor. */
    const frontTop = top - (D - t);
    const reach = f.cornerFlap;
    const r = f.cornerRadius;
    const centre = -past - r;
    const high = centre - (frontTop + 2 * t);
    const STEPS = 48;
    const oval = Array.from({ length: STEPS + 1 }, (_, i) => {
        const a = (i / STEPS) * (Math.PI / 2);
        return pt(round(inset - reach * Math.sin(a), 4), round(centre - high * Math.cos(a), 4));
    });
    // Between the side wall's two layers.
    const between = { ...motion(...M.flap), stackLayer: 1, side: 'inside' as const };
    const frontFlap: Panel = {
        id: 'front-flap-left',
        name: 'Front Left Flap',
        polygon: [...oval, ...arc(inset - reach + r, centre, r, Math.PI, Math.PI / 2, 12).slice(1), pt(0, -past), pt(inset, top)],
        hinge: hinge(pt(inset, frontTop + 2 * t), pt(inset, top)),
        parentId: 'front',
        ...between,
    };
    const backFlap: Panel = {
        id: 'back-flap-left',
        name: 'Back Left Flap',
        polygon: [pt(inset, foot), pt(0, W + past), pt(inset - f.backFlap, W + past), pt(inset - f.backFlap, backEnd), pt(inset, backEnd)],
        hinge: hinge(pt(inset, foot), pt(inset, backEnd)),
        parentId: 'back',
        ...between,
    };

    /* The lid's sides, glued over the wings of its front. */
    const lidOut = lidLeft - f.lidFlap;
    const lidSide: Panel = {
        id: 'lid-side-left',
        name: 'Lid Left Side',
        polygon: [pt(lidLeft, backEnd), pt(lidOut, backEnd), pt(lidOut, lidEnd + past * 2), pt(lidLeft, lidEnd + past * 2)],
        hinge: hinge(pt(lidLeft, backEnd), pt(lidLeft, lidEnd + past * 2)),
        parentId: 'lid',
        ...motion(...M.lidSide),
        stackLayer: 0,
        side: 'outside',
    };
    const wing: Panel = {
        id: 'lid-wing-left',
        name: 'Lid Front Left Flap',
        polygon: [pt(frontLeft, lidEnd), pt(lidLeft, lidEnd + past * 2), pt(lidOut, lidEnd + past * 2), pt(lidOut, lidFoot), pt(frontLeft, lidFoot)],
        hinge: hinge(pt(frontLeft, lidEnd), pt(frontLeft, lidFoot)),
        parentId: 'lid-front',
        ...motion(...M.wing),
        // Just in the room between the lid's side and the side wall.
        stackLayer: 0.4,
        side: 'inside',
    };

    const slotEdge = (x: number, s: 1 | -1): Pt[] => [pt(x, tab0), pt(x + s * 3 * t, tab0 + t), pt(x + s * 3 * t, tab1 - t), pt(x, tab1)];
    const thumb = f.thumbRadius;
    const root = { foldAngle: 0, side: 'outside' as const };
    const left = [side, edge, inner, frontFlap, backFlap, lidSide, wing];
    const right = (v: string) => v.replace('left', 'right').replace('Left', 'Right');
    return [
        {
            id: 'base',
            name: 'Base',
            polygon: [pt(0, -past), pt(inset, top), pt(L - inset, top), pt(L, -past), ...slotEdge(L, -1), pt(L, W + past), pt(L - inset, foot), pt(inset, foot), pt(0, W + past), ...slotEdge(0, 1).reverse()],
            ...root,
        },
        {
            id: 'front',
            name: 'Front',
            polygon: [pt(inset, top), pt(inset, frontTop), pt(L - inset, frontTop), pt(L - inset, top)],
            hinge: hinge(pt(inset, top), pt(L - inset, top)),
            parentId: 'base',
            ...motion(...M.front),
            side: 'outside',
        },
        {
            id: 'back',
            name: 'Back',
            polygon: [pt(inset, foot), pt(L - inset, foot), pt(L - inset, backEnd), pt(inset, backEnd)],
            hinge: hinge(pt(inset, foot), pt(L - inset, foot)),
            parentId: 'base',
            ...motion(...M.back),
            side: 'outside',
        },
        {
            id: 'lid',
            name: 'Lid',
            polygon: [pt(lidLeft, backEnd), pt(L - lidLeft, backEnd), pt(L - lidLeft, lidEnd + past * 2), pt(L - frontLeft, lidEnd), pt(frontLeft, lidEnd), pt(lidLeft, lidEnd + past * 2)],
            hinge: hinge(pt(inset, backEnd), pt(L - inset, backEnd)),
            parentId: 'back',
            ...motion(...M.lid),
            side: 'outside',
        },
        {
            id: 'lid-front',
            name: 'Lid Front',
            polygon: [pt(frontLeft, lidEnd), pt(L - frontLeft, lidEnd), pt(L - frontLeft, lidFoot), ...arc(L / 2, lidFoot, thumb, 0, -Math.PI, 24), pt(frontLeft, lidFoot)],
            hinge: hinge(pt(frontLeft, lidEnd), pt(L - frontLeft, lidEnd)),
            parentId: 'lid',
            ...motion(...M.lidFront),
            side: 'outside',
        },
        ...left,
        ...left.map((p) => ({
            ...mirrored(p, right(p.id), right(p.name), right(p.parentId!), L / 2, null),
            ...(p === edge ? rollRight.edge : p === inner ? rollRight.inner : {}),
        })),
    ];
}

/** Inside and outside as Pacdora gives them, in boards: the inner walls take from the length, the lid adds to it. */
export function generateTuckTopDisplay(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const size = (length: number, other: number) => ({ length: round(L + length * t), width: round(W + other * t), depth: round(D + other * t) });
    const panels = tuckTopDisplayPanels(params);
    const sizes = { inner: size(-7.2, -1.2), knife: size(0, 0), outer: size(4.8, 1.8), foldOffset: round(t) };
    return measuredDisplay(params, panels, sizes) ?? buildDielineResult(panels, {
        bleed: resolveFlaps(params).bleed,
        tidyBleed: params.flapSizes?.bleed !== undefined,
        sizes,
    });
}
