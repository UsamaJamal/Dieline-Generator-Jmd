import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { sweetLidGrowth } from '../flapSpecs';
import { arcPoints, bounds, pt, round } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { moved } from './roll-lid-base';

/** The ends of the back and front fold-in flaps lean in by this much (degrees), in every paper. */
const TAB_ANGLE = 12;

/**
 * When each piece folds, from flat to a finished tray, as stepped through in Pacdora's 3D: the corner flaps,
 * the back and front walls, the two other walls, whose inner walls roll in over the flaps, then the back and
 * front inner walls.
 */
export const SWEET_TRAY_STAGES = {
    corner: [0, 0.16] as [number, number],
    long: [0.16, 0.42] as [number, number],
    side: [0.42, 0.58] as [number, number],
    sideRoll: [0.58, 0.77] as [number, number],
    longRoll: [0.77, 1] as [number, number],
};
const STAGES = SWEET_TRAY_STAGES;

/** The inner walls of facing sides come down together; where they would meet, one goes after the other. */
const turn = ([a, b]: [number, number], apart: number, reach: number, first: boolean): [number, number] =>
    2 * reach < apart ? [a, b] : first ? [a, (a + b) / 2] : [(a + b) / 2, b];

type Tray = { length: number; width: number; height: number; flap: number; radius: number; tab: number };

/**
 * One tray, its floor's middle at (0, 0) and its length across. All four walls are double: the outer wall, the
 * inner wall one board shorter, and a flap on the floor. The back and front walls have flaps at their ends that
 * stand between the other two walls and their inner walls. `o`: the fold line offset.
 */
