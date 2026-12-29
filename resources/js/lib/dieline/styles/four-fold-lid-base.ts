import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { arcPoints, bounds, pt, round } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { moved } from './roll-lid-base';

/** The lid is this much longer and wider than the base (mm), in every paper. */
const LID_GROWTH = 5;
/** The slanted corner at the foot of the end flaps (mm): on Pacdora the cut length says it is the same in every paper. */
const CHAMFER = 1;

/**
 * When each piece folds, from flat to a finished tray, in the order of Pacdora's 3D: all four walls with
 * the corners folding in between them, the inner walls' end flaps, those inner walls, then the other two.
 */
export const FOUR_FOLD_STAGES = {
    walls: [0, 0.18] as [number, number],
    corner: [0.18, 0.28] as [number, number],
    end: [0.28, 0.44] as [number, number],
    longRoll: [0.44, 0.72] as [number, number],
    sideRoll: [0.72, 1] as [number, number],
};
const STAGES = FOUR_FOLD_STAGES;

type Flaps = ReturnType<typeof resolveFlaps>;

/** The inner walls of facing sides come down together; where they would meet, one goes after the other. */
const turn = ([a, b]: [number, number], apart: number, reach: number, first: boolean): [number, number] =>
    2 * reach < apart ? [a, b] : first ? [a, (a + b) / 2] : [(a + b) / 2, b];

/** A point out from the tray's left or right side (`u` from its crease), and one from its back or front. */
const sideways = (hx: number, s: number) => (u: number, y: number) => pt(s * (hx + u), y);
const upwards = (hy: number, s: number) => (x: number, v: number) => pt(x, s * (hy + v));

/** An inner wall's fold-in flap that ends on the tray's floor. */
const tuck = (id: string, name: string, part: 'lid' | 'base', polygon: Pt[], stage: [number, number], stackLayer?: number): Panel => ({
    id, name, polygon, hinge: hinge(polygon[0], polygon[3]), parentId: id.replace('tab', 'inner'),
    foldAngle: -90, foldFollow: 'floor-strip', foldStage: stage, side: 'inside', part, ...(stackLayer === undefined ? {} : { stackLayer }),
});

