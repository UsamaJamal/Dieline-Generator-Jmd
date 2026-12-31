import type { BoxParams, DielineResult, Panel } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { rollLidGrowth } from '../flapSpecs';
import { arcPoints, bounds, pt, round, translate } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { game160160Board, game160160Stock, isGame160160 } from './game160160Profile';
import { gameTray } from './game160160Editor';
import { generateCake161012 } from './cake161012';

/**
 * When each piece folds, from flat to a finished tray, in the order of Pacdora's 3D: the short walls,
 * their corner flaps, the long inner walls' end flaps, the long walls, then the long and the short inner
 * walls roll in over them. One step ends before the next starts.
 */
export const ROLL_TRAY_STAGES = {
    side: [0, 0.14] as [number, number],
    corner: [0.14, 0.29] as [number, number],
    end: [0.29, 0.45] as [number, number],
    long: [0.45, 0.62] as [number, number],
    longRoll: [0.62, 0.81] as [number, number],
    sideRoll: [0.81, 1] as [number, number],
};
const STAGES = ROLL_TRAY_STAGES;

/** The inner walls of facing sides roll in together; on a narrow deep tray they would meet halfway, so one goes after the other. */
const rollStage = ([a, b]: [number, number], apart: number, reach: number, first: boolean): [number, number] =>
    2 * reach < apart ? [a, b] : first ? [a, (a + b) / 2] : [(a + b) / 2, b];

type Tray = { length: number; width: number; height: number; corner: number; end: number; tab: number };
/**
 * `radius` and `slotDepth`: the slot's round and how far out it is at its full width, when they are not the
 * fold line offset and the slot's width. `finger`: radius of the finger hole through the top of both short walls.
 */
type Shared = { t: number; shoulder: number; slot: number; offset: number; radius?: number; slotDepth?: number; finger?: number };

/**
 * A tray whose four walls are double: each rolls over a shoulder, a strip as wide as the boards under it,
 * into an inner wall that ends in a flap on the base. The base's middle is at (0, 0), its length across.
 * The short (left and right) walls have corner flaps that go inside the long walls; the long inner walls
 * have end flaps that go inside the short walls.
 */
