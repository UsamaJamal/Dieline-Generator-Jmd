import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { bleedFor, foldsAsFlute } from '../boardKind';
import { folderRoom } from '../flapSpecs';
import { glueStep } from '../pacdoraSteps';
import { arcPoints, offset, polygonsToPath, pt, rect, round, union } from '../geometry';
import { buildDielineResult, withHeightOf } from '../result';
import { dims, hinge } from './parts';

/**
 * Gift drawer box with an insert (Pacdora 128150): a drawer with hollow walls, a raised platform with a window that
 * stands inside it, and a sleeve lined at both ends.
 *
 * Measured on Pacdora's 100.6 × 80.6 × 41.1 mm Manufacture sheet in 0.5 mm board (its .ai file, see
 * docs/pacdora-reverse-engineering/gift-drawer-insert-128150.md). How the sizes follow the board comes from the sheet,
 * cut and crease figures Pacdora shows for nine boards and from its pictures in E and B flute. How they follow the
 * box's size has not been read: on a small box the fixed sizes are held down here so that the pieces stay whole.
 */
const QUARTER = Math.PI / 2;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** When each piece folds. The 3D order has not been compared with Pacdora's. */
const STAGES = {
    walls: [0, 0.26],
    gusset: [0.26, 0.36],
    wing: [0.36, 0.46],
    ends: [0.46, 0.7],
    sides: [0.7, 1],
    lining: [0, 0.3],
    sleeve: [0.3, 1],
} satisfies Record<string, [number, number]>;

/** The sizes that are not entered, in mm. */
export function giftDrawerInsertSizes(params: BoxParams) {
    const { L, W, D: H, t } = dims(params);
    const paper = !foldsAsFlute(t);
    // How much smaller the drawer is than the sleeve, besides four boards.
    const play = t < 0.95 ? t : t < 1.4 ? 0.6 : t < 2.3 ? 0.8 : 1;
    const less = Math.min(4 * t + play, L * 0.2, W * 0.2);
    const [length, width] = [L - less, W - less];
    /** The drawer's walls, and its inner walls at the two ends of its width. */
    const high = Math.max(H - 5 * t - play, H * 0.5);
    const deep = high - t;
    /** The hollow walls' thickness. */
    const rim = 15;
    /** The long side walls' inner walls. */
    const span = width - 2 * (rim + t);
    const lock = Math.min(15, W / 4);
    const [across, along] = [length - 2 * rim - 2.5 * t, width - 2 * rim - 2.5 * t];
    const wing = 0.75 * deep;
    const tongue = Math.min(15, across / 2);
    return {
        L, W, H, t, length, width, high, deep, rim, span, lock,
        bleed: bleedFor(params, t),
        /** Between the pieces on the sheet: N flute keeps the papers' distance, though its bleed is 5 mm. */
        apart: t > 1 ? 5 : 3,
        // Sleeve.
        end: H - (paper ? 0.5 : 1),
        lining: (L - t) / 2,
        gap: Math.max(1, t / 2),
        chamfer: glueStep((W + H) / 2 + t),
        // Drawer.
        notch: Math.min(15, high / 2),
        // The end flaps reach further in on a narrow drawer than the front and back ones, which keep 15 mm between them.
        tuck: Math.max(1, Math.min(15, span - 15)),
        sideTuck: Math.min(15, span / 2),
        back: Math.max(1, Math.min((span - 14.5) / 2, length / 2 - rim - 2)),
        slotLength: tongue + 2,
        slotWidth: Math.max(2, t),
        level: 0.25 * deep,
        // Insert.
        across, along, wing, tongue,
        leg: 0.375 * deep + t / 2,
        shelf: along - play,
        lip: Math.max(1, Math.min(12, 0.375 * deep - t / 2)),
        lipIn: 5,
        lean: 1.8631 + 0.1286 * along,
        round: Math.min(paper ? along * 0.0829 : 2, wing * 0.4),
        tab: 14,
        tabOut: Math.min(3.75, wing * 0.4),
        window: [Math.min(50, across * 0.8), Math.min(20, along * 0.8)],
    };
}
type Sizes = ReturnType<typeof giftDrawerInsertSizes>;

/** A rectangle between two creases, on exactly their lines. */
const between = (x0: number, x1: number, y0: number, y1: number) => [pt(x0, y0), pt(x1, y0), pt(x1, y1), pt(x0, y1)];

