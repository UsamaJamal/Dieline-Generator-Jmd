import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { pt, round } from '../geometry';
import { buildDielineResult } from '../result';
import { measuredCube } from './cube101612';
import { dims, fillet, hinge } from './parts';
import { arc, mirrored, tangentAngle } from './rigid-lid-base';

/**
 * Cube folding box, laid out like Pacdora's (dieline 101612, read off its 100.6 × 100.6 × 91.6 mm,
 * 0.5 mm sheet): a tube with a glued bottom, and a lid whose round side flaps stand inside the side
 * walls and whose tongue locks in a slot along the front's top crease, behind a thumb cut.
 *
 *                       (tongue)
 *            (ear)     [ lid  ]     (ear)
 *                                              [inner flap]
 *    [glue]  [ side ]  [ back ]   [ side ]     [  front   ]
 *            [ dust ]  [ flap ]   [ dust ]     [   flap   ]
 *
 * Sizes are crease to crease, as on Pacdora. The creases of the bottom step down a board from the side
 * walls to the back to the front, and the lid's is a board above the walls: shut, each part has its layer.
 */

/** The order of Pacdora's 3D, which lies on its back: the tube, the bottom, the front's inner flap, then the lid. */
export const CUBE_STAGES = {
    glue: [0, 0.07],
    side: [0, 0.12],
    front: [0.06, 0.24],
    dust: [0.25, 0.37],
    inner: [0.37, 0.49],
    outer: [0.49, 0.64],
    tuck: [0.65, 0.77],
    ear: [0.77, 0.88],
    tongue: [0.8, 1],
    lid: [0.88, 1],
} satisfies Record<string, [number, number]>;
const S = CUBE_STAGES;

/** The slot's ends lean out by this much (mm) down to the crease. */
const SLOT_LEAN = 0.2;