export function rollTray(part: 'lid' | 'base', tray: Tray, { t, shoulder, slot, offset, radius = offset, slotDepth = slot, finger = 0 }: Shared): Panel[] {
    const prefix = part === 'lid' ? 'lid-' : '';
    const label = part === 'lid' ? 'Lid' : 'Base';
    const { height: H, corner, end, tab } = tray;
    const [hx, hy] = [tray.length / 2, tray.width / 2];
    const inner = H - t;
    const root = `${prefix}base`;
    const panels: Panel[] = [
        { id: root, name: label, polygon: [pt(-hx, -hy), pt(hx, -hy), pt(hx, hy), pt(-hx, hy)], foldAngle: 0, side: 'outside', part },
    ];

    // The slot between a long wall and a corner flap, from the base's corner: `u` out along the long wall's
    // edge's normal (away from the box's length), `v` past the width. A round end, then a line to its full width.
    const rise = radius - offset;
    const round4 = (from: number, to: number) => Array.from({ length: 5 }, (_, i) => from + ((to - from) * i) / 4).map((a) => ({ u: radius + radius * Math.cos(a), v: rise + radius * Math.sin(a) }));
    const leave = Math.atan2(slotDepth - rise, slot - radius) - Math.acos(Math.min(1, radius / Math.hypot(slotDepth - rise, slot - radius)));
    const toWall = round4(Math.PI, 1.5 * Math.PI);
    const toFlap = round4(1.5 * Math.PI, 2 * Math.PI + leave);

    for (const [name, sx] of [['left', -1], ['right', 1]] as const) {
        const Name = `${label} ${name === 'left' ? 'Left' : 'Right'}`;
        /** A point `u` out from the base's short side, at `y` down the sheet. */
        const at = (u: number, y: number) => pt(sx * (hx + u), y);
        const wall = `${prefix}side-${name}`;
        const arc = (e: 1 | -1) => toWall.map(({ u, v }) => at(u, e * (hy + v)));
        /** The part of the finger hole in the wall with its edge at `u`, from back to front; `s` which way it goes in. */
        const bite = (u: number, s: 1 | -1) => (finger ? arcPoints(pt(0, 0), finger, -Math.PI / 2, Math.PI / 2, 24).map((q) => at(u + s * q.x, q.y)) : []);
        const square = [at(H - t, -(hy - offset)), at(H, -hy), ...bite(H, -1), at(H, hy), at(H - t, hy - offset)];
        panels.push({ id: wall, name: `${Name} Wall`, polygon: [...arc(-1), ...square, ...arc(1).reverse()], hinge: hinge(at(0, -(hy + rise)), at(0, hy + rise)), parentId: root, foldAngle: 90, foldStage: STAGES.side, side: 'outside', part });
        for (const [where, e] of [['back', -1], ['front', 1]] as const) {
            const crease = e * (hy - offset);
            panels.push({
                id: `${prefix}corner-${name}-${where}`,
                name: `${Name} ${where === 'back' ? 'Back' : 'Front'} Corner Flap`,
                polygon: [...toFlap.map(({ u, v }) => at(u, e * (hy + v))), at(slot, e * (hy + slotDepth)), at(slot, crease + e * corner), at(H - t, crease + e * corner), at(H - t, crease)],
                hinge: hinge(at(radius, crease), at(H - t, crease)),
                parentId: wall,
                foldAngle: 90,
                foldStage: STAGES.corner,
                side: 'inside',
                part,
            });
        }
        const [a, b] = [H + shoulder, H + shoulder + inner];
        const w = hy - shoulder;
        const foldStage = rollStage(STAGES.sideRoll, tray.length, shoulder + inner + tab, sx < 0);
        panels.push(
            // A finger hole cuts the shoulder in two: the front half is a piece of the same face.
            ...(finger
                ? ([['', -1], ['-front', 1]] as const).map(([half, e]): Panel => ({
                    id: `${prefix}shoulder-${name}${half}`,
                    name: `${Name} Shoulder`,
                    polygon: [at(H, e * hy), at(a, e * w), at(a, e * finger), at(H, e * finger)],
                    hinge: hinge(at(H, e * hy), at(H, e * finger)),
                    parentId: wall,
                    foldAngle: 90,
                    foldStage,
                    side: 'outside',
                    part,
                    ...(half ? { faceOf: `${prefix}shoulder-${name}` } : {}),
                }))
                : [{ id: `${prefix}shoulder-${name}`, name: `${Name} Shoulder`, polygon: [at(H, -hy), at(a, -w), at(a, w), at(H, hy)], hinge: hinge(at(H, -hy), at(H, hy)), parentId: wall, foldAngle: 90, foldStage, side: 'outside', part } satisfies Panel]),
            { id: `${prefix}inner-${name}`, name: `${Name} Inner Wall`, polygon: [at(a, -w), at(b, -w), at(b, w), at(a, w), ...bite(a, 1).reverse()], hinge: hinge(at(a, -w), at(a, w)), ...(finger ? { hingeGaps: [hinge(at(a, -finger), at(a, finger))] } : {}), parentId: `${prefix}shoulder-${name}`, foldAngle: 90, foldStage, side: 'inside', part },
            { id: `${prefix}tab-${name}`, name: `${Name} Fold-in Flap`, polygon: [at(b, -w), at(b + tab, tab - w), at(b + tab, w - tab), at(b, w)], hinge: hinge(at(b, -w), at(b, w)), parentId: `${prefix}inner-${name}`, foldAngle: -90, foldStage, side: 'inside', part },
        );
    }

    for (const [name, sy] of [['back', -1], ['front', 1]] as const) {
        const Name = `${label} ${name === 'back' ? 'Back' : 'Front'}`;
        /** A point `v` out from the base's long side, at `x` along the sheet. */
        const at = (x: number, v: number) => pt(x, sy * (hy + v));
        const wall = `${prefix}wall-${name}`;
        const [a, b] = [H + shoulder, H + shoulder + inner];
        const [w, full] = [hx - shoulder, hx - offset];
        const foldStage = rollStage(STAGES.longRoll, tray.width, shoulder + inner + tab, sy < 0);
        panels.push(
            { id: wall, name: `${Name} Wall`, polygon: [at(-hx, 0), at(-hx, H), at(hx, H), at(hx, 0)], hinge: hinge(at(-hx, 0), at(hx, 0)), parentId: root, foldAngle: 90, foldStage: STAGES.long, side: 'outside', part },
            { id: `${prefix}shoulder-${name}`, name: `${Name} Shoulder`, polygon: [at(-hx, H), at(-w, a), at(w, a), at(hx, H)], hinge: hinge(at(-hx, H), at(hx, H)), parentId: wall, foldAngle: 90, foldStage, side: 'outside', part },
            {
                id: `${prefix}inner-${name}`,
                name: `${Name} Inner Wall`,
                polygon: [at(-w, a), at(-full, a + offset), at(-full, b), at(-w, b), at(w, b), at(full, b), at(full, a + offset), at(w, a)],
                hinge: hinge(at(-w, a), at(w, a)),
                parentId: `${prefix}shoulder-${name}`,
                foldAngle: 90,
                foldStage,
                side: 'inside',
                part,
            },
            { id: `${prefix}tab-${name}`, name: `${Name} Fold-in Flap`, polygon: [at(-w, b), at(tab - w, b + tab), at(w - tab, b + tab), at(w, b)], hinge: hinge(at(-w, b), at(w, b)), parentId: `${prefix}inner-${name}`, foldAngle: -90, foldStage, side: 'inside', part },
        );
        for (const [where, s] of [['left', -1], ['right', 1]] as const) {
            panels.push({
                id: `${prefix}end-${name}-${where}`,
                name: `${Name} ${where === 'left' ? 'Left' : 'Right'} End Flap`,
                polygon: [at(s * full, a + offset), at(s * (full + end), a + offset), at(s * (full + end), b), at(s * full, b)],
                hinge: hinge(at(s * full, a + offset), at(s * full, b)),
                parentId: `${prefix}inner-${name}`,
                // Away from the inside: the inner wall it is on comes down with its inside to the outer wall.
                foldAngle: -90,
                foldStage: STAGES.end,
                side: 'inside',
                part,
            });
        }
    }
    return panels;
}