/** The sleeve. `y0` is the crease above its floor, level with the drawer's. */
function sleevePanels({ L, W, H, lining, gap, chamfer, end }: Sizes, x0: number, y0: number): Panel[] {
    const same = { side: 'outside' as const, part: 'sleeve' as const };
    const x1 = x0 + L;
    const line = (y: number) => hinge(pt(x0, y), pt(x1, y));
    const [side, top, foot] = [y0 - H, y0 - H - W, y0 + W];
    const fold = STAGES.sleeve;
    const third = (i: number): [number, number] => [fold[0] + ((fold[1] - fold[0]) * i) / 3, fold[0] + ((fold[1] - fold[0]) * (i + 1)) / 3];
    const panels: Panel[] = [
        { id: 'sleeve-bottom', name: 'Sleeve Bottom', polygon: between(x0, x1, y0, foot), foldAngle: 0, ...same },
        { id: 'sleeve-front', name: 'Sleeve Front', polygon: between(x0, x1, foot, foot + end), hinge: line(foot), parentId: 'sleeve-bottom', foldAngle: 90, foldStage: third(0), ...same },
        { id: 'sleeve-back', name: 'Sleeve Back', polygon: between(x0, x1, side, y0), hinge: line(y0), parentId: 'sleeve-bottom', foldAngle: 90, foldStage: third(0), ...same },
        { id: 'sleeve-top', name: 'Sleeve Top', polygon: between(x0, x1, top, side), hinge: line(side), parentId: 'sleeve-back', foldAngle: 90, foldStage: third(1), ...same },
        {
            id: 'sleeve-seam', name: 'Sleeve Glue Flap',
            polygon: [pt(x0, top), pt(x0 + chamfer, top - chamfer), pt(x1 - chamfer, top - chamfer), pt(x1, top)],
            hinge: line(top), parentId: 'sleeve-top', foldAngle: 90, foldStage: third(2), stackLayer: -2, ...same,
        },
    ];
    for (const where of ['left', 'right'] as const) {
        const End = where === 'left' ? 'Left' : 'Right';
        const at = (u: number, y: number) => pt(where === 'left' ? x0 - u : x1 + u, y);
        const lined = (id: string, name: string, from: number, to: number, low: Pt[]) => panels.push({
            id: `${id}-${where}`, name: `${name} ${End} Lining`,
            polygon: [at(0, from), at(gap, from + gap), at(lining, from + gap), ...low, at(0, to)],
            hinge: hinge(at(0, from), at(0, to)), parentId: id, foldAngle: 180, foldStage: STAGES.lining, stackLayer: -1, ...same,
        });
        const notched = (y: number) => [at(lining, y - gap), at(gap, y - gap)];
        lined('sleeve-top', 'Sleeve Top', top, side, notched(side));
        lined('sleeve-back', 'Sleeve Back', side, y0, notched(y0));
        lined('sleeve-bottom', 'Sleeve Bottom', y0, foot, notched(foot));
        lined('sleeve-front', 'Sleeve Front', foot, foot + end, [at(lining, foot + end - chamfer), at(chamfer, foot + end - chamfer)]);
    }
    return panels;
}

