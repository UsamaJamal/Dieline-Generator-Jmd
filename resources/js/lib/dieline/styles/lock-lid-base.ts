import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { lockLidGrowth, lockSlitRoom } from '../flapSpecs';
import { arcPoints, bounds, polygonToPath, pt, rect, round, translate } from '../geometry';
import { buildDielineResult } from '../result';
import { isLockLid160024, lockLid160024, lockLid160024Grade } from './lockLid160024Profile';
import { dims, hinge } from './parts';

/**
 * When each piece of a tray folds, from flat to finished, in the order of Pacdora's 3D: the side walls with the
 * slits and the end flaps of the back and front walls; then those walls swing up, their flaps going round the
 * outside of the side walls, and the lock tabs go in through the slits. A flap stands a little open until its
 * wall is up (`shut`), so that the bent tab meets the slit and not the wall.
 */
export const LOCK_TRAY_STAGES = {
    side: [0, 0.3] as [number, number],
    flap: [0, 0.3] as [number, number],
    long: [0.3, 0.72] as [number, number],
    shut: [0.72, 0.88] as [number, number],
    tab: [0.55, 1] as [number, number],
};
const STAGES = LOCK_TRAY_STAGES;
/** How far the flaps are folded while their wall swings up (degrees). */
const FLAP_AHEAD = 50;
/** How far a panel has folded at a moment of the whole fold: a stage eases in and out. */
const eased = (from: number, to: number, p: number) => {
    const u = (p - from) / (to - from);
    return u * u * (3 - 2 * u);
};
const flapAt = (p: number) => eased(STAGES.flap[0], STAGES.shut[1], p);
const tabAt = (p: number) => eased(STAGES.tab[0], STAGES.tab[1], p);
/** Between the base and the lid on the sheet (mm). */
const PART_GAP = 15;

/** How far the tabs are bent in as they come to the slits (degrees); behind the wall they straighten again. */
const TAB_BEND = 80;

type Tray = {
    length: number;
    width: number;
    height: number;
    /** The end flaps of the back and front walls, along the side walls, with their tabs. */
    flap: number;
    /** The lock tab on each: how far it goes in, its size up the wall and the rounds of its lower and upper corner. */
    tab: number;
    tabHeight: number;
    tabRadius: number;
    topRadius: number;
    /** The round in the corner of the slit it goes through. */
    slitRadius: number;
};

const ring = (points: Pt[]) => points.filter((p, i) => i === 0 || Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y) > 1e-6);

/**
 * A tray with single walls that lock without glue: the back and front walls' end flaps go round the corners,
 * outside the side walls, and a tab on each goes in through an L-shaped slit. The floor's middle is at (0, 0).
 */
