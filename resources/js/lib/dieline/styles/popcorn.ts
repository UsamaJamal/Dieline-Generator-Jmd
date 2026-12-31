import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { popcornHasTabs, popcornProfile } from '../flapSpecs';
import { resolveFlaps, type Flaps } from '../flaps';
import { arcPoints, polygonToPath, pt } from '../geometry';
import profiles from '../reference/popcorn-112910-editor.json';
import { buildDielineResult } from '../result';
import { svgPathToPolylines } from '../svgPath';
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
 * Unless the opening is set, all four walls lean out by the same angle. The side walls are as high
 * along their slope as it takes for neighbours to share a crease of one length and the foot to stay
 * level, whatever the opening.
 */

const RAD = Math.PI / 180;

/** Sizes of the snap lock bottom (mm), each flap measured out from its own crease. */
function bottomSizes(L: number, W: number, t: number, flaps: Flaps, profile: ReturnType<typeof popcornProfile>) {
    /** Clearance between flaps that pass each other; 0.5 mm on the reference. */
    const gap = profile?.gap ?? Math.max(0.5, t);
    const half = W / 2;
    // The front and back flaps reach 3/4 of the way across; the tongue (the last quarter of the
    // back one) goes in through the notch in the front one, which can be set deeper or shallower.
    const reach = half + flaps.notchDepth;
    const notch = L / 4 - gap / 2; // half the notch's width
    const tongue = L / 4 - (profile?.tongueGap ?? gap); // half the tongue's
    // The side flaps reach the middle. Their rounded tabs start at the notch's edge, so they go in
    // through it too; on a box too long for that they are half the width deep and have no tabs.
    const notchEdge = L / 2 - notch;
    const through = popcornHasTabs(L, W);
    const side = (through ? Math.min(L / 2, half + W / 4) : half) + gap / 2 - (profile?.sideTrim ?? 0);
    const shoulder = through ? side - flaps.sideTab : side / 2;
    const { sideTabReach: tabReach, sideTabRadius: tabRound, tongueRadius: tongueRound } = flaps;
    return { L, W, gap, half, reach, notch, tongue, side, notchEdge, through, shoulder, tabReach, tabRound, tongueRound };
}
/** What the closing motion goes by: box width, the flaps' middle, where the notch starts, how deep the side flaps are. */
type LockSizes = Pick<ReturnType<typeof bottomSizes>, 'W' | 'half' | 'notchEdge' | 'side' | 'through'>;

/**
 * The open / close animation in six equal steps. Both side walls come round (the glue flap with
 * them) and the back closes the tub onto the glue flap. Then the bottom closes just as a snap lock
 * carton's does (SNAP_LOCK_MOTION in options.ts): the notched front flap goes in past level and
 * stays, the two side flaps go in over it with their tabs in its notch and stay, the back flap with
 * its tongue goes over them, and all four swing back down flat together, which locks the tongue
 * and the side tabs behind the front flap.
 */
const POPCORN_STEP = 1 / 6;
/** How far past level the front flap is pushed in (degrees), less where the side flaps could not follow it. */
const PUSH = 15;
const pushOf = (b: LockSizes) => (b.through ? Math.min(PUSH, Math.asin((0.52 * b.notchEdge) / b.half) / RAD) : PUSH);

/**
 * How far past level the side and back flaps stand when the front one stands at `front` degrees:
 * the side flaps lie against its outside with their tabs at the edge of its notch, and the back
 * flap over the bottom of the notch, so flat flaps hinged on four sides do not cut through each
 * other on the way back.
 */
function lockedAngles(front: number, b: LockSizes) {
    const sin = Math.sin(front * RAD);
    const side = b.through
        ? Math.atan(((0.98 * b.half) / b.notchEdge) * sin) / RAD
        : Math.atan(((0.97 * b.half) / b.side) * Math.tan(front * RAD)) / RAD;
    const overNotch = Math.atan2(b.half * sin, b.W - b.half * Math.cos(front * RAD)) / RAD;
    return { front, side, back: (front + overNotch) / 2 };
}

type Motion = Pick<Panel, 'foldAngle' | 'foldStage' | 'foldCurve' | 'foldCurveEase' | 'stackFade'>;

/**
 * A bottom flap pushed in from step `n` to the next, held there, then swung back level with the
 * others. `lean` is how far (degrees) its wall leans out; `STEP` how long a step takes (six of them).
 */
