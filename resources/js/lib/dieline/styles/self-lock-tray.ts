import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt } from '../geometry';
import { buildDielineResult } from '../result';
import { roundedRect } from './options';
import { dims, hinge } from './parts';

/**
 * Tray with double walls and locks (FEFCO 0425) laid out like Pacdora's 300 × 200 × 60 mm. Every
 * wall rolls over its top edge and its inner wall's tabs lock into slots along the base's creases.
 * The side walls' corner flaps and the inner back/front walls' wings end up between the two walls.
 *
 *            [wing][ inner back  ][wing]
 *            [flap][ back        ][flap]
 *   [ inner ][side][ base        ][side][ inner ]
 *            [flap][ front       ][flap]
 *            [wing][ inner front ][wing]
 *
 * Pacdora draws it two ways, both in mm here:
 * - paperboard (model 120036, 0.27 mm): the rim is a single crease, and the slots are cuts 0.5 mm
 *   in from the crease. The wall still turns over a 1 mm rim in 3D, where its flap and wing sit;
 * - fluted board: the rim is 5 mm between two creases, and the slots are 7 mm wide with round ends.
 */
type Spec = {
    /** The back wall is this much longer than the base at each end. */
    over: number;
    /** The side walls' creases, and the inner back wall's ends, sit this far in from the corner. */
    inset: number;
    /** The rim between the outer and the inner wall, and how far it has come in, and over what length. */
    rim: number;
    rimInset: number;
    rimSlope: number;
    /** The wings start this far past the rim. */
    wingGap: number;
    /** How much longer than the wall the inner wall is (from the rim's first crease), without its tabs. */
    inner: number;
    tab: number;
    tabTaper: number;
    /** The corner flaps end this far short of the wall's top. */
    flapShort: number;
    /** The wings reach this far past the side walls' crease. */
    wingOver: number;
    slot: 'slit' | 'round';
    slotDepth: number;
};

const PAPERBOARD: Spec = {
    over: 0.5,
    inset: 0.5,
    rim: 1,
    rimInset: 0.5,
    rimSlope: 0.5,
    wingGap: 0,
    inner: -0.75,
    tab: 2.25,
    tabTaper: 0.25,
    flapShort: 3,
    wingOver: 0,
    slot: 'slit',
    slotDepth: 0.5,
};
const FLUTED: Spec = {
    over: 1,
    inset: 1.5,
    rim: 5,
    rimInset: 5,
    rimSlope: 5,
    wingGap: 1.5,
    inner: 2.75,
    tab: 3.75,
    tabTaper: 1.5,
    flapShort: 0,
    wingOver: 3.5,
    slot: 'round',
    slotDepth: 7,
};
/** Pacdora's bleed on this tray, in mm. It also fills the gap between each flap and the wing beside it. */
const BLEED = 5;
/** From this thickness (mm) on the board is fluted: N flute is 0.8, the heaviest paperboard 0.55. */
const FLUTED_FROM = 0.7;

/** The same panels on the opposite side: `at` mirrors a point, `words` swaps the side's name. */
function mirrored(panels: Panel[], at: (p: Pt) => Pt, words: [string, string]): Panel[] {
    const [from, to] = words;
    const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
    const name = (s: string) => s.replace(from, to).replace(cap(from), cap(to));
    const line = (s: { a: Pt; b: Pt }) => hinge(at(s.a), at(s.b));
    return panels.map((p) => ({
        ...p,
        id: name(p.id),
        name: name(p.name),
        parentId: p.parentId && name(p.parentId),
        ...(p.faceOf ? { faceOf: name(p.faceOf) } : {}),
        polygon: p.polygon.map(at).reverse(),
        hinge: p.hinge && line(p.hinge),
        ...(p.hingeGaps ? { hingeGaps: p.hingeGaps.map(line) } : {}),
    }));
}