/** The base: its corners are not cut but fold in four ways, so the tray holds water. */
function base(L: number, W: number, D: number, t: number, f: Flaps): Panel[] {
    const [hx, hy, o] = [L / 2, W / 2, f.foldOffset];
    const same = { side: 'outside' as const, part: 'base' as const };
    const slant = f.tab * Math.tan((f.tabAngle * Math.PI) / 180);
    /** How far out the corner's diagonal crease goes, both ways: its two edges slope towards each other. */
    const tip = D / (1 + Math.tan((f.backAngle * Math.PI) / 180));
    const panels: Panel[] = [{ id: 'base', name: 'Base', polygon: [pt(-hx, -hy), pt(hx, -hy), pt(hx, hy), pt(-hx, hy)], foldAngle: 0, ...same }];

    for (const [name, sx] of [['left', -1], ['right', 1]] as const) {
        const at = sideways(hx, sx);
        const Name = `Base ${name === 'left' ? 'Left' : 'Right'}`;
        // Two boards less than the wall: it stands on the base, over the end flaps.
        const [w, foot] = [hy - o, 2 * D - 2 * t];
        const foldStage = turn(STAGES.sideRoll, L, foot - D + f.tab, sx < 0);
        panels.push(
            { id: `wall-${name}`, name: `${Name} Wall`, polygon: [at(0, -hy), at(D, -hy), at(D, hy), at(0, hy)], hinge: hinge(at(0, -hy), at(0, hy)), parentId: 'base', foldAngle: 90, foldStage: STAGES.walls, ...same },
            {
                id: `inner-${name}`, name: `${Name} Inner Wall`,
                polygon: [at(D, -hy), at(D + o, -w), at(foot, -w), at(foot, w), at(D + o, w), at(D, hy)],
                hinge: hinge(at(D, -hy), at(D, hy)), parentId: `wall-${name}`, foldAngle: 180, foldStage, side: 'inside', part: 'base', stackLayer: -2,
            },
            tuck(`tab-${name}`, `${Name} Support Tab`, 'base', [at(foot, f.tabStep - w), at(foot + f.tab, f.tabStep - w + slant), at(foot + f.tab, w - f.tabStep - slant), at(foot, w - f.tabStep)], foldStage, -2),
        );
    }
    for (const [name, sy] of [['back', -1], ['front', 1]] as const) {
        const at = upwards(hy, sy);
        const Name = `Base ${name === 'back' ? 'Back' : 'Front'}`;
        const [w, inner, foot] = [hx - o, hx - 2 * o, 2 * D - t];
        const foldStage = turn(STAGES.longRoll, W, foot - D + f.tab, sy < 0);
        const step = inner - f.tabStep;
        panels.push(
            { id: `wall-${name}`, name: `${Name} Wall`, polygon: [at(-w, 0), at(-w, D), at(w, D), at(w, 0)], hinge: hinge(at(-w, 0), at(w, 0)), parentId: 'base', foldAngle: 90, foldStage: STAGES.walls, ...same },
            {
                id: `inner-${name}`, name: `${Name} Inner Wall`,
                polygon: [at(-w, D), at(-inner, D + f.slot), at(-inner, foot), at(inner, foot), at(inner, D + f.slot), at(w, D)],
                hinge: hinge(at(-w, D), at(w, D)), parentId: `wall-${name}`, foldAngle: 180, foldStage, side: 'inside', part: 'base', stackLayer: -1,
            },
            tuck(`tab-${name}`, `${Name} Support Tab`, 'base', [at(-step, foot), at(slant - step, foot + f.tab), at(step - slant, foot + f.tab), at(step, foot)], foldStage),
        );
        for (const [end, s] of [['left', -1], ['right', 1]] as const) {
            const out = inner + f.cornerFlap;
            const Corner = `${Name} ${end === 'left' ? 'Left' : 'Right'}`;
            const root = at(s * w, 0);
            const point = at(s * (w + tip), tip);
            panels.push(
                {
                    id: `end-${name}-${end}`, name: `${Corner} Corner Flap`,
                    polygon: [at(s * inner, D + f.slot), at(s * out, D + f.slot), at(s * out, foot - CHAMFER), at(s * (inner + CHAMFER), foot - CHAMFER), at(s * inner, foot)],
                    hinge: hinge(at(s * inner, D + f.slot), at(s * inner, foot)), parentId: `inner-${name}`, foldAngle: -90, foldStage: STAGES.end, side: 'inside', part: 'base',
                },
                // The corner's two halves: one folds right back on this wall, the other lies over it.
                {
                    id: `web-${name}-${end}`, name: `${Corner} Corner Fold`, polygon: [root, at(s * w, D), point],
                    hinge: hinge(root, at(s * w, D)), parentId: `wall-${name}`, foldAngle: 180, foldFollow: 'gusset', foldStage: STAGES.corner,
                    creases: [hinge(root, point)], ...same,
                },
                {
                    id: `web-${end}-${name}`, name: `Base ${end === 'left' ? 'Left' : 'Right'} ${name === 'back' ? 'Back' : 'Front'} Corner Fold`, polygon: [root, point, at(s * (w + D), 0)],
                    hinge: hinge(root, at(s * (w + D), 0)), parentId: `wall-${end}`, foldAngle: 90, foldFollow: 'gusset', foldStage: STAGES.corner, ...same,
                },
            );
        }
    }
    return panels;
}

