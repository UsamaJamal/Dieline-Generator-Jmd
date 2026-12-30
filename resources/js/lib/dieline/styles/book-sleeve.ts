import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { arcPoints, bounds, distance, pt, rect, round } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';

/**
 * Book sleeve box (Pacdora 128021): a tray with hollow walls and a double-layer cover that wraps it like a
 * book: floor, spine with a carry slot, top and a front flap whose two tabs lock into the floor's front crease.
 *
 * Measured on Pacdora's 241.6 × 341.6 × 61 mm Manufacture sheet in 0.5 mm board
 * (book_sleeve_box_241.6×341.6×61_mm.ai, see docs/pacdora-reverse-engineering/book-sleeve-128021.md). How the
 * numbers follow the size and the board comes from the sheet, cut and crease figures Pacdora shows for 23 other
 * sizes and for its paperboards from 0.2 to 0.5 mm. The curves on a very low or short box are our own.
 */
const PART_GAP = 20;
const QUARTER = Math.PI / 2;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Pieces for a quarter turn that keep its outline within 0.03 mm. */
const pieces = (r: number) => Math.max(3, Math.ceil(QUARTER / (2 * Math.acos(1 - 0.03 / Math.max(r, 0.01)))));
const arc = (c: Pt, r: number, from: number, to: number) => arcPoints(c, r, from, to, Math.ceil((pieces(r) * Math.abs(to - from)) / QUARTER));

/** About a quarter round of radius `r` that passes through both ends exactly, bulging to the left of a → b (y down). */
function rounded(a: Pt, b: Pt, r: number): Pt[] {
    const d = distance(a, b);
    const h = Math.sqrt(Math.max(0, r * r - (d * d) / 4));
    const c = pt((a.x + b.x) / 2 - ((b.y - a.y) / d) * h, (a.y + b.y) / 2 + ((b.x - a.x) / d) * h);
    const from = Math.atan2(a.y - c.y, a.x - c.x);
    let sweep = Math.atan2(b.y - c.y, b.x - c.x) - from;
    if (sweep > Math.PI) sweep -= 2 * Math.PI;
    if (sweep < -Math.PI) sweep += 2 * Math.PI;
    return [a, ...arc(c, r, from, from + sweep).slice(1, -1), b];
}

/** When each piece folds. The 3D order has not been compared with Pacdora's. */
const STAGES = {
    walls: [0, 0.26],
    gusset: [0.26, 0.36],
    ear: [0.36, 0.46],
    front: [0.46, 0.64],
    back: [0.54, 0.72],
    left: [0.72, 0.86],
    right: [0.86, 1],
    lining: [0, 0.3],
    spine: [0.3, 0.55],
    top: [0.55, 0.8],
    flap: [0.8, 1],
} satisfies Record<string, [number, number]>;

/** The sizes that are not entered, in mm. */
export function bookSleeveSizes(params: BoxParams) {
    const { L, W, D, t } = dims(params);
    const short = Math.min(L, W);
    const rim = Math.min(20, short / 3);
    const reach = W / 2 - rim;
    const [length, width, height] = [L + 16, W + 1.5 + 3 * t, D + 1.5 + 3 * t];
    const lockBase = Math.min(50, Math.round(length / 6));
    // The tabs of a short box have a finer outline.
    const small = lockBase < 30;
    // A short box has one tab, in the middle (read at 120 and 140 mm).
    const lockCount = lockBase < 25 ? 1 : 2;
    const lockNeck = small ? 1 : 2;
    const tab = Math.min(15, Math.max(3, Math.round((short - 2 * rim) / 4)));
    const lockLength = Math.min(25, Math.round(lockBase / 2), Math.round(height / 3));
    const lip = Math.min(45, height / 2 - 1, Math.max(16, Math.round(W / 10)));
    return {
        L, W, D, t, rim,
        /** Fold-in flaps on the tray's floor, and their corners. */
        tab,
        tabRadius: Math.min(11, tab * 0.75),
        /** The slot in the hooked ears, from the long inner wall's end, and how far the ear goes on past it. */
        slot: reach,
        slotWidth: 3,
        hook: Math.round(W / 2) - reach,
        hookRadius: Math.min(3, D * 0.08),
        // The cover.
        length, width, height,
        front: height - t,
        lining: Math.floor(length) / 2 - 1,
        gap: 1.5,
        chamfer: lockLength,
        lip,
        wing: height - t - 1.5 - lip - 1,
        handleWidth: Math.min(120, length / 2),
        handleHeight: Math.min(20, Math.round((height * 2) / 3)),
        lockPitch: Math.floor((length + lockBase) / 3) / 2,
        lockBase, lockCount, lockNeck, lockLength,
        lockRadius: Math.min(small ? 5 : Math.round(lockBase / 4.5), lockLength * 0.6, lockBase * 0.3),
        /** How far the tabs' sides lean in. */
        lockLean: small ? 2 : Math.min(4.5, Math.max(1, 2.2 + 0.45 * (lockLength - 14))),
    };
}
type Sizes = ReturnType<typeof bookSleeveSizes>;

