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


/**
 * Pacdora 128091 "Gift tray drawer box" (120 x 60 x 160 mm Manufacture,
 * white 350g at 0.5 mm, white custom 0.2-0.5): two pieces, read off the
 * 2026-12-28 DXFs at t=0.5 (default, also the max) and t=0.2 (min); the
 * third download duplicated the 0.5 sheet. Each DXF holds the drawing
 * twice, the second copy offset (+30, +60); the sizes below are the
 * origin copy only (an earlier reading added the offset to the tray).
 *
 * Tray (309 x 375.5 at t=0.5, 309.6 wide at t=0.2): base depth x length
 * (160 x 120) with a 107 x 80 creased window and diagonal cuts to its
 * centre; back wall 59.5 and front wall 60, both with 38-wide shaped
 * ears; right wall 60 with a rounded lock flap (14.25 wide at t=0.5,
 * 14.7 at t=0.2); no left wall — instead a lid panel (160 x 120) hinged
 * on the front wall, with its own 60 side wall, matching lock flap and
 * a 16 trapezoid end flap. Sleeve (161 x 398.07 at t=0.5, 160.4 x
 * 397.88 at t=0.2): width depth + 2t, strip 61 / 121.5 / 61.5 / 121.5 /
 * 16 trapezoid end flap (381.5 of strip) with two 32-wide mushroom lock
 * tabs and matching slots in the end flap. Other material categories,
 * intermediate thicknesses and other sizes were not read on Pacdora;
 * the formulas below follow the two measured boards only.
 */
export const isGiftTrayDrawer128091 = (params: BoxParams) =>
    params.style === 'gift-drawer-insert' && !!params.giftTrayDrawer128091;