/** The lid: its corner flaps are on the back and front walls, and end up inside the other two. */
function lid(L: number, W: number, t: number, f: Flaps): Panel[] {
    const [hx, hy, o, H] = [(L + LID_GROWTH) / 2, (W + LID_GROWTH) / 2, f.foldOffset, f.lidDepth];
    const same = { side: 'outside' as const, part: 'lid' as const };
    const foot = 2 * H - t;
    const panels: Panel[] = [{ id: 'lid-base', name: 'Lid', polygon: [pt(-hx, -hy), pt(hx, -hy), pt(hx, hy), pt(-hx, hy)], foldAngle: 0, ...same }];

    for (const [name, sx] of [['left', -1], ['right', 1]] as const) {
        const at = sideways(hx, sx);
        const Name = `Lid ${name === 'left' ? 'Left' : 'Right'}`;
        const w = hy - f.tuckGap;
        const foldStage = turn(STAGES.sideRoll, L, foot - H + f.lidTab, sx < 0);
        panels.push(
            { id: `lid-wall-${name}`, name: `${Name} Wall`, polygon: [at(0, -hy), at(H, -hy), at(H, hy), at(0, hy)], hinge: hinge(at(0, -hy), at(0, hy)), parentId: 'lid-base', foldAngle: 90, foldStage: STAGES.walls, ...same },
            { id: `lid-inner-${name}`, name: `${Name} Inner Wall`, polygon: [at(H, -hy), at(foot, -hy), at(foot, hy), at(H, hy)], hinge: hinge(at(H, -hy), at(H, hy)), parentId: `lid-wall-${name}`, foldAngle: 180, foldStage, side: 'inside', part: 'lid', stackLayer: -1 },
            tuck(`lid-tab-${name}`, `${Name} Fold-in Flap`, 'lid', [at(foot, -w), at(foot + f.lidTab, f.lidTab - w), at(foot + f.lidTab, w - f.lidTab), at(foot, w)], foldStage, -1),
        );
    }
    // The round end of the slot between a corner flap and the wall beside it, from the wall's crease on.
    const r = f.slotRadius;
    const round45 = arcPoints(pt(0, 0), r, Math.PI / 2, -Math.PI / 4, 18).map(({ x, y }) => ({ u: r - o - x, v: r - y }));
    const leave = round45.at(-1)!;
    for (const [name, sy] of [['back', -1], ['front', 1]] as const) {
        const at = upwards(hy, sy);
        const Name = `Lid ${name === 'back' ? 'Back' : 'Front'}`;
        const [w, inner] = [hx - o, hx - 2 * o];
        const step = inner - f.tuckGap;
        const foldStage = turn(STAGES.longRoll, W, foot - H + f.lidTab, sy < 0);
        const arc = (s: 1 | -1) => round45.slice(0, 13).map(({ u, v }) => at(s * (hx + u), v));
        const crease = hx + round45[0].u;
        panels.push(
            {
                id: `lid-wall-${name}`, name: `${Name} Wall`, polygon: [...arc(-1), at(-w, H), at(w, H), ...arc(1).reverse()],
                hinge: hinge(at(-crease, 0), at(crease, 0)), parentId: 'lid-base', foldAngle: 90, foldStage: STAGES.walls, ...same,
            },
            { id: `lid-inner-${name}`, name: `${Name} Inner Wall`, polygon: [at(-inner, H), at(-inner, foot), at(inner, foot), at(inner, H)], hinge: hinge(at(-inner, H), at(inner, H)), parentId: `lid-wall-${name}`, foldAngle: 180, foldStage, side: 'inside', part: 'lid' },
            tuck(`lid-tab-${name}`, `${Name} Fold-in Flap`, 'lid', [at(-step, foot), at(f.lidTab - step, foot + f.lidTab), at(step - f.lidTab, foot + f.lidTab), at(step, foot)], foldStage),
        );
        const R = f.cornerRadius;
        for (const [end, s] of [['left', -1], ['right', 1]] as const) {
            /** A point `u` out from the flap's crease. */
            const out = (u: number, v: number) => at(s * (w + u), v);
            const far = f.lidCornerFlap;
            const [low, high] = [f.slot, H - CHAMFER];
            // 45° from the round to the slot's side.
            const start = leave.u + o + (low - leave.v);
            panels.push({
                id: `lid-corner-${name}-${end}`, name: `${Name} ${end === 'left' ? 'Left' : 'Right'} Inner Flap`,
                polygon: [
                    ...round45.slice(12).map(({ u, v }) => out(u + o, v)),
                    out(start, low),
                    ...arcPoints(pt(far - R, low + R), R, -Math.PI / 2, 0, 24).map((q) => out(q.x, q.y)),
                    ...arcPoints(pt(far - R, high - R), R, 0, Math.PI / 2, 24).map((q) => out(q.x, q.y)),
                    out(CHAMFER, high), out(0, H),
                ],
                hinge: hinge(out(0, r), out(0, H)), parentId: `lid-wall-${name}`, foldAngle: 90, foldStage: STAGES.end, stackLayer: 0, ...same,
            });
        }
    }
    return panels;
}

/**
 * Box with lid whose base corners fold in four ways (Pacdora 160170, from Hassan's own .dxf of its
 * 201.6 × 201.6 × 50.6 mm sheet in 0.5 mm board; docs/pacdora-reverse-engineering/four-fold-lid-160170.md).
 * Two double-walled trays, the base left of the lid on the sheet. Sized crease to crease.
 */
export function generateFourFoldLidBase(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const trays = [base(L, W, D, t, f), lid(L, W, t, f)];
    const [a, b] = trays.map((g) => bounds(g.map((p) => p.polygon)));
    // What the creases take up, as Pacdora rounds it.
    const fold = Math.round(12 * t) / 10;
    const size = (length: number, width: number, depth: number) => ({ length: round(length), width: round(width), depth: round(depth) });
    return buildDielineResult([...trays[0], ...moved(trays[1], a.maxX + f.partGap - b.minX)], {
        parts: ['lid', 'base'],
        combinedSheet: true,
        bleed: f.bleed,
        tidyBleed: params.flapSizes?.bleed !== undefined,
        sizes: {
            inner: size(L - 2 * t - fold, W - 2 * t - fold, D - fold),
            knife: size(L, W, D),
            outer: size(L + LID_GROWTH + 2 * t - fold, W + LID_GROWTH + 2 * t - fold, f.lidDepth + 2 * t - fold),
            foldOffset: round(f.foldOffset),
        },
    });
}