function tray(part: 'lid' | 'base', { length, width, height: H, flap, radius: R, tab }: Tray, t: number, o: number): Panel[] {
    const prefix = part === 'lid' ? 'lid-' : '';
    const label = part === 'lid' ? 'Lid' : 'Tray';
    const [hx, hy] = [length / 2, width / 2];
    const foot = 2 * H - t;
    const outside = { side: 'outside' as const, part };
    const nick = 2 * o;
    const panels: Panel[] = [{
        id: `${prefix}base`, name: label, polygon: [pt(-hx, -hy), pt(hx, -hy), pt(hx, hy), pt(-hx, hy)], foldAngle: 0, ...outside,
        // The cut between a flap and the wall beside it runs on into the floor's corner.
        slits: [-1, 1].flatMap((sx) => [-1, 1].map((sy) => ({ a: pt(sx * hx, sy * hy), b: pt(sx * (hx - nick), sy * (hy - nick)) }))),
    }];

    for (const [name, sx] of [['left', -1], ['right', 1]] as const) {
        const at = (u: number, y: number) => pt(sx * (hx + u), y);
        const Name = `${label} ${name === 'left' ? 'Left' : 'Right'}`;
        const w = hy - 2 * o;
        const foldStage = turn(STAGES.sideRoll, length, foot - H + tab, sx < 0);
        panels.push(
            { id: `${prefix}wall-${name}`, name: `${Name} Wall`, polygon: [at(0, -hy), at(H, -hy), at(H, hy), at(0, hy)], hinge: hinge(at(0, -hy), at(0, hy)), parentId: `${prefix}base`, foldAngle: 90, foldStage: STAGES.side, ...outside },
            { id: `${prefix}inner-${name}`, name: `${Name} Inner Wall`, polygon: [at(H, -hy), at(foot, -hy), at(foot, hy), at(H, hy)], hinge: hinge(at(H, -hy), at(H, hy)), parentId: `${prefix}wall-${name}`, foldAngle: 180, foldStage, side: 'inside', part, stackLayer: -2 },
            { id: `${prefix}tab-${name}`, name: `${Name} Fold-in Flap`, polygon: [at(foot, -w), at(foot + tab, tab - w), at(foot + tab, w - tab), at(foot, w)], hinge: hinge(at(foot, -w), at(foot, w)), parentId: `${prefix}inner-${name}`, foldAngle: -90, foldFollow: 'floor-strip', foldStage, side: 'inside', part, stackLayer: -1 },
        );
    }
    const lean = tab * Math.tan((TAB_ANGLE * Math.PI) / 180);
    for (const [name, sy] of [['back', -1], ['front', 1]] as const) {
        const at = (x: number, v: number) => pt(x, sy * (hy + v));
        const Name = `${label} ${name === 'back' ? 'Back' : 'Front'}`;
        const [w, step] = [hx - o, hx - 3 * o];
        /** The flap's height: one board less than the wall, and the round that leads up to the wall's top. */
        const top = H - o;
        const round90 = (s: 1 | -1) => arcPoints(pt(0, 0), o, 1.5 * Math.PI, Math.PI, 8).map((q) => at(s * (hx + q.x), H + q.y));
        const foldStage = turn(STAGES.longRoll, width, foot - H + tab, sy < 0);
        panels.push(
            { id: `${prefix}wall-${name}`, name: `${Name} Wall`, polygon: [at(-hx, 0), ...round90(-1), ...round90(1).reverse(), at(hx, 0)], hinge: hinge(at(-hx, 0), at(hx, 0)), parentId: `${prefix}base`, foldAngle: 90, foldStage: STAGES.long, ...outside },
            { id: `${prefix}inner-${name}`, name: `${Name} Inner Wall`, polygon: [at(-w, H), at(-w, foot), at(w, foot), at(w, H)], hinge: hinge(at(-w, H), at(w, H)), parentId: `${prefix}wall-${name}`, foldAngle: 180, foldStage, side: 'inside', part, stackLayer: -1 },
            { id: `${prefix}tab-${name}`, name: `${Name} Fold-in Flap`, polygon: [at(-step, foot), at(lean - step, foot + tab), at(step - lean, foot + tab), at(step, foot)], hinge: hinge(at(-step, foot), at(step, foot)), parentId: `${prefix}inner-${name}`, foldAngle: -90, foldFollow: 'floor-strip', foldStage, side: 'inside', part, stackLayer: -2 },
        );
        for (const [end, s] of [['left', -1], ['right', 1]] as const) {
            const out = (u: number, v: number) => at(s * (hx + u), v);
            panels.push({
                id: `${prefix}corner-${name}-${end}`, name: `${Name} ${end === 'left' ? 'Left' : 'Right'} Inner Flap`,
                polygon: [
                    out(0, 0),
                    ...arcPoints(pt(flap - R, R), R, -Math.PI / 2, 0, 24).map((q) => out(q.x, q.y)),
                    ...arcPoints(pt(flap - R, top - R), R, 0, Math.PI / 2, 24).map((q) => out(q.x, q.y)),
                    out(0, top),
                ],
                hinge: hinge(out(0, 0), out(0, top)), parentId: `${prefix}wall-${name}`, foldAngle: 90, foldStage: STAGES.corner, stackLayer: 1, ...outside,
            });
        }
    }
    return panels;
}

/**
 * Sweet box with lid (Pacdora 16101202, from Hassan's own .ai of its 300 × 200 × 50 mm sheet in 0.5 mm board;
 * docs/pacdora-reverse-engineering/sweet-lid-16101202.md). Two double-walled trays, the lower one left of the
 * lid on the sheet, the lid lower than the box. Sized crease to crease.
 */
export function generateSweetLidBase(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const grow = sweetLidGrowth(t);
    const trays = [
        tray('base', { length: L, width: W, height: D, flap: f.cornerFlap, radius: f.wallRadius, tab: f.tab }, t, f.foldOffset),
        tray('lid', { length: L + grow, width: W + grow, height: f.lidDepth, flap: f.lidCornerFlap, radius: f.cornerRadius, tab: f.lidTab }, t, f.foldOffset),
    ];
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
            inner: size(L - 4 * t - fold, W - 2 * t - fold, D - fold),
            knife: size(L, W, D),
            outer: size(L + 2 * t - fold, W + 2 * t - fold, D + 2 * t - fold),
            foldOffset: round(f.foldOffset),
        },
    });
}
