import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { arcPoints, pt } from '../geometry';
import { buildDielineResult } from '../result';
import { smoothAt } from './options';
import { dims, fillet, hinge } from './parts';

/**
 * Popcorn box, laid out like Pacdora's (dieline 112910, read off its 64 × 64 × 106 mm, 0.5 mm
 * sheet): an open-topped tub, narrower at the foot, with a snap lock bottom that needs no glue.
 *
 *   [glue][left][front][right][back]     the walls fan out: each is turned twice the lean
 *          left  front  right  back      bottom flaps: side, notch, side, tongue
 *
 * `length` × `width` is the foot (front × side); `depth` is the height of a wall along its slope.
 * All four walls lean out by the same angle, so neighbours share a crease of one length and the
 * foot stays level whatever the size.
 */
const REF = { height: 106, taper: 6.5 } as const;

/** How far each wall widens on either side, per mm of its height: 6.5 mm over 106. */
const TAPER = REF.taper / REF.height;

/** How far the walls lean out from upright (degrees). */
export const POPCORN_LEAN_DEG = (Math.asin(TAPER) * 180) / Math.PI;

/** Fold from one leaning wall to the next, and from a wall to the level foot (degrees). */
const WALL_FOLD = (Math.acos(TAPER * TAPER) * 180) / Math.PI;
const FOOT_FOLD = 90 - POPCORN_LEAN_DEG;

/** Glue flap: width (mm) and the taper of its ends (degrees). */
const GLUE = 16;
const GLUE_ANGLE = 15;

const RAD = Math.PI / 180;

/** Sizes of the snap lock bottom (mm), each flap measured out from its own crease. */
function bottomSizes(L: number, W: number, t: number) {
    /** Clearance between flaps that pass each other; 0.5 mm on the reference. */
    const gap = Math.max(0.5, t);
    const half = W / 2;
    // The front and back flaps reach 3/4 of the way across; the tongue (the last quarter of the
    // back one) goes in through the notch in the front one.
    const reach = (3 * W) / 4;
    const notch = L / 4 - gap / 2; // half the notch's width
    const tongue = L / 4 - gap; // half the tongue's
    // The side flaps reach the middle. Their rounded tabs start at the notch's edge, so they go in
    // through it too; on a box too long for that they are half the width deep and have no tabs.
    const notchEdge = L / 2 - notch;
    const through = Math.min(L / 2, reach) - L / 4 >= 0.15 * W;
    const side = (through ? Math.min(L / 2, reach) : half) + gap / 2;
    const shoulder = through ? notchEdge : side / 2;
    const sideRound = Math.min(6, (side - shoulder) * 0.45, W * 0.12);
    const tongueRound = Math.min(5, (reach - half) * 0.45, tongue * 0.45);
    return { L, W, gap, half, reach, notch, tongue, side, notchEdge, through, shoulder, sideRound, tongueRound };
}
type BottomSizes = ReturnType<typeof bottomSizes>;

/**
 * The open / close animation in six equal steps. Both side walls come round (the glue flap with
 * them) and the back closes the tub onto the glue flap. Then the bottom closes just as a snap lock
 * carton's does (SNAP_LOCK_MOTION in options.ts): the notched front flap goes in past level and
 * stays, the two side flaps go in over it with their tabs in its notch and stay, the back flap with
 * its tongue goes over them, and all four swing back down flat together, which locks the tongue
 * and the side tabs behind the front flap.
 */
const STEP = 1 / 6;
/** How far past level the front flap is pushed in (degrees), less where the side flaps could not follow it. */
const PUSH = 15;
const pushOf = (b: BottomSizes) => (b.through ? Math.min(PUSH, Math.asin((0.52 * b.notchEdge) / b.half) / RAD) : PUSH);

/**
 * How far past level the side and back flaps stand when the front one stands at `front` degrees:
 * the side flaps lie against its outside with their tabs at the edge of its notch, and the back
 * flap over the bottom of the notch, so flat flaps hinged on four sides do not cut through each
 * other on the way back.
 */
function lockedAngles(front: number, b: BottomSizes) {
    const sin = Math.sin(front * RAD);
    const side = b.through
        ? Math.atan(((0.98 * b.half) / b.notchEdge) * sin) / RAD
        : Math.atan(((0.97 * b.half) / b.side) * Math.tan(front * RAD)) / RAD;
    const overNotch = Math.atan2(b.half * sin, b.W - b.half * Math.cos(front * RAD)) / RAD;
    return { front, side, back: (front + overNotch) / 2 };
}

type Motion = Pick<Panel, 'foldAngle' | 'foldStage' | 'foldCurve' | 'foldCurveEase' | 'stackFade'>;

