import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { pt, rect, round } from '../geometry';
import { buildDielineResult, withHeightOf } from '../result';
import { cakeBagBleed, cakeBagInset, measuredCakeBag } from './cakeBag18022001';
import { dims, hinge } from './parts';
import { arc, mirrored } from './rigid-lid-base';

/**
 * Cake paper bag, laid out like Pacdora's (dieline 18022001, read off its 160 × 100.6 × 100.6 mm, 0.5 mm
 * sheet): a floor whose front and back walls lean together into a handle over the middle, like a tent.
 *
 *              [handle]
 *               back
 *    gusset  [ floor ]  gusset
 *               front
 *              [handle]
 *
 * A gusset is one side: the triangle between the two slopes stays outside, upright, and the paper on
 * either side of it makes a pleat that stands inside along the wall, ending in a strip glued to the wall.
 *
 * Sizes are crease to crease, as on Pacdora; `depth` is the height up to where the slopes meet.
 */

const DEG = Math.PI / 180;

/** When each part moves, in the order of Pacdora's 3D: sides up, gussets in, then the back and the front wall. */
export const CAKE_BAG_STAGES = {
    side: [0, 0.3],
    gusset: [0.3, 0.62],
    back: [0.62, 0.92],
    front: [0.7, 1],
} as const satisfies Record<string, [number, number]>;

/** A pleat stands this far round from its flat paper: at 90° it would lie right on the wall. */
const PLEAT = 94;

/** How far the pleats of one side reach along the walls: those of the other side come towards them. */
export const cakeBagPleat = (W: number, D: number, t: number) => {
    const half = W / 2 - Math.min(2 * t, W / 10);
    return (D * half) / Math.hypot(D, half);
};

/** How long a wall is, floor to handle: the slope up to the middle, and two boards more to go round the gusset. */
export const cakeBagWall = (W: number, D: number, t: number) => Math.hypot(D, W / 2) + 2 * t;

/**
 * Pacdora caps the drawn width at the length (art 200 g, H 100.6, 2026-12-31):
 * L200 x W400 and L200 x W200 both cut 401.2 x 564.69, and W400 typed at L300
 * reverted to 300 in the field and cut 501.2 x 742.22. When the length is
 * lowered under an already-entered width the field keeps the typed width, but
 * the geometry is still capped, so every use of the width goes through here.
 */
export const cakeBagWidth = (L: number, W: number) => Math.min(W, L);