function generateGiftTrayDrawer128091(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    // Length probe 2026-12-29 (sess-709248297): lock flap 14.25 wide
    // at L 110/120 and 19.25 at L 130 (t=0.5), i.e. it grows past the
    // default length; the slope between/above those points is unread.
    const lockW = Math.max(5, 15 - 1.5 * t + Math.max(0, L - 120) / 2);
    const lidX = lockW + W;
    const baseX = lidX + t;
    const earW = Math.min(38, W * 0.7);
    const panels: Panel[] = [];
    const add = (panel: Panel) => panels.push(panel);
    // Tray rows, top to bottom: back wall, base, front wall, lid, end flap.
    const backH = W - 0.5;
    const yBase = backH;
    const yFront = yBase + L;
    const yLid = yFront + W;
    const yEnd = yLid + L;
    const trayH = yEnd + 16;
    const trayW = baseX + D + W + lockW;
    add({ id: 'tray-base', name: 'Tray Base', polygon: between(baseX, baseX + D, yBase, yFront), foldAngle: 0, side: 'outside', part: 'drawer' });
    const wall = (id: string, name: string, x0: number, x1: number, y0: number, y1: number, parentId: string, hingeLine: { a: Pt; b: Pt }, stage: [number, number]) =>
        add({ id, name, polygon: between(x0, x1, y0, y1), hinge: hingeLine, parentId, foldAngle: 90, foldStage: stage, side: 'outside', part: 'drawer' });
    wall('tray-back', 'Tray Back Wall', baseX, baseX + D, 0, yBase, 'tray-base', hinge(pt(baseX, yBase), pt(baseX + D, yBase)), [0, 0.3]);
    wall('tray-front', 'Tray Front Wall', baseX, baseX + D, yFront, yLid, 'tray-base', hinge(pt(baseX, yFront), pt(baseX + D, yFront)), [0, 0.3]);
    wall('tray-right', 'Tray Right Wall', baseX + D, baseX + D + W, yBase, yFront, 'tray-base', hinge(pt(baseX + D, yBase), pt(baseX + D, yFront)), [0, 0.3]);
    // Lid hinged on the front wall's top edge, folding over the base.
    add({
        id: 'tray-lid', name: 'Tray Lid', polygon: between(lidX, lidX + D, yLid, yEnd),
        hinge: hinge(pt(lidX, yLid), pt(lidX + D, yLid)), parentId: 'tray-front',
        foldAngle: 90, foldStage: [0.45, 0.7], side: 'outside', part: 'drawer',
    });
    wall('tray-lid-side', 'Tray Lid Side Wall', lockW, lidX, yLid, yEnd, 'tray-lid', hinge(pt(lidX, yLid), pt(lidX, yEnd)), [0.55, 0.8]);
    const taper = Math.min(4.29, D * 0.05);
    add({
        id: 'tray-lid-end', name: 'Tray Lid End Flap',
        polygon: [pt(lidX + t, yEnd), pt(lidX + D, yEnd), pt(lidX + D - taper, trayH), pt(lidX + t + taper, trayH)],
        hinge: hinge(pt(lidX, yEnd), pt(lidX + D, yEnd)), parentId: 'tray-lid',
        foldAngle: 90, foldStage: [0.6, 0.85], side: 'outside', part: 'drawer',
    });
    // Shaped ears on the front and back walls (38 wide at the default,
    // rounded outer corner, sloping top and bottom edges).
    const ear = (id: string, name: string, parentId: string, hingeX: number, dir: 1 | -1, y0: number, y1: number, flip: boolean) => {
        const w = dir > 0 && parentId === 'tray-back' ? earW - t : earW;
        const h = y1 - y0;
        // The shaped detail scales with the ear below its 38 mm DXF
        // width; fixed offsets crossed over each other on narrow boxes.
        const s = Math.min(1, w / 38);
        const at = (u: number, v: number) => pt(hingeX + dir * u, flip ? y1 - v : y0 + v);
        const polygon = [
            at(0, 0.3), at(6 * s, 0.3), at(9 * s, 3.3), at(w - 7 * s, h * 0.14), at(w - 2 * s, h * 0.2),
            at(w, h * 0.28), at(w, h - 4), at(3.5 * s, h - 3), at(0, h - 0.3),
        ];
        add({
            id, name, polygon: dir > 0 ? polygon : polygon.reverse(),
            hinge: hinge(pt(hingeX, y0), pt(hingeX, y1)), parentId,
            foldAngle: 90, foldStage: [0.25, 0.5], side: 'inside', part: 'drawer',
        });
    };
    ear('tray-back-left-ear', 'Tray Back Left Ear', 'tray-back', baseX, -1, 0, backH, true);
    ear('tray-back-right-ear', 'Tray Back Right Ear', 'tray-back', baseX + D, 1, 0, backH, true);
    ear('tray-front-left-ear', 'Tray Front Left Ear', 'tray-front', baseX, -1, yFront, yLid, false);
    ear('tray-front-right-ear', 'Tray Front Right Ear', 'tray-front', lidX + D, 1, yFront, yLid, false);
    // Rounded lock flaps: on the tray's right wall and the lid's side wall.
    const lockFlap = (id: string, name: string, parentId: string, hingeX: number, dir: 1 | -1, y0: number, y1: number) => {
        const outerX = hingeX + dir * lockW;
        const r = Math.min(10, Math.max(8, lockW - 9.25), (y1 - y0) * 0.2);
        const polygon = [
            pt(hingeX, y0 + 0.5), pt(outerX - dir * r, y0 + 0.5),
            ...arcPoints(pt(outerX - dir * r, y0 + 0.5 + r), r, -Math.PI / 2, dir > 0 ? 0 : -Math.PI, 6),
            pt(outerX, y1 - 0.5 - r),
            ...arcPoints(pt(outerX - dir * r, y1 - 0.5 - r), r, dir > 0 ? 0 : Math.PI, Math.PI / 2, 6),
            pt(hingeX, y1 - 0.5),
        ];
        add({
            id, name, polygon: dir > 0 ? polygon : polygon.reverse(),
            hinge: hinge(pt(hingeX, y0), pt(hingeX, y1)), parentId,
            foldAngle: 90, foldStage: [0.4, 0.65], side: 'inside', part: 'drawer',
            creases: [{ a: pt(hingeX - dir * 1.5 * t, y0 + Math.min(8, (y1 - y0) * 0.2)), b: pt(hingeX - dir * 1.5 * t, y1 - Math.min(8, (y1 - y0) * 0.2)) }],
        });
    };
    lockFlap('tray-right-lock', 'Tray Right Lock Flap', 'tray-right', baseX + D + W, 1, yBase, yFront);
    lockFlap('tray-lid-lock', 'Tray Lid Lock Flap', 'tray-lid-side', lockW, -1, yLid, yEnd);
    // Creased window in the base (107 x 80 at the default) with diagonal
    // cuts from its corners to the centre; it is not a through hole.
    const winW = Math.max(10, D - 53);
    const winH = Math.max(10, L - 40);
    const wx = baseX + (D - winW) / 2;
    const wy = yBase + (L - winH) / 2;
    const base = panels.find((q) => q.id === 'tray-base')!;
    base.creases = [
        { a: pt(wx, wy), b: pt(wx + winW, wy) }, { a: pt(wx + winW, wy), b: pt(wx + winW, wy + winH) },
        { a: pt(wx + winW, wy + winH), b: pt(wx, wy + winH) }, { a: pt(wx, wy + winH), b: pt(wx, wy) },
    ];
    base.slits = [
        hinge(pt(wx, wy), pt(wx + winW, wy + winH)),
        hinge(pt(wx + winW, wy), pt(wx, wy + winH)),
    ];
    // Sleeve strip beside the tray: two mushroom lock tabs, then side /
    // face / side / face and the trapezoid end flap with tab slots.
    const sleeveW = D + 2 * t;
    // Depth probes 2026-12-29: sleeve tab height 18.57/16.57/17.57 at
    // D 150/160/170 (t=0.5); between those points is interpolation.
    const tabH = 16.25 + 0.64 * t + (D < 160 ? (160 - D) / 5 : (D - 160) / 10);
    // Sleeve sits 20 right of the tray in every DXF (default included:
    // tray 309 + 20 + sleeve 161 = 490 overall, not 500).
    const sleeveX = trayW + 20;
    const sleeveSeq: [string, string, number][] = [
        ['side-2', 'Sleeve Side 2', W + 1],
        ['face-2', 'Sleeve Face 2', L + 1.5],
        ['side', 'Sleeve Side', W + 1.5],
        ['face', 'Sleeve Face', L + 1.5],
    ];
    let sy = tabH;
    sleeveSeq.forEach(([key, name, height], i) => {
        panels.push({
            id: `sleeve-${key}`,
            name,
            polygon: between(sleeveX, sleeveX + sleeveW, sy, sy + height),
            ...(i === 0 ? { foldAngle: 0 } : {
                hinge: hinge(pt(sleeveX, sy), pt(sleeveX + sleeveW, sy)),
                parentId: `sleeve-${sleeveSeq[i - 1][0]}`,
                foldAngle: 90,
                foldStage: [0.3 + i * 0.12, 0.55 + i * 0.12] as [number, number],
            }),
            side: 'outside',
            part: 'sleeve',
        });
        sy += height;
    });
    // Mushroom tabs: centres 32.75 either side of the sleeve centre at
    // the DXF width (outer tab edge 50.37 from centre). On a narrower
    // sleeve the whole tab pair scales down to stay inside the sleeve
    // width instead of widening the sheet past depth + 2t; the driver
    // at other sizes was not read on Pacdora.
    // Tab base width 35/32/34 at D 150/160/170, and a single centred
    // tab at D 150 against the pair at 160/170 (threshold unread).
    const tabBaseExtra = D < 160 ? (160 - D) * 0.3 : (D - 160) * 0.2;
    const tabScale = Math.min(1, sleeveW / 100.74) * (32 + tabBaseExtra) / 32;
    const tabCentres = D < 155
        ? [sleeveX + sleeveW / 2]
        : [sleeveX + sleeveW / 2 - 32.75 * tabScale, sleeveX + sleeveW / 2 + 32.75 * tabScale];
    add({
        id: 'sleeve-end', name: 'Sleeve End Flap',
        polygon: [pt(sleeveX, sy), pt(sleeveX + sleeveW, sy), pt(sleeveX + sleeveW - taper, sy + 16), pt(sleeveX + taper, sy + 16)],
        hinge: hinge(pt(sleeveX, sy), pt(sleeveX + sleeveW, sy)), parentId: 'sleeve-face',
        foldAngle: 90, foldStage: [0.75, 0.95], side: 'outside', part: 'sleeve',
        slits: tabCentres.map((cx) => hinge(pt(cx - 15.7 * tabScale, sy + 1.3), pt(cx + 15.7 * tabScale, sy + 1.3))),
    });
    tabCentres.forEach((cx, i) => {
        const at = (u: number, v: number) => pt(cx + u * tabScale, tabH - v);
        add({
            id: `sleeve-tab-${i + 1}`,
            name: `Sleeve Lock Tab ${i + 1}`,
            polygon: [
                at(-16, 0), at(-17.48, 2.69), at(-17.62, 3.53), at(-14.61, tabH - 2.19),
                at(-11.72, tabH), at(11.72, tabH), at(14.61, tabH - 2.19), at(17.62, 3.53),
                at(17.48, 2.69), at(16, 0),
            ],
            hinge: hinge(pt(cx - 16 * tabScale, tabH), pt(cx + 16 * tabScale, tabH)), parentId: 'sleeve-side-2',
            foldAngle: -90, foldStage: [0.8, 1], side: 'outside', part: 'sleeve',
        });
    });
    const size = (length: number, width: number, depth: number) => ({ length: round(length, 2), width: round(width, 2), depth: round(depth, 2) });
    // Bleed per material like the folding family: paper 3 (the DXF
    // reading), corrugated 5. The stock reaches here via
    // drawingForMaterial on fresh and saved designs alike; thickness
    // past the paper customs is the fallback for older saved designs.
    const bleed = params.measuredEditorStock?.startsWith('corrugated') || t > 0.8 ? 5 : 3;
    return { ...buildDielineResult(panels, {
        parts: ['drawer', 'sleeve'],
        combinedSheet: true,
        bleed,
        sheetLabels: [
            { text: 'Gift tray', x: 0, y: -8, width: trayW },
            { text: 'Sleeve', x: sleeveX, y: -8, width: sleeveW },
        ],
        sizes: {
            inner: size(L - 2 * t, W - 2 * t, D - 2 * t),
            knife: size(L, W, D),
            outer: size(L + 1.5, W + 1.5, D + 2 * t),
            foldOffset: round(t, 2),
        },
    }), dxfBleed: true };
}

export function generateGiftDrawerInsert(params: BoxParams): DielineResult {
    if (isGiftTrayDrawer128091(params)) return generateGiftTrayDrawer128091(params);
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