/** The drawer, its floor's corner at the origin. */
function drawerPanels(s: Sizes): Panel[] {
    const { length: L, width: W, t, high, deep, rim, span, lock, notch, tuck, sideTuck, back, slotLength, slotWidth, level } = s;
    const same = { side: 'outside' as const, part: 'drawer' as const };
    const panels: Panel[] = [{ id: 'base', name: 'Drawer Base', polygon: rect(0, 0, L, W), foldAngle: 0, ...same }];
    // The two side walls are a board higher: their rims lie over the others'.
    const tall = high + t;
    // The corner gussets' free edges meet on the 45° crease, the side walls' leaning 8°.
    const diagonal = tall / (1 + Math.tan(rad(8)));
    /** Where the inner walls start, and the narrower flap at their foot, from the floor's sides. */
    const [near, foot] = [rim - t / 2, rim + t];

    for (const name of ['back', 'front'] as const) {
        const Name = `Drawer ${name === 'back' ? 'Back' : 'Front'}`;
        /** A point at `x` along the sheet, `v` out from the floor. */
        const at = (x: number, v: number) => pt(x, name === 'back' ? -v : W + v);
        /** The same outline at both ends. */
        const both = (half: [number, number][]) => [...half.map(([x, v]) => at(x, v)), ...half.map(([x, v]) => at(L - x, v)).reverse()];
        const [a, b] = [high + rim, high + rim + deep];
        const cut = Math.max(0, Math.min(tuck - 1.5 * t, (L - 2 * foot) / 3));
        const slot = [at((L - slotLength) / 2, a + level), at((L + slotLength) / 2, a + level), at((L + slotLength) / 2, a + level + slotWidth), at((L - slotLength) / 2, a + level + slotWidth)];
        panels.push(
            { id: `wall-${name}`, name: `${Name} Wall`, polygon: both([[t, 0], [t, high]]), hinge: hinge(at(t, 0), at(L - t, 0)), parentId: 'base', foldAngle: 90, foldStage: STAGES.walls, ...same },
            { id: `rim-${name}`, name: `${Name} Rim`, polygon: both([[t, high], [t, a + t], [near - t, a + t], [near, a]]), hinge: hinge(at(t, high), at(L - t, high)), parentId: `wall-${name}`, foldAngle: 90, foldStage: STAGES.ends, ...same },
            { id: `inner-${name}`, name: `${Name} Inner Wall`, polygon: both([[near, a], [near, b - notch], [foot, b - notch], [foot, b]]), holes: [slot], hinge: hinge(at(near, a), at(L - near, a)), parentId: `rim-${name}`, foldAngle: 90, foldStage: STAGES.ends, ...same },
            {
                id: `tab-${name}`, name: `${Name} Fold-in Flap`, polygon: both([[foot, b], [foot, b + tuck - cut], [foot + cut, b + tuck]]),
                hinge: hinge(at(foot, b), at(L - foot, b)), parentId: `inner-${name}`, foldAngle: -90, foldStage: STAGES.ends, ...same,
            },
        );
        for (const where of ['left', 'right'] as const) {
            const End = where === 'left' ? 'Left' : 'Right';
            const on = (x: number, v: number) => at(where === 'left' ? x : L - x, v);
            panels.push({
                id: `wing-${name}-${where}`, name: `${Name} ${End} Side Flap`,
                polygon: [on(near, a), on(near - t, a + t), on(near - back, a + t), on(near - back, b), on(foot, b), on(foot, b - notch), on(near, b - notch)],
                hinge: hinge(on(near, a), on(near, b - notch)), parentId: `inner-${name}`, foldAngle: -90, foldStage: STAGES.wing, ...same,
            });
            const g = (u: number, v: number) => on(t - u, v);
            const tip = g(diagonal, diagonal);
            panels.push(
                {
                    id: `gusset-${name}-${where}`, name: `${Name} ${End} Gusset`, polygon: [g(0, 0), g(0, high), tip],
                    hinge: hinge(g(0, 0), g(0, high)), parentId: `wall-${name}`, foldAngle: 180, foldFollow: 'gusset', foldStage: STAGES.gusset, creases: [hinge(g(0, 0), tip)], ...same,
                },
                {
                    id: `gusset-${where}-${name}`, name: `Drawer ${End} ${name === 'back' ? 'Back' : 'Front'} Gusset`, polygon: [g(0, 0), tip, g(tall, 0)],
                    hinge: hinge(g(0, 0), g(tall, 0)), parentId: `wall-${where}`, foldAngle: 90, foldFollow: 'gusset', foldStage: STAGES.gusset, ...same,
                },
            );
        }
    }

    for (const name of ['left', 'right'] as const) {
        const Name = `Drawer ${name === 'left' ? 'Left' : 'Right'}`;
        /** A point `u` out from the floor, at `y` down the sheet. */
        const at = (u: number, y: number) => pt(name === 'left' ? -u : L + u, y);
        const both = (half: [number, number][]) => [...half.map(([u, y]) => at(u, y)), ...half.map(([u, y]) => at(u, W - y)).reverse()];
        const [a, b] = [tall + rim, tall + rim + high];
        const edge = rim + t;
        // Under the rim: a strip cut at both sides and creased three times, which makes the seat for the insert's tab.
        const [y0, y1] = [(W - lock) / 2, (W + lock) / 2];
        const r = 1.875;
        const out = a - Math.min(lock / 2, rim * 0.8);
        const strip = (y: number, dir: 1 | -1) => {
            const bend = arcPoints(pt(out + r, y + dir * r), r, Math.PI, dir > 0 ? 1.5 * Math.PI : QUARTER, 6).map((q) => at(q.x, q.y));
            return { rim: [...bend, at(a, y)], inner: [at(a, y), at(a + level, y)] };
        };
        const sides = [strip(y0, 1), strip(y1, -1)];
        const lines = (pick: 'rim' | 'inner') => sides.flatMap((q) => q[pick].slice(1).map((p, i) => hinge(q[pick][i], p)));
        const middle = a + level - lock / 2;
        const seat = hinge(at(middle, y0), at(middle, y1));
        const step = Math.min(2, notch * 0.3);
        panels.push(
            { id: `wall-${name}`, name: `${Name} Wall`, polygon: both([[0, 0], [tall, 0]]), hinge: hinge(at(0, 0), at(0, W)), parentId: 'base', foldAngle: 90, foldStage: STAGES.walls, ...same },
            {
                id: `rim-${name}`, name: `${Name} Rim`, polygon: both([[tall, 0], [a, edge]]), hinge: hinge(at(tall, 0), at(tall, W)), parentId: `wall-${name}`, foldAngle: 90, foldStage: STAGES.sides,
                slits: lines('rim'), creases: [hinge(at(out, y0 + r), at(out, y1 - r)), ...(middle < a ? [seat] : [])], ...same,
            },
            {
                id: `inner-${name}`, name: `${Name} Inner Wall`,
                polygon: both([[a, edge], [b - notch, edge], [b - notch + step, edge - 2], [b - t, edge - 2], [b, edge]]),
                hinge: hinge(at(a, edge), at(a, W - edge)), hingeGaps: [hinge(at(a, y0), at(a, y1))], parentId: `rim-${name}`, foldAngle: 90, foldStage: STAGES.sides,
                slits: lines('inner'), creases: [hinge(at(a + level, y0), at(a + level, y1)), ...(middle < a ? [] : [seat])], ...same,
            },
            {
                id: `tab-${name}`, name: `${Name} Fold-in Flap`, polygon: both([[b, edge], [b + sideTuck, edge + sideTuck]]),
                hinge: hinge(at(b, edge), at(b, W - edge)), parentId: `inner-${name}`, foldAngle: -90, foldStage: STAGES.sides, stackLayer: -2, ...same,
            },
        );
    }
    return panels;
}