function lockTray(part: 'lid' | 'base', tray: Tray, { t, room, offset, segments }: { t: number; room: number; offset: number; segments?: number }): Panel[] {
    const { length, width, height: H, tab, tabHeight, tabRadius, topRadius: small, slitRadius: bend } = tray;
    const flap = tray.flap - tab;
    const [hx, hy] = [length / 2, width / 2];
    const prefix = part === 'lid' ? 'lid-' : '';
    const label = part === 'lid' ? 'Lid' : 'Base';
    const root = part === 'lid' ? 'lid-top' : 'base';
    const same = { side: 'outside' as const, part };
    const panels: Panel[] = [{ id: root, name: part === 'lid' ? 'Lid Top' : 'Base Bottom', polygon: rect(-hx, -hy, length, width), foldAngle: 0, ...same }];

    const [low, high] = [(H - tabHeight) / 2, (H + tabHeight) / 2];
    /** The slit, as `u` along the side wall from its end and `h` up from the floor: up past the tab, then along over it. */
    const [near, far, foot, top] = [flap - 2 * t, flap + tab, low - room, high + room];
    const slit = [pt(near, foot), ...arcPoints(pt(near + bend, top - bend), bend, Math.PI, Math.PI / 2, segments ?? 6), pt(far, top)];

    const locks = tab > 0;
    for (const [name, sx] of [['left', -1], ['right', 1]] as const) {
        const Name = `${label} ${name === 'left' ? 'Left' : 'Right'}`;
        const wall = `${prefix}side-${name}`;
        const x = sx * hx;
        /** The slit by the back wall (e = -1) or the front one. */
        const at = (e: 1 | -1) => slit.map((q) => pt(x + sx * q.y, e * (hy - q.x)));
        const ends = [['back', -1], ['front', 1]] as const;
        panels.push({
            id: wall,
            name: `${Name} Wall`,
            polygon: [pt(x, -hy), pt(x + sx * H, -hy), pt(x + sx * H, hy), pt(x, hy)],
            ...(locks && { holes: ends.map(([, e]) => at(e)) }),
            hinge: hinge(pt(x, -hy), pt(x, hy)),
            parentId: root,
            foldAngle: 90,
            foldStage: STAGES.side,
            stackLayer: 0,
            ...same,
        });
        // The corner of board inside each slit is the wall's own: it gives way as the tab goes in.
        for (const [where, e] of locks ? ends : []) {
            const corner = at(e);
            panels.push({
                id: `${prefix}lock-${name}-${where}`,
                name: `${Name} Wall`,
                polygon: corner,
                hinge: hinge(corner[0], corner[corner.length - 1]),
                hingeKind: 'bend',
                faceOf: wall,
                parentId: wall,
                foldAngle: 0,
                stackLayer: 0,
                ...same,
            });
        }
    }

    // The back and front walls are a board or more longer at each end, so that their flaps lie outside the side walls.
    const ex = hx + offset;
    for (const [name, sy] of [['back', -1], ['front', 1]] as const) {
        const Name = `${label} ${name === 'back' ? 'Back' : 'Front'}`;
        const wall = `${prefix}wall-${name}`;
        const y = sy * hy;
        panels.push({
            id: wall,
            name: `${Name} Wall`,
            polygon: [pt(-ex, y), pt(-ex, y + sy * H), pt(ex, y + sy * H), pt(ex, y), pt(hx, y), pt(-hx, y)],
            hinge: hinge(pt(-hx, y), pt(hx, y)),
            parentId: root,
            foldAngle: 90,
            foldStage: STAGES.long,
            ...same,
        });
        for (const [where, sx] of [['left', -1], ['right', 1]] as const) {
            const End = where === 'left' ? 'Left' : 'Right';
            /** A point `u` out from the wall's end, `h` up from the floor. */
            const at = (u: number, h: number) => pt(sx * (ex + u), y + sy * h);
            const tabShape = ring([
                pt(0, low),
                ...arcPoints(pt(tab - tabRadius, low + tabRadius), tabRadius, -Math.PI / 2, 0, segments ?? 8),
                ...arcPoints(pt(tab - small, high - small), small, 0, Math.PI / 2, segments ?? 6),
                pt(0, high),
            ]);
            const pair: Panel[] = [
                {
                    id: `${prefix}flap-${name}-${where}`,
                    name: `${Name} ${End} Flap`,
                    polygon: [at(0, 0), at(flap, 0), ...(locks ? [at(flap, low), at(flap, high)] : []), at(flap, H), at(0, H)],
                    hinge: hinge(at(0, 0), at(0, H)),
                    parentId: wall,
                    foldAngle: 90,
                    foldStage: [STAGES.flap[0], STAGES.shut[1]],
                    foldCurve: [{ at: flapAt(STAGES.flap[1]), angle: FLAP_AHEAD }, { at: flapAt(STAGES.shut[0]), angle: FLAP_AHEAD }],
                    stackLayer: 0,
                    ...same,
                },
                {
                    id: `${prefix}tab-${name}-${where}`,
                    name: `${Name} ${End} Lock Tab`,
                    polygon: tabShape.map((q) => at(flap + q.x, q.y)),
                    hinge: hinge(at(flap, low), at(flap, high)),
                    hingeKind: 'bend',
                    faceOf: `${prefix}flap-${name}-${where}`,
                    parentId: `${prefix}flap-${name}-${where}`,
                    foldAngle: 0,
                    foldStage: STAGES.tab,
                    foldCurve: [{ at: tabAt(STAGES.shut[0]), angle: TAB_BEND }, { at: tabAt(STAGES.shut[1]), angle: TAB_BEND }, { at: 1, angle: 0 }],
                    // Inside the side wall, which its flap is outside of.
                    stackLayer: 2,
                    stackFade: [0.72, 0.9],
                    ...same,
                },
            ];
            panels.push(...(locks ? pair : pair.slice(0, 1)));
        }
    }
    return panels;
}

const moved = (panels: Panel[], dx: number): Panel[] =>
    panels.map((p) => ({
        ...p,
        polygon: translate(p.polygon, dx, 0),
        ...(p.holes ? { holes: p.holes.map((h) => translate(h, dx, 0)) } : {}),
        ...(p.hinge ? { hinge: { a: pt(p.hinge.a.x + dx, p.hinge.a.y), b: pt(p.hinge.b.x + dx, p.hinge.b.y) } } : {}),
    }));

/**
 * Box with lid (Pacdora 160024, from its 302 × 302 × 251 mm sheet in 1.5 mm E-flute): two trays whose walls
 * lock with tabs, a deep base left of a shallow lid on the sheet. Sized crease to crease.
 */
