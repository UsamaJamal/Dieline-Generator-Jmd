import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { arcPoints, bounds, pt, round, translate } from '../geometry';
import { buildDielineResult } from '../result';
import { longLockFlap, sideLockFlap, wallFoot, type AutoLockSizes } from './auto-lock-flaps';
import { autoLockGlueFlap, dims, hinge } from './parts';

/**
 * Box with a separate lid and an auto lock bottom (Pacdora 161130): a glued tube whose rim folds in, and over it a
 * double-walled tray, drawn above the tube's first wall.
 *
 * Measured on Pacdora's 80.6 × 80.6 × 160.8 mm Manufacture sheet in 0.5 mm board
 * (boxes_with_lid_auto_lock_bottom_80.6×80.6×160.8_mm.ai, see
 * docs/pacdora-reverse-engineering/auto-lock-lid-161130.md) and on its Info and Details at other boards and sizes.
 */
/** The lid is this much longer and wider than the box, in any board. */
export const LID_GROWTH = 5;

/** From this board on Pacdora draws the box for corrugated. */
const isFlute = (t: number) => t >= 0.8;
/** The board its creases go by: 1.2 mm F-flute is drawn like 1 mm. */
export const autoLockLidBoard = (t: number) => (isFlute(t) ? Math.max(1, Math.round(t)) : t);

type Flaps = ReturnType<typeof resolveFlaps>;

function tube(L: number, W: number, D: number, t: number, f: Flaps): Panel[] {
    const s: AutoLockSizes = {
        L, W, y: D, t: autoLockLidBoard(t),
        hook: f.autoHook, angle: f.autoAngle, sideAngle: f.autoSideAngle, step: f.autoStep, radius: f.autoRadius,
        inset: f.autoTabGap, diagonal: f.autoGiftDiagonal, relief: f.autoRelief, below: Math.min(f.autoGap, f.autoRelief),
    };
    const same = { side: 'outside' as const, part: 'base' as const };
    // The last wall, at the glue joint, is a little narrower.
    const trim = isFlute(t) ? 1 : 0.5;
    const drop = s.relief - s.below;
    const [rim, r] = [f.innerWall, f.wallRadius];
    const starts = [0, L, L + W, 2 * L + W];
    const ends = [L, L + W, 2 * L + W, 2 * (L + W) - trim];
    const walls = [['back', 'Back'], ['side-1', 'Side 1'], ['front', 'Front'], ['side-2', 'Side 2']] as const;
    const up: [number, number] = [0, 0.4];

    const panels: Panel[] = walls.flatMap(([id, name], i): Panel[] => {
        const [x0, x1] = [starts[i], ends[i]];
        return [
            {
                id,
                name,
                polygon: [pt(x0, 0), pt(x1, 0), ...wallFoot(s, x0, x1, i === 3)],
                ...(i ? { hinge: hinge(pt(x0, 0), pt(x0, D - drop)), parentId: walls[i - 1][0], foldStage: up } : {}),
                foldAngle: i ? 90 : 0,
                ...same,
            },
            {
                id: `rim-${id}`,
                name: `${name} Rim Fold`,
                // The slit between two of them ends in a half round on the crease.
                polygon: [...arcPoints(pt(x0, -r), r, Math.PI / 2, 0, 6), pt(x0 + r, -rim), pt(x1 - r, -rim), ...arcPoints(pt(x1, -r), r, Math.PI, Math.PI / 2, 6)],
                hinge: hinge(pt(x0, 0), pt(x1, 0)),
                parentId: id,
                foldAngle: 180,
                foldStage: [0.6, 0.85],
                part: 'base',
                side: 'inside',
            },
        ];
    });
    panels.push({
        id: 'glue',
        name: 'Glue Flap',
        polygon: autoLockGlueFlap(f.glue, D, f.glueAngle, 20),
        hinge: hinge(pt(0, 0), pt(0, D - drop)),
        parentId: 'back',
        foldAngle: 90,
        foldStage: up,
        part: 'base',
        side: 'inside',
    });
    const fold = (from: number) => ({ foldAngle: 90, foldStage: [from, from + 0.12] as [number, number] });
    const bottom = [
        sideLockFlap(s, 'side-1', 'Side 1', starts[1], ends[1], fold(0.4)),
        sideLockFlap(s, 'side-2', 'Side 2', starts[3], ends[3], fold(0.4), true, trim),
        ...longLockFlap(s, 'back', 'Back', 0, fold(0.46)),
        ...longLockFlap(s, 'front', 'Front', starts[2], fold(0.52)),
    ];
    return [...panels, ...bottom.map((p) => ({ ...p, part: 'base' as const }))];
}