export const moved = (panels: Panel[], dx: number): Panel[] =>
    panels.map((p) => ({
        ...p,
        polygon: translate(p.polygon, dx, 0),
        ...(p.hinge ? { hinge: { a: pt(p.hinge.a.x + dx, p.hinge.a.y), b: pt(p.hinge.b.x + dx, p.hinge.b.y) } } : {}),
        ...(p.slits ? { slits: p.slits.map((g) => ({ a: pt(g.a.x + dx, g.a.y), b: pt(g.b.x + dx, g.b.y) })) } : {}),
        ...(p.hingeGaps ? { hingeGaps: p.hingeGaps.map((g) => ({ a: pt(g.a.x + dx, g.a.y), b: pt(g.b.x + dx, g.b.y) })) } : {}),
    }));

/** A paper's wall goes straight over into its inner wall, on one crease: there is no shoulder between them. */
const singleFold = (panels: Panel[]): Panel[] =>
    panels.flatMap((p) => {
        if (p.id.includes('shoulder-')) return [];
        const parent = p.parentId?.includes('shoulder-') ? panels.find((q) => q.id === p.parentId)!.parentId : undefined;
        return [parent ? { ...p, parentId: parent, foldAngle: 180 } : p];
    });

/**
 * Board game box with lid (Pacdora 160160, from its 361 × 261 × 52 mm sheet in 1.5 mm E-flute): two
 * trays with rolled double walls, the base left of the lid on the sheet. Sized crease to crease.
 */
export function rollLidBasePanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const shared: Shared = { t, shoulder: f.shoulder, slot: f.slot, offset: f.foldOffset };
    const source = game160160Stock(params);
    const board = source ? undefined : game160160Board(params);
    const grow = (source ?? board)?.grow ?? rollLidGrowth(t);
    const base = rollTray('base', { length: L, width: W, height: D, corner: f.cornerFlap, end: f.endFlap, tab: f.tab }, shared);
    const lid = rollTray('lid', { length: L + grow, width: W + grow, height: f.lidDepth, corner: f.lidCornerFlap, end: f.lidEndFlap, tab: f.lidTab }, shared);
    if (source) return [...gameTray(source, base, false), ...gameTray(source, lid, true)];
    const trays = f.shoulder ? [base, lid] : [base, lid].map(singleFold);
    const [a, b] = trays.map((g) => bounds(g.map((p) => p.polygon)));
    return [...trays[0], ...moved(trays[1], a.maxX + f.partGap - b.minX)];
}

export function generateRollLidBase(params: BoxParams): DielineResult {
    if (params.cake161012) return generateCake161012(params);
    const { L, W, D, t } = dims(params);
    const lid = (game160160Stock(params) ?? game160160Board(params))?.grow ?? rollLidGrowth(t);
    const lidHeight = resolveFlaps(params).lidDepth;
    const size = (length: number, width: number, depth: number) => ({ length: round(length), width: round(width), depth: round(depth) });
    const sheet = buildDielineResult(rollLidBasePanels(params), {
        parts: ['lid', 'base'],
        combinedSheet: true,
        bleed: resolveFlaps(params).bleed,
        tidyBleed: params.flapSizes?.bleed !== undefined,
        sizes: {
            // As Pacdora gives them: 350 × 250 × 50 inside, 376 × 276 × 56 outside the closed lid.
            inner: size(L - 7 * t - 0.5, W - 7 * t - 0.5, D - (4 / 3) * t),
            knife: size(L, W, D),
            outer: size(L + lid + (2 / 3) * t, W + lid + (2 / 3) * t, lidHeight + (2 / 3) * t),
            foldOffset: round(t),
        },
    });
    if (!isGame160160(params)) return sheet;
    return { ...sheet, dxfBleed: true, bleedPath: sheet.bleed ? sheet.bleedPath : '' };
}