/** The insert, its platform's corner at (`x0`, `y0`): the platform with its window, and the legs, shelf and side flaps it stands on. */
function insertPanels(s: Sizes, x0: number, y0: number): Panel[] {
    const { across, along, wing, tongue, leg, shelf, lip, lipIn, lean, round: r, tab, tabOut } = s;
    const same = { side: 'outside' as const, part: 'insert' as const };
    const [x1, y1, mid] = [x0 + across, y0 + along, y0 + along / 2];
    const line = (y: number) => hinge(pt(x0, y), pt(x1, y));
    const down = STAGES.walls;
    const box = (id: string, name: string, parentId: string, from: number, to: number, at: number, foldStage: [number, number], extra: Partial<Panel> = {}): Panel =>
        ({ id, name, parentId, polygon: between(x0, x1, from, to), hinge: line(at), foldAngle: -90, foldStage, ...same, ...extra });
    /** The tab beside the platform: its outline from the top of its crease down, `u` out from the platform. */
    const q = tabOut / 2;
    const bump = [
        pt(0, mid - tab / 2), ...arcPoints(pt(tabOut - q, mid - tab / 2 + q), q, -QUARTER, 0, 6), ...arcPoints(pt(tabOut - q, mid + tab / 2 - q), q, 0, QUARTER, 6), pt(0, mid + tab / 2),
    ];
    const [left, right] = [bump.map((p) => pt(x0 - p.x, p.y)), bump.map((p) => pt(x1 + p.x, p.y))];
    // The thumb tongue on the front edge, which goes into the slot in the drawer's wall.
    const centre = (x0 + x1) / 2;
    const thumb = [...arcPoints(pt(centre + tongue / 2 - 1, y1), 1, 0, QUARTER, 4), ...arcPoints(pt(centre - tongue / 2 + 1, y1), 1, QUARTER, Math.PI, 4)];
    const [w, h] = s.window;
    const c = Math.min(2, w / 4, h / 4);
    const corner = (sx: 1 | -1, sy: 1 | -1, from: number) => arcPoints(pt(centre + sx * (w / 2 - c), mid + sy * (h / 2 - c)), c, from, from + QUARTER, 6);
    const panels: Panel[] = [
        {
            id: 'insert-top', name: 'Insert Platform', foldAngle: 0, ...same,
            polygon: [pt(x0, y0), pt(x1, y0), ...right, pt(x1, y1), ...thumb, pt(x0, y1), ...left.reverse()],
            holes: [[...corner(1, 1, 0), ...corner(-1, 1, QUARTER), ...corner(-1, -1, Math.PI), ...corner(1, -1, 3 * QUARTER)]],
        },
        box('insert-back', 'Insert Back', 'insert-top', y0 - leg, y0, y0, down),
        box('insert-shelf', 'Insert Shelf', 'insert-back', y0 - leg - shelf, y0 - leg, y0 - leg, [0.3, 0.6]),
        box('insert-front', 'Insert Front', 'insert-top', y1, y1 + leg, y1, [0.6, 0.8], {
            polygon: [pt(x0, y1), ...[...thumb].reverse(), pt(x1, y1), pt(x1, y1 + leg), pt(x0, y1 + leg)],
            hingeGaps: [hinge(pt(centre - tongue / 2, y1), pt(centre + tongue / 2, y1))],
        }),
        box('insert-lip', 'Insert Fold-in Flap', 'insert-front', 0, 0, y1 + leg, [0.8, 1], {
            polygon: [pt(x0, y1 + leg), pt(x0 + lipIn, y1 + leg + lip), pt(x1 - lipIn, y1 + leg + lip), pt(x1, y1 + leg)],
        }),
    ];
    // The side flaps, their two outer corners rounded.
    const slope = Math.atan2(lean, wing);
    const run = r * Math.tan((QUARTER - slope) / 2);
    for (const [where, edge, sx, tabs] of [['left', x0, -1, left], ['right', x1, 1, [...right].reverse()]] as const) {
        const upper = arcPoints(pt(wing - r, lean + run), r, -QUARTER + slope, 0, 16);
        const outline = [pt(0, 0), ...upper, ...upper.map((p) => pt(p.x, along - p.y)).reverse(), pt(0, along)];
        // Both tabs run up the sheet here (`left` was turned round above).
        panels.push({
            id: `insert-${where}`, name: `Insert ${where === 'left' ? 'Left' : 'Right'} Side Flap`,
            polygon: [...outline.map((p) => pt(edge + sx * p.x, y0 + p.y)), ...tabs],
            hinge: hinge(pt(edge, y0), pt(edge, y1)), hingeGaps: [hinge(pt(edge, mid - tab / 2), pt(edge, mid + tab / 2))],
            parentId: 'insert-top', foldAngle: -90, foldStage: [0.3, 0.5], ...same,
        });
    }
    return panels;
}