function tray(L: number, W: number, t: number, f: Flaps): Panel[] {
    const [length, width, height] = [L + LID_GROWTH, W + LID_GROWTH, f.lidDepth];
    const o = f.foldOffset;
    const board = autoLockLidBoard(t);
    const inner = height - board;
    // The fold-in tucks start three boards in from the corners.
    const start = 3 * board;
    const same = { side: 'outside' as const, part: 'lid' as const };
    const panels: Panel[] = [
        { id: 'lid-top', name: 'Lid Top', polygon: [pt(0, 0), pt(length, 0), pt(length, width), pt(0, width)], foldAngle: 0, ...same },
    ];
    /** The round a wall and its corner flap meet in: from the slanted end of the flap to the crease, then on to the wall. */
    const r = f.tabRadius;
    const [nx, ny] = [f.notchWidth, f.notchDepth];
    const centre = pt(-r, o - r);
    const foot = pt(-nx, o - ny);
    const far = Math.hypot(foot.x - centre.x, foot.y - centre.y);
    const turn = far > r + 1e-6 ? Math.atan2(foot.y - centre.y, foot.x - centre.x) - Math.acos(r / far) : Math.PI / 2;
    const tangent = turn < 0 ? turn + 2 * Math.PI : turn;

    // The two walls across the sheet's height: their inner walls have an ear at each end.
    for (const [side, up] of [['back', true], ['front', false]] as const) {
        const at = (x: number, h: number) => pt(x, up ? -h : width + h);
        const ear = f.lidEndFlap;
        const slant = f.lidTab * Math.tan((f.tabAngle * Math.PI) / 180);
        const Name = up ? 'Back' : 'Front';
        const top = height + inner;
        panels.push(
            {
                id: `lid-wall-${side}`, name: `Lid ${Name} Wall`, polygon: [at(0, 0), at(length, 0), at(length, height), at(0, height)],
                hinge: hinge(at(0, 0), at(length, 0)), parentId: 'lid-top', foldAngle: 90, foldStage: [0, 0.25], ...same,
            },
            {
                id: `lid-inner-${side}`, name: `Lid ${Name} Inner Wall`,
                polygon: [at(0, height), at(length, height), at(length - o, height + o), at(length - o, top), at(o, top), at(o, height + o)],
                hinge: hinge(at(0, height), at(length, height)), parentId: `lid-wall-${side}`, foldAngle: 180, foldStage: [0.35, 0.6], side: 'inside', part: 'lid',
            },
            {
                id: `lid-tuck-${side}`, name: `Lid ${Name} Fold-in Tuck`,
                polygon: [at(start, top), at(length - start, top), at(length - start - slant, top + f.lidTab), at(start + slant, top + f.lidTab)],
                hinge: hinge(at(start, top), at(length - start, top)), parentId: `lid-inner-${side}`, foldAngle: -90, foldFollow: 'floor-strip', foldStage: [0.4, 0.62], side: 'inside', part: 'lid',
            },
        );
        for (const [end, x, out] of [['left', o, -1], ['right', length - o, 1]] as const) {
            panels.push({
                id: `lid-end-${side}-${end}`, name: `Lid ${Name} End Flap`,
                polygon: [at(x, height + o), at(x + out * ear, height + o), at(x + out * ear, top), at(x, top)],
                hinge: hinge(at(x, height + o), at(x, top)), parentId: `lid-inner-${side}`, foldAngle: -90, foldStage: [0.28, 0.4], side: 'inside', part: 'lid',
            });
        }
    }
    // The other two have the corner flaps, which end up behind those inner walls.
    for (const [side, left] of [['left', true], ['right', false]] as const) {
        const at = (h: number, y: number) => pt(left ? -h : length + h, y);
        const Name = left ? 'Left' : 'Right';
        const top = height + inner;
        const chamfer = Math.min(f.lidTab, (width - 2 * start) / 2 - 2);
        // From the crease to the wall's corner, round the end of the flap.
        const round1 = arcPoints(centre, r, Math.PI / 2, 0, 6);
        const upper = round1.map((q) => at(-q.x, q.y));
        const lower = round1.map((q) => at(-q.x, width - q.y));
        panels.push(
            {
                id: `lid-wall-${side}`, name: `Lid ${Name} Wall`,
                polygon: [pt(left ? 0 : length, 0), ...[...upper].reverse(), at(height, o), at(height, width - o), ...lower, pt(left ? 0 : length, width)],
                hinge: hinge(pt(left ? 0 : length, 0), pt(left ? 0 : length, width)), parentId: 'lid-top', foldAngle: 90, foldStage: [0, 0.25], ...same,
            },
            {
                id: `lid-inner-${side}`, name: `Lid ${Name} Inner Wall`,
                polygon: [at(height, o), at(height + 1, start), at(top, start), at(top, width - start), at(height + 1, width - start), at(height, width - o)],
                hinge: hinge(at(height, o), at(height, width - o)), parentId: `lid-wall-${side}`, foldAngle: 180, foldStage: [0.6, 0.85], side: 'inside', part: 'lid', stackLayer: -1,
            },
            {
                id: `lid-tuck-${side}`, name: `Lid ${Name} Fold-in Tuck`,
                polygon: [at(top, start), at(top + f.lidTab, start + chamfer), at(top + f.lidTab, width - start - chamfer), at(top, width - start)],
                hinge: hinge(at(top, start), at(top, width - start)), parentId: `lid-inner-${side}`, foldAngle: -90, foldFollow: 'floor-strip', foldStage: [0.65, 0.87], side: 'inside', part: 'lid', stackLayer: -1,
            },
        );
        for (const upperEnd of [true, false]) {
            const y = (v: number) => (upperEnd ? v : width - v);
            const reach = f.lidCornerFlap;
            const tail = arcPoints(centre, r, Math.PI / 2, tangent, 4).map((q) => at(-q.x, y(q.y)));
            panels.push({
                id: `lid-corner-${side}-${upperEnd ? 'back' : 'front'}`, name: `Lid ${Name} Corner Flap`,
                polygon: [at(height, y(o)), ...tail, at(nx, y(o - ny)), at(nx, y(o - reach)), at(height - o, y(o - reach)), at(height - o, y(0))],
                hinge: hinge(at(height, y(o)), at(r, y(o))), parentId: `lid-wall-${side}`, foldAngle: 90, foldStage: [0.18, 0.32], stackLayer: 0, ...same,
            });
        }
    }
    return panels;
}