export function cubePanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);

    // The walls' creases, from the glue flap; the front is a board narrower than the back.
    const [back0, back1] = [W, W + L];
    const front0 = back1 + W;
    const front1 = front0 + L - t;
    // The bottom's creases: the dust flaps', the back's and the front's. The lid's is a board above the walls.
    const dustY = D - f.secondOffset;
    const innerY = dustY + f.foldOffset;
    const lidY = -t;

    /* Where two flaps meet at a wall crease the cuts run round a small circle, as a rule a board in radius. */
    const r = f.cornerRadius;
    const centre = (x: number) => pt(x, dustY + r);
    const onCircle = (x: number, a: number) => pt(round(x + r * Math.cos(a), 4), round(dustY + r + r * Math.sin(a), 4));
    const relief = (x: number, to: number) => arc(x, dustY + r, r, -Math.PI / 2, to, 4).slice(1, -1);
    /** The end of a bottom crease at wall crease `x`, where the cut to the flap's `shoulder` passes it. */
    const start = (x: number, shoulder: Pt, y: number) => {
        // Over the top of the circle: between straight down the sheet on the left (-270°) and on the right (90°).
        let a = tangentAngle(shoulder, centre(x), r, shoulder.x > x ? -1 : 1);
        if (shoulder.x < x && a > 0) a -= 2 * Math.PI;
        const p = onCircle(x, a);
        const k = (y - p.y) / (shoulder.y - p.y);
        return { angle: a, tangent: p, crease: pt(round(p.x + (shoulder.x - p.x) * k, 4), y) };
    };

    /* Left side wall and its flaps; the right ones are their mirror image. */
    const dustIn = f.dustGap;
    const dustEnd = dustY + f.flapSide;
    const dustTip = dustIn + (f.flapSide - f.dustFoot) * Math.tan((f.dustAngle * Math.PI) / 180);
    const [dustA, dustB] = [pt(dustIn, dustY + f.dustFoot), pt(W - dustIn, dustY + f.dustFoot)];
    const [a0, a1] = [start(0, dustA, dustY), start(W, dustB, dustY)];
    const dustCorners = [a0.tangent, dustA, pt(dustTip, dustEnd), pt(W - dustTip, dustEnd), dustB, a1.tangent];
    const side: Panel = {
        id: 'side-left',
        name: 'Left Side',
        polygon: [pt(0, 0), pt(back0, 0), pt(back0, dustY), pt(0, dustY)],
        hinge: hinge(pt(back0, 0), pt(back0, dustY)),
        parentId: 'back',
        foldAngle: 90,
        foldStage: S.side,
        side: 'outside',
    };
    const dust: Panel = {
        id: 'dust-left',
        name: 'Left Dust Flap',
        polygon: [pt(0, dustY), ...relief(0, a0.angle), ...fillet(fillet(dustCorners, 3, f.dustRadius, 8), 2, f.dustRadius, 8), ...relief(W, a1.angle).reverse(), pt(W, dustY)],
        hinge: hinge(pt(0, dustY), pt(W, dustY)),
        parentId: 'side-left',
        foldAngle: 90,
        foldStage: S.dust,
        stackLayer: 0,
        side: 'inside',
    };

    /* The lid, its ears (a quarter of an oval, cut off at the corner near the crease) and its tongue. */
    const lid0 = back0 + r;
    const lidEnd = lidY - (W - t);
    const foot = pt(lid0 - 2 - 2 * t, lidY - 2 - t);
    const footAngle = tangentAngle(foot, pt(back0, lidY), r, 1);
    const cut = f.innerChamfer;
    const reach = f.wing;
    const ovalY = foot.y - cut;
    const STEPS = 48;
    const oval = Array.from({ length: STEPS + 1 }, (_, i) => {
        const a = (i / STEPS) * (Math.PI / 2);
        return pt(round(lid0 - reach * Math.cos(a), 4), round(ovalY - (ovalY - lidEnd) * Math.sin(a), 4));
    });
    const ear: Panel = {
        id: 'ear-left',
        name: 'Lid Left Flap',
        polygon: [...arc(back0, lidY, r, 0, footAngle, 4), foot, pt(lid0 - reach + cut, foot.y), ...oval],
        hinge: hinge(pt(lid0, lidY), pt(lid0, lidEnd)),
        parentId: 'lid',
        foldAngle: 90,
        foldStage: S.ear,
        stackLayer: 0,
        side: 'inside',
    };
    const mid = back0 + L / 2;
    const neck = f.lidTabWidth / 2;
    const tip = lidEnd - f.lidTab;
    const shoulderY = lidEnd - f.tongueRise;
    const half = [pt(-neck, lidEnd), pt(-f.tongueShoulder / 2, shoulderY), pt(-f.tongueTip / 2, tip), pt(0, tip)];
    const tongueLeft = fillet(fillet(half, 2, f.lidTabRadius, 8), 1, f.tongueRadius, 4).slice(0, -1);
    const tongue = [...tongueLeft.map((p) => pt(mid + p.x, p.y)), ...tongueLeft.map((p) => pt(mid - p.x, p.y)).reverse()];

    /* The front's inner flap, and the slot along its crease: the strip below it stays on the front. */
    const slotX = front0 + L / 2;
    const slotY = -f.slotHeight;
    const slotFar = f.slotLength / 2;
    const slotNear = slotFar + SLOT_LEAN;
    const lean = SLOT_LEAN / f.slotHeight;
    const slotEdge = [pt(slotX - slotNear, 0), pt(slotX - slotFar, slotY), pt(slotX + slotFar, slotY), pt(slotX + slotNear, 0)];
    const thumbCut = arc(0, 0, 1, Math.PI, 0, 24).map((p) => pt(round(slotX + f.thumbRadius * p.x, 4), round(slotY + f.thumbDepth * p.y, 4)));
    const tuckIn = front0 + t;
    const tuckCorners = [pt(tuckIn, -t), pt(tuckIn, -f.tuck), pt(front1, -f.tuck), pt(front1, 0)];

    /* The two glued flaps of the bottom. */
    const inner0 = pt(back0 + f.innerGap, innerY + f.innerFoot);
    const b0 = start(back0, inner0, innerY);
    const innerEnd = innerY + f.flapMain;
    const innerTip = inner0.x + (f.flapMain - f.innerFoot) * Math.tan((f.closureAngle * Math.PI) / 180);
    const flipX = (p: Pt) => pt(round(2 * mid - p.x, 4), p.y);
    const innerCorners = [b0.crease, inner0, pt(innerTip, innerEnd), flipX(pt(innerTip, innerEnd)), flipX(inner0), flipX(b0.crease)];
    const step = 3;
    const outer0 = pt(front0 + Math.max(2 * t, r), D + step);
    const c0 = start(front0, outer0, D);
    const outerEnd = D + f.closure;
    const outerCorners = [c0.crease, outer0, pt(outer0.x, outerEnd), pt(front1 - t, outerEnd), pt(front1 - t, D + step), pt(front1, D)];
    const rounded = (corners: Pt[], radius: number) => fillet(fillet(corners, 3, radius, 8), 2, radius, 8);

    const glueDrop = f.glue * Math.tan((f.glueAngle * Math.PI) / 180);
    const right = (p: Panel) => mirrored(p, p.id.replace('left', 'right'), p.name.replace('Left', 'Right'), p.parentId!.replace('left', 'right'), mid, null);
    const common = { foldAngle: 90, stackLayer: 0 };
    return [
        {
            id: 'back',
            name: 'Back',
            polygon: [
                ...arc(back0, lidY, r, Math.PI / 2, 0, 4),
                ...arc(back1, lidY, r, Math.PI, Math.PI / 2, 4),
                pt(back1, dustY),
                ...[b0.crease, b0.tangent, ...relief(back0, b0.angle).reverse()].map(flipX).reverse(),
                b0.crease,
                b0.tangent,
                ...relief(back0, b0.angle).reverse(),
                pt(back0, dustY),
            ],
            foldAngle: 0,
            side: 'outside',
            slits: [-1, 1].map((s) => ({ a: pt(mid + s * neck, lidEnd), b: pt(mid + s * neck, lidEnd + f.slitLength) })),
        },
        side,
        right(side),
        {
            id: 'front',
            name: 'Front',
            polygon: [
                pt(front0, 0),
                ...slotEdge.slice(0, 2),
                ...thumbCut,
                ...slotEdge.slice(2),
                pt(front1, 0),
                pt(front1, D),
                c0.crease,
                c0.tangent,
                ...relief(front0, c0.angle).reverse(),
                pt(front0, dustY),
            ],
            hinge: hinge(pt(front0, 0), pt(front0, dustY)),
            parentId: 'side-right',
            foldAngle: 90,
            foldStage: S.front,
            side: 'outside',
            // The slot's ends are cut on a little into the front.
            slits: [-1, 1].map((s) => ({ a: pt(slotX + s * slotNear, 0), b: pt(round(slotX + s * (slotNear + lean * f.slitLength), 4), f.slitLength) })),
        },
        {
            id: 'glue',
            name: 'Glue Flap',
            polygon: [pt(0, 0), pt(0, dustY), pt(-f.glue, dustY - glueDrop), pt(-f.glue, glueDrop)],
            hinge: hinge(pt(0, 0), pt(0, dustY)),
            parentId: 'side-left',
            foldAngle: 90,
            foldStage: S.glue,
            stackLayer: 1,
            side: 'inside',
        },
        dust,
        right(dust),
        {
            id: 'bottom-inner',
            name: 'Inner Bottom Flap',
            polygon: rounded(innerCorners, f.innerRadius),
            hinge: hinge(b0.crease, flipX(b0.crease)),
            parentId: 'back',
            ...common,
            foldStage: S.inner,
            side: 'inside',
        },
        {
            id: 'bottom-outer',
            name: 'Bottom',
            polygon: rounded(outerCorners, f.outerRadius),
            hinge: hinge(c0.crease, pt(front1, D)),
            parentId: 'front',
            ...common,
            foldStage: S.outer,
            side: 'outside',
        },
        {
            id: 'front-inner',
            name: 'Front Inner Flap',
            polygon: [
                pt(front0, 0),
                ...arc(front0, -t, t, Math.PI / 2, 0, 4).slice(1, -1),
                ...fillet(fillet(tuckCorners, 2, f.tuckRadius, 16, 0.95), 1, f.tuckRadius, 16, 0.95),
                ...slotEdge.slice().reverse(),
            ],
            hinge: hinge(pt(front0, 0), pt(front1, 0)),
            hingeGaps: [{ a: slotEdge[0], b: slotEdge[3] }],
            parentId: 'front',
            ...common,
            foldStage: S.tuck,
            side: 'inside',
        },
        {
            id: 'lid',
            name: 'Lid',
            polygon: [pt(lid0, lidY), pt(lid0, lidEnd), pt(mid - neck, lidEnd), pt(mid + neck, lidEnd), pt(back1 - r, lidEnd), pt(back1 - r, lidY)],
            hinge: hinge(pt(lid0, lidY), pt(back1 - r, lidY)),
            parentId: 'back',
            ...common,
            foldStage: S.lid,
            side: 'outside',
        },
        ear,
        right(ear),
        {
            id: 'tongue',
            name: 'Lock Tongue',
            polygon: tongue,
            hinge: hinge(pt(mid - neck, lidEnd), pt(mid + neck, lidEnd)),
            parentId: 'lid',
            ...common,
            foldStage: S.tongue,
            // Bent in further while it goes into the slot, as it swings in with the lid.
            foldCurve: [{ at: 0.45, angle: 112 }, { at: 0.8, angle: 112 }],
            side: 'inside',
        },
    ];
}

/** Inside and outside as Pacdora gives them, in boards. */
export function generateCube(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const size = (length: number, width: number, depth: number) => ({ length: round(L + length * t), width: round(W + width * t), depth: round(D + depth * t) });
    const f = resolveFlaps(params);
    const panels = cubePanels(params);
    const sizes = { inner: size(-1.2, -3.2, -3.2), knife: size(0, 0, 0), outer: size(0.8, 0.8, 2.8), foldOffset: round(f.foldOffset) };
    return measuredCube(params, panels, sizes) ?? buildDielineResult(panels, {
        bleed: f.bleed,
        tidyBleed: params.flapSizes?.bleed !== undefined,
        sizes,
    });
}