/** A bottom flap pushed in from step `n` to the next, held there, then swung back level with the others. */
function push(flap: 'front' | 'side' | 'back', n: number, b: BottomSizes): Motion {
    // The walls lean in to the foot, so a flap still waiting hangs out a little, clear of the ones before it.
    const start = flap === 'front' ? n : n - 1;
    const at = (step: number) => smoothAt(start * STEP, 1, step * STEP);
    const smooth = (t: number) => t * t * (3 - 2 * t);
    // The side flaps come in ever faster, so their tabs snap into the notch.
    const ease = flap === 'side' ? (t: number) => t * t : smooth;
    const steps = Array.from({ length: 9 }, (_, i) => i / 8);
    const hang = { front: 0, side: -1, back: -2 }[flap] * POPCORN_LEAN_DEG;
    const pushed = pushOf(b);
    const locked = (front: number) => FOOT_FOLD + lockedAngles(front, b)[flap];
    return {
        foldAngle: FOOT_FOLD,
        foldStage: [start * STEP, 1],
        foldCurve: [
            ...(flap === 'front' ? [] : [{ at: at(n - 0.6), angle: hang }]),
            ...steps.slice(flap === 'front' ? 1 : 0).map((i) => ({ at: at(n + i), angle: hang + (locked(pushed) - hang) * ease(i) })),
            ...steps.slice(flap === 'back' ? 1 : 0).map((i) => ({ at: at(5 + i), angle: locked(pushed * (1 - smooth(i))) })),
        ],
        foldCurveEase: 'linear',
        stackFade: [at(5.4), at(5.9)],
    };
}

/**
 * The end of a bottom flap that goes in through the notch. One piece of board with its flap: a
 * panel of its own only so that, locked, it can lie inside the front flap while its flap is outside.
 */
const TAB: Motion & Pick<Panel, 'hingeKind'> = { hingeKind: 'bend', foldAngle: 0, foldStage: [5.4 * STEP, 5.9 * STEP], stackFade: [0, 1] };
/**
 * The side tabs go through the notch straight in line with their flaps, never bent: as the flaps
 * come home they move to the inside of the front flap (their `stackLayer`) and stay there.
 */
const SIDE_TAB: typeof TAB = { ...TAB, foldStage: [3.8 * STEP, 3.92 * STEP] };