/** The tray, its floor's corner at the origin. */
function trayPanels({ L, W, D, t, rim, tab, tabRadius, slot, slotWidth, hook, hookRadius }: Sizes): Panel[] {
    const same = { side: 'outside' as const, part: 'drawer' as const };
    const panels: Panel[] = [{ id: 'base', name: 'Tray Base', polygon: rect(0, 0, L, W), foldAngle: 0, ...same }];
    // The corner gussets' free edges lean 15°, and meet on the 45° crease.
    const diagonal = D / (1 + Math.tan(rad(15)));
    // The short walls are a board higher than the long ones: their rims lie over them.
    const high = D + t;
    /** The long inner walls start this far in, clear of the short walls. */
    const inset = rim - t;
    const deep = D - t;

    for (const name of ['back', 'front'] as const) {
        const Name = `Tray ${name === 'back' ? 'Back' : 'Front'}`;
        /** A point at `x` along the sheet, `v` out from the floor's long side. */
        const at = (x: number, v: number) => pt(x, name === 'back' ? -v : W + v);
        const [a, b] = [D + rim, D + rim + deep];
        // The rim's ends are quarter rounds that stop where the hooked ears begin.
        const turn = rounded(pt(inset, a), pt(t, D), rim).map((q) => ({ x: q.x, v: q.y })).reverse();
        const corner = arc(pt(tabRadius, tab - tabRadius), tabRadius, Math.PI, QUARTER).map((q) => ({ x: rim + q.x, v: b + q.y }));
        const foldStage = STAGES[name];
        panels.push(
            { id: `wall-${name}`, name: `${Name} Wall`, polygon: [at(t, 0), at(t, D), at(L - t, D), at(L - t, 0)], hinge: hinge(at(t, 0), at(L - t, 0)), parentId: 'base', foldAngle: 90, foldStage: STAGES.walls, ...same },
            { id: `rim-${name}`, name: `${Name} Rim`, polygon: [...turn.map((q) => at(q.x, q.v)), ...turn.map((q) => at(L - q.x, q.v)).reverse()], hinge: hinge(at(t, D), at(L - t, D)), parentId: `wall-${name}`, foldAngle: 90, foldStage, ...same },
            {
                id: `inner-${name}`,
                name: `${Name} Inner Wall`,
                polygon: [at(inset, a), at(inset, b - t / 2), at(rim, b), at(L - rim, b), at(L - inset, b - t / 2), at(L - inset, a)],
                hinge: hinge(at(inset, a), at(L - inset, a)),
                parentId: `rim-${name}`,
                foldAngle: 90,
                foldStage,
                ...same,
            },
            {
                id: `tab-${name}`,
                name: `${Name} Fold-in Flap`,
                polygon: [at(rim, b), ...corner.map((q) => at(q.x, q.v)), ...corner.map((q) => at(L - q.x, q.v)).reverse(), at(L - rim, b)],
                hinge: hinge(at(rim, b), at(L - rim, b)),
                parentId: `inner-${name}`,
                foldAngle: -90,
                foldStage,
                ...same,
            },
        );
        for (const where of ['left', 'right'] as const) {
            const End = where === 'left' ? 'Left' : 'Right';
            const across = (u: number, v: number) => at(where === 'left' ? u : L - u, v);
            // `u` out from the inner wall's end, `h` from its foot (back) or rim (front): the back ears' slot
            // opens at the foot, the front ears' at the rim, so the two hook into each other in the short wall.
            const ear = (u: number, h: number) => across(inset - u, name === 'back' ? b - t / 2 - h : a + t / 2 + h);
            const tall = deep - t / 2 - t / 2;
            const [near, far, end] = [slot - slotWidth / 2, slot + slotWidth / 2, slot + hook];
            const half = slotWidth / 2;
            const stop = Math.round(D) / 2;
            panels.push({
                id: `ear-${name}-${where}`,
                name: `${Name} ${End} Hook Flap`,
                polygon: [
                    ear(0, 0),
                    ...arc(pt(near - hookRadius, hookRadius), hookRadius, -QUARTER, 0).map((q) => ear(q.x, q.y)),
                    ...arc(pt(slot, stop - half), half, Math.PI, 0).map((q) => ear(q.x, q.y)),
                    ...arc(pt(far + hookRadius, hookRadius), hookRadius, Math.PI, Math.PI + QUARTER).map((q) => ear(q.x, q.y)),
                    ...arc(pt(end - hookRadius, hookRadius), hookRadius, -QUARTER, 0).map((q) => ear(q.x, q.y)),
                    ear(end, tall),
                    ear(0, tall),
                ],
                hinge: hinge(ear(0, 0), ear(0, tall)),
                parentId: `inner-${name}`,
                // On along the short wall, in its hollow.
                foldAngle: -90,
                foldStage: STAGES.ear,
                ...same,
            });
            // The corner is one piece with both walls, creased on its diagonal.
            const g = (u: number, v: number) => across(t - u, v);
            const tip = g(diagonal, diagonal);
            panels.push(
                {
                    id: `gusset-${name}-${where}`,
                    name: `${Name} ${End} Gusset`,
                    polygon: [g(0, 0), g(0, D), tip],
                    hinge: hinge(g(0, 0), g(0, D)),
                    parentId: `wall-${name}`,
                    foldAngle: 180,
                    foldFollow: 'gusset',
                    foldStage: STAGES.gusset,
                    creases: [hinge(g(0, 0), tip)],
                    ...same,
                },
                {
                    id: `gusset-${where}-${name}`,
                    name: `Tray ${End} ${name === 'back' ? 'Back' : 'Front'} Gusset`,
                    polygon: [g(0, 0), tip, g(high, 0)],
                    hinge: hinge(g(0, 0), g(high, 0)),
                    parentId: `wall-${where}`,
                    foldAngle: 90,
                    foldFollow: 'gusset',
                    foldStage: STAGES.gusset,
                    ...same,
                },
            );
        }
    }

    for (const name of ['left', 'right'] as const) {
        const Name = `Tray ${name === 'left' ? 'Left' : 'Right'}`;
        /** A point `u` out from the floor's short side, at `y` down the sheet. */
        const at = (u: number, y: number) => pt(name === 'left' ? -u : L + u, y);
        const [a, b] = [high + rim, high + rim + D];
        const e = rim + t / 2;
        const turn = rounded(pt(high, 0), pt(a, e), rim).map((q) => ({ u: q.x, y: q.y }));
        const corner = arc(pt(b + tab - tabRadius, e + tabRadius), tabRadius, -QUARTER, 0).map((q) => ({ u: q.x, y: q.y }));
        const foldStage = STAGES[name];
        panels.push(
            { id: `wall-${name}`, name: `${Name} Wall`, polygon: [at(0, 0), at(high, 0), at(high, W), at(0, W)], hinge: hinge(at(0, 0), at(0, W)), parentId: 'base', foldAngle: 90, foldStage: STAGES.walls, ...same },
            { id: `rim-${name}`, name: `${Name} Rim`, polygon: [...turn.map((q) => at(q.u, q.y)), ...turn.map((q) => at(q.u, W - q.y)).reverse()], hinge: hinge(at(high, 0), at(high, W)), parentId: `wall-${name}`, foldAngle: 90, foldStage, ...same },
            { id: `inner-${name}`, name: `${Name} Inner Wall`, polygon: [at(a, e), at(b, e), at(b, W - e), at(a, W - e)], hinge: hinge(at(a, e), at(a, W - e)), parentId: `rim-${name}`, foldAngle: 90, foldStage, ...same },
            {
                id: `tab-${name}`,
                name: `${Name} Fold-in Flap`,
                polygon: [at(b, e), ...corner.map((q) => at(q.u, q.y)), ...corner.map((q) => at(q.u, W - q.y)).reverse(), at(b, W - e)],
                hinge: hinge(at(b, e), at(b, W - e)),
                parentId: `inner-${name}`,
                foldAngle: -90,
                foldStage,
                stackLayer: -2,
                ...same,
            },
        );
    }
    return panels;
}