export function lockLidBasePanels(input: BoxParams): Panel[] {
    const grade = lockLid160024Grade(input);
    if (grade) {
        // The lid has separately measured clearances in each direction.
        const tray = (part: 'base' | 'lid') => lockTray(part, grade[part], {
            t: grade.t, room: grade[part].room, offset: grade[part].offset, segments: 48,
        });
        const base = tray('base'), lid = tray('lid');
        const [a, b] = [base, lid].map(g => bounds(g.map(p => p.polygon)));
        return [...base, ...moved(lid, a.maxX + PART_GAP - b.minX)];
    }
    const measured = isLockLid160024(input);
    const params = measured ? { ...input, ...lockLid160024 } : input;
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    // At R17, 32 chords per quarter keep the cut within 0.006 mm.
    const shared = { t, room: lockSlitRoom(t, f.lidDepth), offset: f.foldOffset, segments: measured ? 32 : undefined };
    const grow = lockLidGrowth(t, f.foldOffset);
    const base = lockTray('base', { length: L, width: W, height: D, flap: f.cornerFlap, tab: f.tab, tabHeight: f.lockLength, tabRadius: f.tabRadius, topRadius: f.tabTopRadius, slitRadius: f.slitRadius }, shared);
    const lid = lockTray('lid', { length: L + grow.length, width: W + grow.width, height: f.lidDepth, flap: f.lidCornerFlap, tab: f.lidTab, tabHeight: f.lidTabWidth, tabRadius: f.lidTabRadius, topRadius: f.lidTabTopRadius, slitRadius: f.lidSlitRadius }, shared);
    const [a, b] = [base, lid].map((g) => bounds(g.map((p) => p.polygon)));
    // On a low box the base's end flaps reach past its side walls, into the space before the lid, as far as they fit there.
    const edge = params.measuredPaperPreset ? Math.max(L / 2 + D, a.maxX - PART_GAP + 3) : a.maxX;
    return [...base, ...moved(lid, edge + PART_GAP - b.minX)];
}

// The editor grows each tab by 5 mm, then draws its turned corners with
// two tangent quadratics per quadrant. Offsetting a coarse cut polygon
// creates a visibly different radius on both the base and lid.
function bleedCorner(x: number, y: number, radius: number, sign: 1 | -1) {
    const octant = Array.from({ length: 17 }, (_, i) => {
        const t = i / 16;
        const a = 2 * t * (1 - t) * Math.tan(Math.PI / 8) + t * t * Math.SQRT1_2;
        const b = 1 - t * t * (1 - Math.SQRT1_2);
        return pt(radius * a, radius * b);
    });
    const arc = [...octant, ...octant.slice(0, -1).reverse().map(q => pt(q.y, q.x))];
    return (sign > 0 ? arc : arc.reverse()).map(q => pt(x - q.x, y + sign * q.y));
}

function trayBleed(panels: Panel[], margin: number, lower: number, upper: number) {
    const sheet = bounds(panels.map(p => p.polygon));
    const panel = (id: string) => bounds([panels.find(p => p.id.endsWith(id))!.polygon]);
    const tab = panel('tab-back-left');
    const side = panel('side-left').minY - margin;
    const flap = tab.maxX - margin;
    const quarter = [
        pt(sheet.minX - margin, side), pt(flap, side), pt(flap, tab.maxY + margin),
        ...bleedCorner(tab.minX + lower, tab.maxY - lower, lower + margin, 1),
        ...bleedCorner(tab.minX + upper, tab.minY + upper, upper + margin, -1),
        pt(flap, tab.minY - margin), pt(flap, sheet.minY - margin),
    ];
    const top = [...quarter, ...quarter.map(q => pt(sheet.minX + sheet.maxX - q.x, q.y)).reverse()];
    return [...top, ...top.map(q => pt(q.x, sheet.minY + sheet.maxY - q.y)).reverse()];
}

export function generateLockLidBase(input: BoxParams): DielineResult {
    const measured = isLockLid160024(input);
    const grade = lockLid160024Grade(input);
    const params = measured ? { ...input, ...lockLid160024, thickness: grade?.t ?? lockLid160024.thickness } : input;
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const size = (length: number, width: number, depth: number) => ({ length: round(length), width: round(width), depth: round(depth) });
    const result = buildDielineResult(lockLidBasePanels(params), {
        parts: ['lid', 'base'],
        combinedSheet: true,
        // The measured sheet's margin is drawn below: growing its fine curves here only to discard them takes seconds.
        bleed: measured ? 0 : f.bleed,
        tidyBleed: params.flapSizes?.bleed !== undefined,
        sizes: {
            // As Pacdora gives them: 300 × 300 × 250 inside, 306 × 303 × 251.5 outside the base.
            inner: size(L - (4 / 3) * t, W - (4 / 3) * t, D - (2 / 3) * t),
            knife: size(L, W, D),
            outer: size(L + (8 / 3) * t, W + (2 / 3) * t, D + t / 3),
            foldOffset: round(t),
        },
    });
    if (!measured) return result;
    result.bleed = f.bleed;
    if (!grade) result.previewTemplate = 160024;
    result.dxfBleed = true;
    result.partPaths = {};
    result.bleedPath = (['base', 'lid'] as const).map(part => {
        const panels = result.panels.filter(p => p.part === part);
        const { minX, minY } = bounds(panels.map(p => p.polygon));
        const { cutPath, creasePaths } = buildDielineResult(panels, { bleed: 0 });
        const outline = grade ? trayBleed(panels, f.bleed, grade[part].tabRadius, grade[part].topRadius) : part === 'base'
            ? trayBleed(panels, f.bleed, f.tabRadius, f.tabTopRadius)
            : trayBleed(panels, f.bleed, f.lidTabRadius, f.lidTabTopRadius);
        result.partPaths![part] = { cutPath, creasePaths, bleedPath: polygonToPath(translate(outline, -minX, -minY)) };
        return polygonToPath(outline);
    }).join(' ');
    return result;
}