export function popcornPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const taper = D * TAPER;
    const b = bottomSizes(L, W, t);
    const { gap, half, reach, notch, tongue } = b;

    /** Each wall has its own frame: u along its bottom crease, v down into its bottom flap. */
    type Frame = (u: number, v: number) => Pt;
    const turn = 2 * Math.atan(TAPER);
    const frame = (origin: Pt, angle: number): Frame => {
        const [c, s] = [Math.cos(angle), Math.sin(angle)];
        return (u, v) => pt(origin.x + u * c - v * s, origin.y + u * s + v * c);
    };
    const front = frame(pt(0, 0), 0);
    const right = frame(front(L, 0), turn);
    const back = frame(right(W, 0), 2 * turn);
    const left = frame(pt(-W * Math.cos(turn), W * Math.sin(turn)), -turn);

    const wall = (at: Frame, size: number): Pt[] => [at(-taper, -D), at(size + taper, -D), at(size, 0), at(0, 0)];

    /** A side flap and its rounded tab, `s` measured from the front: sloped there, straight at the back. */
    const sideFlap = (place: (s: number, v: number) => Pt): Pt[] =>
        [pt(W, 0), pt(W, b.side), pt(half, b.side), pt(half, b.shoulder), pt(0, 0)].map((q) => place(q.x, q.y));
    const sideTab = (place: (s: number, v: number) => Pt): Pt[] =>
        [
            ...arcPoints(pt(half, b.side - b.sideRound), b.sideRound, Math.PI / 2, Math.PI, 8),
            ...arcPoints(pt(half, b.shoulder + b.sideRound), b.sideRound, Math.PI, 1.5 * Math.PI, 8),
        ].map((q) => place(q.x, q.y));
    const onLeft = (s: number, v: number) => left(W - s, v);
    const onRight = (s: number, v: number) => right(s, v);

    const tongueEnd = [pt(L / 2 + tongue, half), pt(L / 2 + tongue, reach), pt(L / 2 - tongue, reach), pt(L / 2 - tongue, half)];
    const tip = fillet(fillet(tongueEnd, 2, b.tongueRound, 8), 1, b.tongueRound, 8);

    const glueEnd = GLUE * Math.tan((GLUE_ANGLE * Math.PI) / 180);
    const glueWidth = Math.min(GLUE, W * 0.4);
    // The glue flap's own frame: along the left wall's free edge, from the foot up.
    const slant = Math.hypot(taper, D);
    const edge = (along: number, out: number): Pt => left((-taper * along - D * out) / slant, (-D * along + taper * out) / slant);
    const ends = Math.min((glueEnd * glueWidth) / GLUE, slant / 4);

    const sides: [number, number] = [0, STEP];
    return [
        { id: 'front', name: 'Front', polygon: wall(front, L), foldAngle: 0, side: 'outside' },
        {
            id: 'side-left',
            name: 'Side Left',
            polygon: wall(left, W),
            hinge: hinge(left(W, 0), left(W + taper, -D)),
            parentId: 'front',
            foldAngle: WALL_FOLD,
            foldStage: sides,
            side: 'outside',
        },
        {
            id: 'side-right',
            name: 'Side Right',
            polygon: wall(right, W),
            hinge: hinge(right(0, 0), right(-taper, -D)),
            parentId: 'front',
            foldAngle: WALL_FOLD,
            foldStage: sides,
            side: 'outside',
        },
        {
            id: 'back',
            name: 'Back',
            polygon: wall(back, L),
            hinge: hinge(back(0, 0), back(-taper, -D)),
            parentId: 'side-right',
            foldAngle: WALL_FOLD,
            foldStage: [STEP, 2 * STEP],
            side: 'outside',
        },
        {
            id: 'glue',
            name: 'Glue Flap',
            polygon: [edge(0, 0), edge(ends, glueWidth), edge(slant - ends, glueWidth), edge(slant, 0)],
            hinge: hinge(edge(0, 0), edge(slant, 0)),
            parentId: 'side-left',
            foldAngle: WALL_FOLD,
            foldStage: sides,
            side: 'inside',
        },
        {
            id: 'bottom-front',
            name: 'Bottom Flap Front (notch)',
            polygon: [
                pt(0, 0),
                pt(L, 0),
                pt(L - gap, gap),
                pt(L - gap, reach),
                pt(L / 2 + notch, reach),
                pt(L / 2 + notch, half),
                pt(L / 2 - notch, half),
                pt(L / 2 - notch, reach),
                pt(gap, reach),
                pt(gap, gap),
            ].map((q) => front(q.x, q.y)),
            hinge: hinge(front(0, 0), front(L, 0)),
            parentId: 'front',
            ...push('front', 2, b),
            stackLayer: 2,
            side: 'outside',
        },
        {
            id: 'bottom-left',
            name: 'Bottom Flap Left',
            polygon: sideFlap(onLeft),
            hinge: hinge(left(0, 0), left(W, 0)),
            parentId: 'side-left',
            ...push('side', 3, b),
            stackLayer: 1,
            side: 'inside',
        },
        ...(b.through
            ? [
                  {
                      id: 'bottom-left-tab',
                      name: 'Bottom Flap Left Tab',
                      polygon: sideTab(onLeft),
                      hinge: hinge(onLeft(half, b.shoulder), onLeft(half, b.side)),
                      parentId: 'bottom-left',
                      faceOf: 'bottom-left',
                      ...SIDE_TAB,
                      stackLayer: 4,
                      side: 'inside' as const,
                  },
              ]
            : []),
        {
            id: 'bottom-right',
            name: 'Bottom Flap Right',
            polygon: sideFlap(onRight),
            hinge: hinge(right(0, 0), right(W, 0)),
            parentId: 'side-right',
            // The two side flaps overlap by the clearance where they meet: one lies on the other.
            ...push('side', 3, b),
            stackLayer: 1.5,
            side: 'inside',
        },
        ...(b.through
            ? [
                  {
                      id: 'bottom-right-tab',
                      name: 'Bottom Flap Right Tab',
                      polygon: sideTab(onRight),
                      hinge: hinge(onRight(half, b.shoulder), onRight(half, b.side)),
                      parentId: 'bottom-right',
                      faceOf: 'bottom-right',
                      ...SIDE_TAB,
                      stackLayer: 4.5,
                      side: 'inside' as const,
                  },
              ]
            : []),
        {
            id: 'bottom-back',
            name: 'Bottom Flap Back (tongue)',
            polygon: [pt(0, 0), pt(L, 0), pt(L / 2 + tongue, half), pt(L / 2 - tongue, half)].map((q) => back(q.x, q.y)),
            hinge: hinge(back(0, 0), back(L, 0)),
            parentId: 'back',
            ...push('back', 4, b),
            stackLayer: 0,
            side: 'outside',
        },
        {
            id: 'bottom-back-tab',
            name: 'Bottom Flap Back Tongue',
            polygon: tip.map((q) => back(q.x, q.y)),
            hinge: hinge(back(L / 2 - tongue, half), back(L / 2 + tongue, half)),
            parentId: 'bottom-back',
            faceOf: 'bottom-back',
            ...TAB,
            stackLayer: 3,
            side: 'outside',
        },
    ];
}

export function generatePopcorn(params: BoxParams): DielineResult {
    return buildDielineResult(popcornPanels(params));
}