/** The cover. `x0` is its left edge on the sheet and `y0` the crease between its spine and its floor. */
function coverPanels(s: Sizes, x0: number, y0: number): Panel[] {
    const { length, width, height, front, lining, gap, chamfer, lip, wing, t, lockPitch, lockBase, lockCount, lockNeck, lockLength, lockRadius, lockLean } = s;
    const same = { side: 'outside' as const, part: 'sleeve' as const };
    const x1 = x0 + lining;
    const x2 = x1 + length;
    const mid = x1 + length / 2;
    const [spine, top, end, foot] = [y0 - height, y0 - height - width, y0 - height - width - front, y0 + width];
    const line = (y: number) => hinge(pt(x1, y), pt(x2, y));
    const locks = lockCount === 1 ? [mid] : [mid - lockPitch, mid + lockPitch];
    const half = lockBase / 2 + lockNeck;

    // Carry slot in the spine, and the wider notches in the two linings behind it.
    const [slotR, slotX, slotY] = [s.handleHeight / 2, s.handleWidth / 2, spine + height / 2];
    const slot = [
        ...arc(pt(mid + slotX - slotR, slotY), slotR, -QUARTER, QUARTER),
        ...arc(pt(mid - slotX + slotR, slotY), slotR, QUARTER, 3 * QUARTER),
    ];
    const panels: Panel[] = [
        { id: 'sleeve-bottom', name: 'Cover Bottom', polygon: rect(x1, y0, length, width), foldAngle: 0, ...same },
        { id: 'sleeve-back', name: 'Cover Spine', polygon: rect(x1, spine, length, height), holes: [slot], hinge: line(y0), parentId: 'sleeve-bottom', foldAngle: 90, foldStage: STAGES.spine, ...same },
        { id: 'sleeve-top', name: 'Cover Top', polygon: rect(x1, top, length, width), hinge: line(spine), parentId: 'sleeve-back', foldAngle: 90, foldStage: STAGES.top, ...same },
        {
            id: 'sleeve-front',
            name: 'Cover Front',
            polygon: rect(x1, end, length, front),
            hinge: line(top),
            parentId: 'sleeve-top',
            foldAngle: 90,
            foldStage: STAGES.flap,
            // Nicks at the ends of the lock tabs' creases.
            slits: locks.flatMap((x) => [x - half + lockNeck, x + half - lockNeck].map((n) => hinge(pt(n, end), pt(n, end + t)))),
            ...same,
        },
        {
            id: 'sleeve-lip',
            name: 'Cover Bottom Flap',
            polygon: [pt(x1, foot), pt(x1 + lip, foot + lip), pt(x2 - lip, foot + lip), pt(x2, foot)],
            hinge: line(foot),
            parentId: 'sleeve-bottom',
            foldAngle: 90,
            foldStage: STAGES.lining,
            // The slits the lock tabs go into, across the crease.
            hingeGaps: locks.map((x) => hinge(pt(x - half - 0.2, foot), pt(x + half + 0.2, foot))),
            slits: locks.flatMap((x) => {
                const cut = [pt(x - half - 0.3, foot - 0.5), pt(x - half, foot + 1), pt(x + half, foot + 1), pt(x + half + 0.3, foot - 0.5)];
                return cut.slice(1).map((q, i) => hinge(cut[i], q));
            }),
            ...same,
        },
    ];

    // The lock tabs: a neck, then sides leaning in to rounded corners.
    const neck = 1.5;
    const rise = lockLength - neck;
    const lean = Math.atan(lockLean / rise);
    const c = pt(-half + (rise - lockRadius) * Math.tan(lean) + lockRadius / Math.cos(lean), lockLength - lockRadius);
    const side = [pt(-half + lockNeck, 0), pt(-half, neck), ...arc(c, lockRadius, Math.PI - lean, QUARTER)];
    locks.forEach((x, i) => {
        panels.push({
            id: `sleeve-lock-${i ? 'right' : 'left'}`,
            name: `Cover ${i ? 'Right' : 'Left'} Lock Tab`,
            polygon: [...side.map((q) => pt(x + q.x, end - q.y)), ...side.map((q) => pt(x - q.x, end - q.y)).reverse()],
            hinge: hinge(pt(x - half + lockNeck, end), pt(x + half - lockNeck, end)),
            parentId: 'sleeve-front',
            foldAngle: 90,
            foldStage: STAGES.flap,
            stackLayer: -2,
            ...same,
        });
    });

    // Where two linings meet on a crease, their slit narrows to a 0.5 mm round nose.
    const r = 0.5;
    const towards = Math.atan2(gap, 2 * gap - r) + Math.acos(r / Math.hypot(2 * gap - r, gap));
    /** From the crease end out along the slit's edge: `u` out from the crease, `v` along it. */
    const nose = [...arc(pt(r, 0), r, Math.PI, towards).map((q) => ({ u: q.x, v: q.y })), { u: 2 * gap, v: gap }, { u: lining, v: gap }];

    for (const where of ['left', 'right'] as const) {
        const End = where === 'left' ? 'Left' : 'Right';
        const at = (u: number, y: number) => pt(where === 'left' ? x1 - u : x2 + u, y);
        const crease = where === 'left' ? x1 : x2;
        const down = (y: number) => nose.map((q) => at(q.u, y + q.v));
        const up = (y: number) => nose.map((q) => at(q.u, y - q.v)).reverse();
        const lined = (id: string, name: string, parentId: string, y1: number, y2: number, polygon: Pt[]) =>
            panels.push({
                id: `${id}-${where}`,
                name: `${name} ${End} Lining`,
                polygon,
                hinge: hinge(pt(crease, y1), pt(crease, y2)),
                parentId,
                foldAngle: 180,
                foldStage: STAGES.lining,
                stackLayer: -1,
                ...same,
            });
        const notchR = slotR + 1;
        // Its round end faces the crease, 1 mm past the slot's.
        const notch = arc(pt(0, slotY), notchR, -QUARTER, QUARTER).map((q) => at(length / 2 - slotX - 1 + notchR - q.x, q.y));
        lined('sleeve-bottom', 'Cover Bottom', 'sleeve-bottom', y0, foot, [...down(y0), at(lining, foot - chamfer), at(chamfer, foot - chamfer), at(0, foot)]);
        lined('sleeve-back', 'Cover Spine', 'sleeve-back', spine, y0, [...down(spine), at(lining, slotY - notchR), ...notch, at(lining, slotY + notchR), ...up(y0)]);
        lined('sleeve-top', 'Cover Top', 'sleeve-top', top, spine, [...down(top), ...up(spine)]);
        const edge = top - gap - wing;
        lined('sleeve-front', 'Cover Front', 'sleeve-front', end, top, [...up(top).reverse(), at(lining, edge), at((edge - end) / Math.tan(rad(46)), edge), at(0, end)]);
    }
    return panels;
}