const moved = (panels: Panel[], dx: number, dy: number): Panel[] => {
    const shift = (q: Pt) => pt(q.x + dx, q.y + dy);
    return panels.map((p) => ({ ...p, polygon: translate(p.polygon, dx, dy), ...(p.hinge ? { hinge: { a: shift(p.hinge.a), b: shift(p.hinge.b) } } : {}) }));
};

export function generateAutoLockLid(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const base = tube(L, W, D, t, f);
    const lid = tray(L, W, t, f);
    // On a long, low lid the corner flaps hang out past the walls: the gap to the tube is not theirs.
    const [b, l] = [base, lid.filter((p) => !p.id.startsWith('lid-corner'))].map((g) => bounds(g.map((p) => p.polygon)));
    const board = autoLockLidBoard(t);
    // What the creases take up, as Pacdora rounds it: to 0.1 mm in paperboard, to a whole millimetre in flute.
    const fold = isFlute(t) ? Math.round(1.2 * board) : Math.round(12 * t) / 10;
    const size = (length: number, width: number, depth: number) => ({ length: round(length), width: round(width), depth: round(depth) });
    // The lid over the middle of the tube's first wall.
    const result = buildDielineResult([...moved(lid, -LID_GROWTH / 2, b.minY - f.partGap - l.maxY), ...base], {
        parts: ['lid', 'base'],
        combinedSheet: true,
        bleed: f.bleed,
        sizes: {
            inner: size(L - fold, W - fold, D - board - fold / 2),
            knife: size(L, W, D),
            outer: size(L + 2 * t - fold, W + 2 * t - fold, D + 2 * t + board - fold),
            foldOffset: round(f.foldOffset),
        },
    });
    // The lid and the box are cut apart: Pacdora gives each its own overall size, the lid's width above it.
    const editorStack = ['lid', 'base'].map((part) => {
        const g = bounds(result.panels.filter((p) => p.part === part).map((p) => p.polygon));
        return { part, x: g.minX, y: g.minY, width: round(g.width, 2), height: round(g.height, 2) };
    });
    return { ...result, editorStack };
}