function push(flap: 'front' | 'side' | 'back', n: number, b: LockSizes, lean: number, STEP = POPCORN_STEP): Motion {
    const footFold = 90 - lean;
    // The walls lean in to the foot, so a flap still waiting hangs out a little, clear of the ones before it.
    const start = flap === 'front' ? n : n - 1;
    const shut = 6 * STEP;
    const at = (step: number) => smoothAt(start * STEP, shut, step * STEP);
    const smooth = (t: number) => t * t * (3 - 2 * t);
    // The side flaps come in ever faster, so their tabs snap into the notch.
    const ease = flap === 'side' ? (t: number) => t * t : smooth;
    const steps = Array.from({ length: 9 }, (_, i) => i / 8);
    const hang = { front: 0, side: -1, back: -2 }[flap] * lean;
    const pushed = pushOf(b);
    const locked = (front: number) => footFold + lockedAngles(front, b)[flap];
    return {
        foldAngle: footFold,
        foldStage: [start * STEP, shut],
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
const tabMotion = (STEP = POPCORN_STEP): Motion & Pick<Panel, 'hingeKind'> => ({
    hingeKind: 'bend',
    foldAngle: 0,
    foldStage: [5.4 * STEP, 5.9 * STEP],
    stackFade: [0, 1],
});
/**
 * The side tabs go through the notch straight in line with their flaps, never bent: as the flaps
 * come home they move to the inside of the front flap (their `stackLayer`) and stay there.
 */
const sideTabMotion = (STEP = POPCORN_STEP): ReturnType<typeof tabMotion> => ({ ...tabMotion(STEP), foldStage: [3.8 * STEP, 3.92 * STEP] });

/**
 * The same closing for another carton with upright walls and such a bottom: its walls take the
 * first two steps, the bottom the next four, each `step` of the whole animation long.
 */
export const snapLockMotion = (b: LockSizes, step: number) => ({
    /** The flap with the notch goes in first, then the side flaps, then the one with the tongue. */
    flap: (kind: 'notch' | 'side' | 'tongue') => push(({ notch: 'front', side: 'side', tongue: 'back' } as const)[kind], { notch: 2, side: 3, tongue: 4 }[kind], b, 0, step),
    tongue: tabMotion(step),
    sideTab: sideTabMotion(step),
});

export function popcornPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const flaps = resolveFlaps(params);
    /** How much wider the front and the side walls are at the top, on either side. */
    const widen = { front: (flaps.topFront - L) / 2, side: (flaps.topSide - W) / 2 };
    /** Height along the slope: `depth` is the front's, the side walls' follows from the shared crease. */
    const high = { front: D, side: Math.sqrt(D * D - widen.side * widen.side + widen.front * widen.front) };
    const lean = { front: Math.asin(widen.side / D) / RAD, side: Math.asin(widen.front / high.side) / RAD };
    const wallFold = Math.acos((widen.side / D) * (widen.front / high.side)) / RAD;
    const profile = popcornProfile(params);
    const b = bottomSizes(L, W, t, flaps, profile);
    const { gap, half, reach, notch, tongue } = b;

    /** Each wall has its own frame: u along its bottom crease, v down into its bottom flap. */
    type Frame = (u: number, v: number) => Pt;
    const turn = Math.atan(widen.front / D) + Math.atan(widen.side / high.side);
    const frame = (origin: Pt, angle: number): Frame => {
        const [c, s] = [Math.cos(angle), Math.sin(angle)];
        return (u, v) => pt(origin.x + u * c - v * s, origin.y + u * s + v * c);
    };
    const front = frame(pt(0, 0), 0);
    const right = frame(front(L, 0), turn);
    const back = frame(right(W, 0), 2 * turn);
    const left = frame(pt(-W * Math.cos(turn), W * Math.sin(turn)), -turn);

    const wall = (at: Frame, size: number, kind: 'front' | 'side'): Pt[] => [
        ...[at(-widen[kind], -high[kind]), at(size + widen[kind], -high[kind])],
        ...[at(size, 0), at(0, 0)],
    ];

    /** A side flap and its rounded tab, `s` measured from the front: sloped there, straight at the back. */
    const sideFlap = (place: (s: number, v: number) => Pt): Pt[] =>
        [pt(W, 0), pt(W, b.side), pt(half, b.side), pt(half, b.shoulder), pt(0, 0)].map((q) => place(q.x, q.y));
    /** Straight part of the tab's sides, before its rounds. */
    const flat = b.tabReach - b.tabRound;
    const segments = profile ? 32 : 8;
    const sideTab = (place: (s: number, v: number) => Pt): Pt[] =>
        [
            ...(flat > 0.01 ? [pt(half, b.side)] : []),
            ...arcPoints(pt(half - flat, b.side - b.tabRound), b.tabRound, Math.PI / 2, Math.PI, segments),
            ...arcPoints(pt(half - flat, b.shoulder + b.tabRound), b.tabRound, Math.PI, 1.5 * Math.PI, segments),
            ...(flat > 0.01 ? [pt(half, b.shoulder)] : []),
        ].map((q) => place(q.x, q.y));
    const onLeft = (s: number, v: number) => left(W - s, v);
    const onRight = (s: number, v: number) => right(s, v);

    const tongueEnd = [pt(L / 2 + tongue, half), pt(L / 2 + tongue, reach), pt(L / 2 - tongue, reach), pt(L / 2 - tongue, half)];
    const tip = fillet(fillet(tongueEnd, 2, b.tongueRound, segments), 1, b.tongueRound, segments);

    // The glue flap's own frame: along the left wall's free edge, from the foot up.
    const [taper, rise] = [widen.side, high.side];
    const slant = Math.hypot(taper, rise);
    const edge = (along: number, out: number): Pt => left((-taper * along - rise * out) / slant, (-rise * along + taper * out) / slant);
    const glueWidth = flaps.glue;
    const ends = glueWidth * Math.tan(flaps.glueAngle * RAD);

    const STEP = POPCORN_STEP;
    const sides: [number, number] = [0, STEP];
    return [
        { id: 'front', name: 'Front', polygon: wall(front, L, 'front'), foldAngle: 0, lean: lean.front, side: 'outside' },
        {
            id: 'side-left',
            name: 'Side Left',
            polygon: wall(left, W, 'side'),
            hinge: hinge(left(W, 0), left(W + taper, -rise)),
            parentId: 'front',
            foldAngle: wallFold,
            foldStage: sides,
            side: 'outside',
        },
        {
            id: 'side-right',
            name: 'Side Right',
            polygon: wall(right, W, 'side'),
            hinge: hinge(right(0, 0), right(-taper, -rise)),
            parentId: 'front',
            foldAngle: wallFold,
            foldStage: sides,
            side: 'outside',
        },
        {
            id: 'back',
            name: 'Back',
            polygon: wall(back, L, 'front'),
            hinge: hinge(back(0, 0), back(-widen.front, -D)),
            parentId: 'side-right',
            foldAngle: wallFold,
            foldStage: [STEP, 2 * STEP],
            side: 'outside',
        },
        {
            id: 'glue',
            name: 'Glue Flap',
            polygon: [edge(0, 0), edge(ends, glueWidth), edge(slant - ends, glueWidth), edge(slant, 0)],
            hinge: hinge(edge(0, 0), edge(slant, 0)),
            parentId: 'side-left',
            foldAngle: wallFold,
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
            ...push('front', 2, b, lean.front),
            stackLayer: 2,
            side: 'outside',
        },
        {
            id: 'bottom-left',
            name: 'Bottom Flap Left',
            polygon: sideFlap(onLeft),
            hinge: hinge(left(0, 0), left(W, 0)),
            parentId: 'side-left',
            ...push('side', 3, b, lean.side),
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
                      ...sideTabMotion(),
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
            ...push('side', 3, b, lean.side),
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
                      ...sideTabMotion(),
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
            ...push('back', 4, b, lean.front),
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
            ...tabMotion(),
            stackLayer: 3,
            side: 'outside',
        },
    ];
}

// Only the default green contour needs the editor measurement. The separate
// face, cut and score readings are used for regression checks only.
function measuredPopcorn(p: BoxParams) {
    const stock = p.measuredEditorStock;
    if (!p.measuredPaperPreset || !stock || !Object.hasOwn(profiles, stock) || p.unit !== 'mm'
        || !p.flapSizes?.standard || Object.values(p.options ?? {}).some(Boolean)
        || Object.entries(p.flapSizes).some(([k, v]) => k !== 'standard' && k !== 'bleed' && v !== undefined)) return;
    const row = profiles[stock as keyof typeof profiles];
    const standard = { ...p, flapSizes: { standard: true } };
    if (p.length !== 64 || p.width !== 64 || p.depth !== 106 || Math.abs(row.t - p.thickness) > 1e-7 || !popcornProfile(standard)) return;
    const bleed = p.flapSizes.bleed === undefined ? row.bleedMm : resolveFlaps(p).bleed;
    const measured = bleed === row.bleedMm;
    const result = buildDielineResult(popcornPanels(standard), { bleed: measured ? 0 : bleed, tidyBleed: true });
    // The editor sheet begins just left of the outer corner of the glue flap.
    // Local contours start at that corner. Both use y = 0 at the top rim.
    const left = .40887717768803356;
    const bleedPath = measured
        ? svgPathToPolylines(row.bleed, { precise: true }).map(c =>
            polygonToPath(c.pts.map(q => pt(q.x - bleed - left, q.y - bleed)))).join(' ')
        : result.bleedPath;
    return { ...result, bleed, dxfBleed: bleed > 0, bleedPath };
}

export function generatePopcorn(params: BoxParams): DielineResult {
    const measured = measuredPopcorn(params);
    if (measured) return measured;
    const bleed = params.flapSizes?.bleed === undefined ? popcornProfile(params)?.bleed : resolveFlaps(params).bleed;
    return buildDielineResult(popcornPanels(params), { bleed, tidyBleed: bleed !== undefined });
}