export function giftDrawerInsertPanels(params: BoxParams): Panel[] {
    const s = giftDrawerInsertSizes(params);
    // Side by side, their bleeds touching: the sleeve, the drawer and the insert, their floors level.
    const reach = 2 * s.high + s.rim + s.t + s.sideTuck;
    return [
        ...sleevePanels(s, -reach - 2 * s.apart - s.lining - s.L, (s.width - s.W) / 2),
        ...drawerPanels(s),
        ...insertPanels(s, s.length + reach + 2 * s.apart + s.wing, (s.width - s.along) / 2),
    ];
}

export function generateGiftDrawerInsert(params: BoxParams): DielineResult {
    const { L, W, H, t, bleed, chamfer, width, high, rim, deep, tuck } = giftDrawerInsertSizes(params);
    const room = folderRoom(t);
    const size = (length: number, width: number, depth: number) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    const parts = ['sleeve', 'drawer', 'insert'];
    const result = buildDielineResult(giftDrawerInsertPanels(params), {
        parts,
        combinedSheet: true,
        bleed,
        sizes: {
            // As Pacdora's Info gives them: 100 × 80 × 40 mm inside, 101 × 81 × 42 mm outside.
            inner: size(L - room, W - room, H - room - t),
            knife: size(L, W, H),
            outer: size(L - room + 2 * t, W - room + 2 * t, H - room + 3 * t),
            foldOffset: round(t, 2),
        },
    });
    // The pieces' bleeds touch: each keeps its own outline.
    const bleeds = parts.flatMap((part) => offset(union(result.panels.filter((p) => p.part === part).map((p) => p.polygon)), bleed));
    // From the sleeve's glue flap down to the drawer's last flap; the two floors are level at their middles.
    // The order is found from the last digits read in 0.27, 0.35 and 0.55 mm. In 0.33 mm Pacdora writes 322.38, this gives 322.39.
    return withHeightOf({ ...result, bleedPath: polygonsToPath(bleeds) }, [chamfer, W, H, width, high, rim, deep, tuck, (W - width) / 2]);
}