export function bookSleevePanels(params: BoxParams): Panel[] {
    const s = bookSleeveSizes(params);
    const tray = trayPanels(s);
    // The cover's floor is level with the tray's on the sheet.
    return [...tray, ...coverPanels(s, bounds(tray.map((p) => p.polygon)).maxX + PART_GAP, (s.W - s.width) / 2)];
}

export function generateBookSleeve(params: BoxParams): DielineResult {
    const s = bookSleeveSizes(params);
    const { L, W, D, t } = s;
    // What the folds take up inside the tray and add outside the cover, at each side.
    const fold = Math.round(12 * t) / 10;
    const [inside, outside] = [s.rim + t + fold / 2, t - fold / 2];
    const size = (length: number, width: number, depth: number) => ({ length: round(length), width: round(width), depth: round(depth) });
    return buildDielineResult(bookSleevePanels(params), {
        parts: ['sleeve', 'drawer'],
        combinedSheet: true,
        sizes: {
            // As Pacdora's Info gives them: 200 × 300 × 60 mm inside the tray, 258 × 345 × 64.4 mm outside the cover.
            inner: size(L - 2 * inside, W - 2 * inside, D - 2 * t),
            knife: size(L, W, D),
            outer: size(s.length + 2 * outside, s.width + 2 * outside, s.height + 2 * outside),
            foldOffset: round(t),
        },
    });
}