export function selfLockTrayPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const fluted = t >= FLUTED_FROM;
    const s = fluted ? FLUTED : PAPERBOARD;
    // The side walls fold up inside the back and front walls' rims, so they are a board lower.
    const S = D - Math.min(t, 1);

    // Three locks along the length and two along the width, as wide as the creases between them.
    const locks = (length: number, parts: number) => {
        const pitch = Math.round(length / parts);
        const n = (parts - 1) / 2;
        return Array.from({ length: n }, (_, i) => length / 2 + (2 * i - (n - 1)) * pitch).map((c) => ({ from: c - pitch / 2, to: c + pitch / 2 }));
    };
    const [along, down] = [locks(L, 7), locks(W, 5)];

    /** The edge of a wall on its crease, stepping into the base at each slit: [along the crease, into the base]. */
    const slits = (marks: typeof along, slope: number): [number, number][] =>
        fluted
            ? []
            : marks.flatMap(({ from, to }): [number, number][] => [
                  [from, 0],
                  [from + s.slotDepth, s.slotDepth * slope],
                  [to - s.slotDepth, s.slotDepth * slope],
                  [to, 0],
              ]);
    const backEdge = slits(along, 1).map(([x, y]) => pt(x, y));
    // Down the side the slits' ends are steeper: 1 mm along for 0.5 mm in.
    const leftEdge = fluted
        ? []
        : down.flatMap(({ from, to }) => [pt(0, from), pt(s.slotDepth, from + 2 * s.slotDepth), pt(s.slotDepth, to - 2 * s.slotDepth), pt(0, to)]);
    const gaps = (marks: typeof along, at: (v: number) => Pt) => (fluted ? {} : { hingeGaps: marks.map(({ from, to }) => hinge(at(from), at(to))) });

    const flipX = (p: Pt) => pt(L - p.x, p.y);
    const flipY = (p: Pt) => pt(p.x, W - p.y);

    const round = fluted
        ? [
              ...along.map(({ from, to }) => roundedRect(from, 0, to - from, s.slotDepth, s.slotDepth / 2)),
              ...along.map(({ from, to }) => roundedRect(from, W - s.slotDepth, to - from, s.slotDepth, s.slotDepth / 2)),
              ...down.map(({ from, to }) => roundedRect(0, from, s.slotDepth, to - from, s.slotDepth / 2)),
              ...down.map(({ from, to }) => roundedRect(L - s.slotDepth, from, s.slotDepth, to - from, s.slotDepth / 2)),
          ]
        : [];

    const base: Panel = {
        id: 'base',
        name: 'Base',
        polygon: [
            pt(-s.over, 0),
            ...backEdge,
            pt(L + s.over, 0),
            pt(L, s.inset),
            ...leftEdge.map(flipX),
            pt(L, W - s.inset),
            pt(L + s.over, W),
            ...backEdge.map(flipY).reverse(),
            pt(-s.over, W),
            pt(0, W - s.inset),
            ...[...leftEdge].reverse(),
            pt(0, s.inset),
        ],
        foldAngle: 0,
        side: 'outside',
        ...(round.length ? { holes: round } : {}),
    };

    // Back wall, rolled over its rim: y runs up (negative) from the base.
    const top = -D;
    const innerTop = top - s.rim;
    const backEnd = top - (D + s.inner);
    const wingEnd = -Math.min(S + s.wingOver, W / 2 - s.inset - 1);
    const rimPart = fluted ? {} : ({ hingeKind: 'bend' } as const);
    const back: Panel[] = [
        {
            id: 'back',
            name: 'Back',
            polygon: [pt(-s.over, top), pt(L + s.over, top), pt(L + s.over, 0), ...[...backEdge].reverse(), pt(-s.over, 0)],
            hinge: hinge(pt(-s.over, 0), pt(L + s.over, 0)),
            ...gaps(along, (x) => pt(x, 0)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.4, 0.58],
            side: 'outside',
        },
        {
            id: 'back-rim',
            name: 'Back Rim',
            polygon: [
                pt(-s.over, top),
                pt(s.rimInset, top - s.rimSlope),
                ...(s.rim > s.rimSlope ? [pt(s.rimInset, innerTop), pt(L - s.rimInset, innerTop)] : []),
                pt(L - s.rimInset, top - s.rimSlope),
                pt(L + s.over, top),
            ],
            hinge: hinge(pt(-s.over, top), pt(L + s.over, top)),
            parentId: 'back',
            ...(fluted ? {} : { faceOf: 'inner-back' }),
            foldAngle: 90,
            foldStage: [0.65, 0.76],
            side: 'outside',
        },
        {
            id: 'inner-back',
            name: 'Inner Back Wall',
            polygon: [
                pt(s.rimInset, innerTop),
                ...(s.wingGap ? [pt(s.inset, innerTop - s.wingGap)] : []),
                pt(s.inset, backEnd),
                ...along.flatMap(({ from, to }) => {
                    const [a, b] = [from + 0.5, to - 0.5];
                    return [pt(a, backEnd), pt(a + s.tabTaper, backEnd - s.tab), pt(b - s.tabTaper, backEnd - s.tab), pt(b, backEnd)];
                }),
                pt(L - s.inset, backEnd),
                ...(s.wingGap ? [pt(L - s.inset, innerTop - s.wingGap)] : []),
                pt(L - s.rimInset, innerTop),
            ],
            hinge: hinge(pt(s.rimInset, innerTop), pt(L - s.rimInset, innerTop)),
            ...rimPart,
            parentId: 'back-rim',
            foldAngle: 90,
            foldStage: [0.72, 0.84],
            side: 'inside',
        },
    ];
    const wing: Panel = {
        id: 'inner-back-left',
        name: 'Inner Back Wing left',
        polygon: [pt(wingEnd, innerTop - s.wingGap), pt(wingEnd, backEnd), pt(s.inset, backEnd), pt(s.inset, innerTop - s.wingGap)],
        hinge: hinge(pt(s.inset, backEnd), pt(s.inset, innerTop - s.wingGap)),
        parentId: 'inner-back',
        foldAngle: -90,
        foldStage: [0.45, 0.65],
        side: 'inside',
    };
    const backGroup = [...back, wing, ...mirrored([wing], flipX, ['left', 'right'])];

    // Left wall: x runs out (negative) from the base.
    const rimX = -S;
    const innerX = rimX - s.rim;
    const sideIn = s.inset + s.rimSlope;
    const leftEnd = rimX - (D + s.inner);
    const left: Panel[] = [
        {
            id: 'left',
            name: 'Left',
            polygon: [pt(rimX, s.inset), pt(0, s.inset), ...leftEdge, pt(0, W - s.inset), pt(rimX, W - s.inset)],
            hinge: hinge(pt(0, s.inset), pt(0, W - s.inset)),
            ...gaps(down, (y) => pt(0, y)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: [0.25, 0.45],
            side: 'outside',
        },
        {
            id: 'left-rim',
            name: 'Left Rim',
            polygon: [
                pt(rimX, s.inset),
                pt(rimX, W - s.inset),
                pt(rimX - s.rimSlope, W - sideIn),
                ...(s.rim > s.rimSlope ? [pt(innerX, W - sideIn), pt(innerX, sideIn)] : []),
                pt(rimX - s.rimSlope, sideIn),
            ],
            hinge: hinge(pt(rimX, s.inset), pt(rimX, W - s.inset)),
            parentId: 'left',
            ...(fluted ? {} : { faceOf: 'inner-left' }),
            foldAngle: 90,
            foldStage: [0.84, 0.92],
            side: 'outside',
        },
        {
            id: 'inner-left',
            name: 'Inner Left Wall',
            polygon: [
                pt(innerX, sideIn),
                pt(innerX, W - sideIn),
                pt(leftEnd, W - sideIn),
                ...[...down].reverse().flatMap(({ from, to }) => {
                    const [a, b] = [from + 1, to - 1];
                    return [pt(leftEnd, b), pt(leftEnd - s.tab, b - s.tabTaper), pt(leftEnd - s.tab, a + s.tabTaper), pt(leftEnd, a)];
                }),
                pt(leftEnd, sideIn),
            ],
            hinge: hinge(pt(innerX, sideIn), pt(innerX, W - sideIn)),
            ...rimPart,
            parentId: 'left-rim',
            foldAngle: 90,
            foldStage: [0.88, 1],
            side: 'inside',
        },
    ];
    const flapEnd = -Math.min(D - s.flapShort, L / 2 - 2);
    const flap: Panel = {
        id: 'corner-back-left',
        name: 'Corner Flap back left',
        polygon: [pt(rimX, s.inset), pt(rimX + s.inset, 0), pt(rimX + s.inset, flapEnd), pt(-s.over, flapEnd), pt(-s.over, 0), pt(0, s.inset)],
        hinge: hinge(pt(0, s.inset), pt(rimX, s.inset)),
        parentId: 'left',
        foldAngle: 90,
        foldStage: [0, 0.25],
        side: 'inside',
    };
    const leftGroup = [...left, flap, ...mirrored([flap], flipY, ['back', 'front'])];

    return [base, ...backGroup, ...mirrored(backGroup, flipY, ['back', 'front']), ...leftGroup, ...mirrored(leftGroup, flipX, ['left', 'right'])];
}

export function generateSelfLockTray(params: BoxParams): DielineResult {
    return buildDielineResult(selfLockTrayPanels(params), { bleed: BLEED });
}