export function cakeBagPanels(params: BoxParams): Panel[] {
    const { L, W: enteredW, D, t } = dims(params);
    const W = cakeBagWidth(L, enteredW);
    const f = resolveFlaps(params);
    const profile = measuredCakeBag(params);
    const inset = profile?.inset ?? Math.min(cakeBagInset(t), W / 10);
    const slope = Math.hypot(D, W / 2) + inset;
    const samples = profile ? 32 : 8;
    // The two handles meet with their inner faces, a board short of the middle each.
    const lean = Math.asin((W / 2 - Math.min(t, W / 10)) / slope) / DEG;
    const band = f.handleTop + f.handleHeight;

    /* The back: a wall and, over it, the handle's band. The front mirrors both. */
    const wall: Panel = {
        id: 'back',
        name: 'Back',
        polygon: rect(0, -slope, L, slope),
        hinge: hinge(pt(0, 0), pt(L, 0)),
        parentId: 'base',
        foldAngle: 90 + lean,
        foldStage: [...CAKE_BAG_STAGES.back],
        side: 'outside',
    };
    // The opening stands on the crease: the band is an arch over it, creased to the wall on either side.
    const r = f.handleRadius;
    const [x0, x1] = [(L - f.handleWidth) / 2, (L + f.handleWidth) / 2];
    const [y0, y1] = [-slope - f.handleHeight, -slope];
    const opening = [
        ...arc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, samples),
        ...arc(x0 + r, y0 + r, r, Math.PI, 1.5 * Math.PI, samples),
        ...arc(x1 - r, y0 + r, r, -Math.PI / 2, 0, samples),
        ...arc(x1 - r, y1 - r, r, 0, Math.PI / 2, samples),
    ];
    const top = -slope - band;
    const c = f.handleCorner;
    const corners = c > 0 ? [...arc(L - c, top + c, c, 0, -Math.PI / 2, samples), ...arc(c, top + c, c, -Math.PI / 2, -Math.PI, samples)] : [pt(L, top), pt(0, top)];
    const [from, to] = CAKE_BAG_STAGES.back;
    const handle: Panel = {
        id: 'back-handle',
        name: 'Back Handle',
        polygon: [pt(0, y1), ...opening, pt(L, y1), ...corners],
        hinge: hinge(pt(0, y1), pt(x0 + r, y1)),
        creases: [{ a: pt(x1 - r, y1), b: pt(L, y1) }],
        parentId: 'back',
        // Upright against the other one, whatever the walls' lean.
        foldAngle: -lean,
        foldStage: [from, from + (to - from) * 0.6],
        side: 'outside',
    };

    /* The left gusset. Its middle triangle ends where the slopes meet, `D` up. */
    const a = pt(0, inset);
    const b = pt(0, W - inset);
    const tip = pt(-D, W / 2);
    const half = W / 2 - inset;
    const long = Math.hypot(D, half);
    const gable: Panel = {
        id: 'side-left',
        name: 'Left Side',
        polygon: [a, tip, b],
        hinge: hinge(a, b),
        parentId: 'base',
        foldAngle: 90,
        foldStage: [...CAKE_BAG_STAGES.side],
        side: 'outside',
    };
    const corner = pt(-D, inset);
    const foot = pt(-D, inset - half);
    const folded = { foldStage: [...CAKE_BAG_STAGES.gusset] as [number, number] };
    const inner: Panel = {
        id: 'gusset-left-back',
        name: 'Left Gusset Back',
        polygon: [a, corner, tip],
        hinge: hinge(a, tip),
        parentId: 'side-left',
        foldAngle: PLEAT,
        ...folded,
        // Back to back with its other half: neither has to make room.
        stackLayer: 0,
        side: 'outside',
    };
    const outer: Panel = {
        id: 'gusset-left-back-fold',
        name: 'Left Gusset Back Fold',
        polygon: [a, foot, corner],
        hinge: hinge(a, corner),
        parentId: 'gusset-left-back',
        foldAngle: -180,
        ...folded,
        stackLayer: 0,
        side: 'outside',
    };
    /** Out from the gusset's edge: `along` it from its far end back towards the floor, `out` square to it. */
    const u: Pt = pt(D / long, half / long);
    const n: Pt = pt(half / long, -D / long);
    const far = pt(foot.x + n.x * f.glue + u.x * f.glue * Math.tan(f.glueAngle * DEG), foot.y + n.y * f.glue + u.y * f.glue * Math.tan(f.glueAngle * DEG));
    const strip: Panel = {
        id: 'glue-left-back',
        name: 'Left Glue Flap Back',
        // Its near end is cut along the wall beside it.
        polygon: [a, pt(0, inset - (f.glue * long) / D), far, foot],
        hinge: hinge(a, foot),
        parentId: 'gusset-left-back-fold',
        // Flat on the wall's inside once that is up.
        foldAngle: 270 - PLEAT,
        ...folded,
        side: 'inside',
    };

    const front = (v: string) => v.replace('back', 'front').replace('Back', 'Front');
    const right = (v: string) => v.replace('left', 'right').replace('Left', 'Right');
    const toFront = (p: Panel) => mirrored(p, front(p.id), front(p.name), front(p.parentId!), null, W / 2);
    const shift = CAKE_BAG_STAGES.front[0] - from;
    const left = [gable, ...[inner, outer, strip].flatMap((p) => [p, toFront(p)])];
    return [
        { id: 'base', name: 'Base', polygon: rect(0, 0, L, W), foldAngle: 0, side: 'outside' },
        ...[wall, handle],
        ...[wall, handle].map((p) => ({ ...toFront(p), foldStage: p.foldStage!.map((v) => v + shift) as [number, number] })),
        ...left,
        ...left.map((p) => mirrored(p, right(p.id), right(p.name), right(p.parentId!), L / 2, null)),
    ];
}

/**
 * Inside and outside as Pacdora gives them, in boards: 1.2 off every size, 0.8 on.
 * The width in every size is the capped width (see cakeBagWidth): Pacdora clamps
 * an entered width to the length, so the manufacture width is effectively that
 * cap, while the entered length and height are kept as typed.
 */
export function generateCakeBag(params: BoxParams): DielineResult {
    const { L, W: enteredW, D, t } = dims(params);
    const W = cakeBagWidth(L, enteredW);
    const size = (by: number) => ({ length: round(L + by * t), width: round(W + by * t), depth: round(D + by * t) });
    const profile = measuredCakeBag(params);
    const f = resolveFlaps(params);
    const bleed = f.bleed;
    // Overall height from its unrounded parts, as Pacdora writes it: at
    // 800 x 450 x 90 art 200g the exact height is 1015.6648 (Pacdora
    // 1015.66), but the 3-decimal rounded panel coordinates measure
    // 1015.665 and the 2-decimal label then rounds up to 1015.67.
    const inset = profile?.inset ?? Math.min(cakeBagInset(t), W / 10);
    const wallAndBand = Math.hypot(D, W / 2) + inset + f.handleTop + f.handleHeight;
    const sheet = withHeightOf(buildDielineResult(cakeBagPanels(params), {
        bleed,
        tidyBleed: params.flapSizes?.bleed !== undefined,
        sizes: { inner: size(-1.2), knife: size(0), outer: size(0.8), foldOffset: round(t) },
    }), [wallAndBand, W, wallAndBand]);
    if (!profile?.measuredOutline || bleed !== profile.bleed) return sheet;
    return { ...sheet, bleedPath: cakeBagBleed(profile), dxfBleed: true };
}
