import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { hexLidGrowth } from '../flapSpecs';
import { bounds, mergeSegments, polygonEdges, pt, round, segmentsToPath, translate } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';
import { hex161080Profile } from './hex161080Profile';

/** Degrees between neighbouring walls of a hexagon. */
const TURN = 60;
/** What a corner flap loses towards the base per mm of its length: it is cut along the next wall's edge. */
const SLOPE = Math.tan((30 * Math.PI) / 180);
const NAMES = ['Back', 'Right Back', 'Right Front', 'Front', 'Left Front', 'Left Back'];

/**
 * When each piece folds, from flat to a finished tray: one step ends before the next starts, in the
 * order of Pacdora's 3D. The walls with corner flaps stand up, their flaps turn in, the other three
 * walls close round them, the fold-in flaps bend, and the six inner walls go down inside.
 */
export const HEX_TRAY_STAGES = {
    flapped: [0, 0.24] as [number, number],
    corner: [0.24, 0.43] as [number, number],
    plain: [0.43, 0.65] as [number, number],
    tab: [0.65, 0.73] as [number, number],
    inner: [0.73, 1] as [number, number],
};
const STAGES = HEX_TRAY_STAGES;

type Tray = { side: number; height: number; inner: number; corner: number; tab: number };
type Shared = { stagger: boolean; t: number; angle: number; relief: number; inset: number };

/**
 * A hexagon tray with double walls, its base's middle at (0, 0). Every second wall, from the back one
 * round, has a corner flap at each end that goes between the next wall and its inner wall. The inner
 * walls end in a flap that lies on the base; those over the corner flaps are a little narrower.
 */
function hexTray(part: 'lid' | 'base', { side, height, inner, corner, tab }: Tray, { stagger, t, angle, relief, inset }: Shared): Panel[] {
    const prefix = part === 'lid' ? 'lid-' : '';
    const label = part === 'lid' ? 'Lid' : 'Base';
    const rise = (side * Math.sqrt(3)) / 2;
    // Clockwise on the sheet from the back's left end.
    const corners = [pt(-side / 2, -rise), pt(side / 2, -rise), pt(side, 0), pt(side / 2, rise), pt(-side / 2, rise), pt(-side, 0)];
    const root = `${prefix}base`;
    const shared = corner / Math.cos((30 * Math.PI) / 180);
    const panels: Panel[] = [{ id: root, name: label, polygon: corners, foldAngle: 0, side: 'outside', part }];

    corners.forEach((c, i) => {
        const e = corners[(i + 1) % 6];
        const u = pt((e.x - c.x) / side, (e.y - c.y) / side);
        /** A point `along` the wall's crease and `out` from the base. */
        const at = (along: number, out: number): Pt => pt(c.x + u.x * along + u.y * out, c.y + u.y * along - u.x * out);
        const flapped = i % 2 === 0;
        const [wall, name] = [`${prefix}wall-${i}`, `${label} ${NAMES[i]}`];
        panels.push({
            id: wall,
            name: `${name} Wall`,
            // A corner flap is cut along each side of the walls between, to this point: both have it, so it is one cut.
            polygon: flapped
                ? [at(0, 0), at(0, height), at(side, height), at(side, 0)]
                : [at(0, 0), at(0, shared), at(0, height), at(side, height), at(side, shared), at(side, 0)],
            hinge: hinge(at(0, 0), at(side, 0)),
            parentId: root,
            foldAngle: 90,
            foldStage: flapped ? STAGES.flapped : STAGES.plain,
            side: 'outside',
            part,
        });
        if (flapped) {
            const top = height - t;
            const flap = (end: 'left' | 'right', x: number, dir: 1 | -1): Panel => ({
                id: `${prefix}corner-${i}-${end}`,
                name: `${name} Corner Flap ${end === 'left' ? 'Left' : 'Right'}`,
                polygon: [at(x, 0), at(x, top), at(x + dir * corner, top), at(x + dir * corner, corner * SLOPE)],
                hinge: hinge(at(x, 0), at(x, top)),
                parentId: wall,
                foldAngle: TURN,
                foldStage: STAGES.corner,
                side: 'inside',
                part,
            });
            panels.push(flap('left', 0, -1), flap('right', side, 1));
        }

        // Six long returns swinging together cross at the centre of this
        // tray. Fold opposing pairs during the same inner-wall stage.
        const [start, end] = STAGES.inner;
        const pair = i % 3, span = (end - start) / 3;
        const o = flapped ? 0 : inset;
        const foot = height + inner;
        panels.push({
            id: `${prefix}inner-${i}`,
            name: `${name} Inner Wall`,
            polygon: flapped
                ? [at(0, height), at(0, foot), at(side, foot), at(side, height)]
                : [at(0, height), at(o, height + relief), at(o, foot), at(side - o, foot), at(side - o, height + relief), at(side, height)],
            hinge: hinge(at(0, height), at(side, height)),
            parentId: wall,
            foldAngle: 180,
            foldStage: stagger ? [start + pair * span, start + (pair + 1) * span] : STAGES.inner,
            side: 'inside',
            // Face down on the wall: where corner flaps lie in between, a board further from it.
            ...(flapped ? {} : { stackLayer: -1 }),
            part,
        });
        const slant = tab * Math.tan((angle * Math.PI) / 180);
        panels.push({
            id: `${prefix}tab-${i}`,
            name: `${name} Fold-in Flap`,
            polygon: [at(o, foot), at(o + slant, foot + tab), at(side - o - slant, foot + tab), at(side - o, foot)],
            hinge: hinge(at(o, foot), at(side - o, foot)),
            parentId: `${prefix}inner-${i}`,
            foldAngle: -90,
            foldStage: STAGES.tab,
            side: 'inside',
            part,
        });
    });
    return panels;
}

const moved = (panels: Panel[], dy: number): Panel[] =>
    panels.map((p) => ({
        ...p,
        polygon: translate(p.polygon, 0, dy),
        ...(p.hinge ? { hinge: { a: pt(p.hinge.a.x, p.hinge.a.y + dy), b: pt(p.hinge.b.x, p.hinge.b.y + dy) } } : {}),
    }));

/**
 * Hexagon box with a separate lid (Pacdora 161080, from its 61.6 × 45.6 mm sheet in 0.5 mm board): two
 * double-walled trays, the lid above the base on the sheet. Regular, so sized by its side (`length`)
 * and height (`depth`), crease to crease; `width` is ignored (lib/dieline/size.ts).
 */
export function hexLidBasePanels(params: BoxParams): Panel[] {
    const { L, D, t } = dims(params);
    const f = resolveFlaps(params);
    const reference = hex161080Profile(params);
    const common: Shared = { stagger: !!reference, t, angle: f.tabAngle, relief: f.innerRelief, inset: f.foldOffset };
    const lid = hexTray('lid', { side: L + (reference?.growth ?? hexLidGrowth(t)), height: f.lidDepth, inner: f.lidInnerWall, corner: f.lidCornerFlap, tab: f.lidTab }, common);
    const base = hexTray('base', { side: L, height: D, inner: f.innerWall, corner: f.cornerFlap, tab: f.tab }, common);
    const [a, b] = [lid, base].map((g) => bounds(g.map((p) => p.polygon)));
    return [...lid, ...moved(base, a.maxY + f.partGap - b.minY)];
}

/** Inside and outside as Pacdora gives them, in boards: 3.2 off the side and 1.2 off the height, 0.8 on both. */
export function generateHexLidBase(params: BoxParams): DielineResult {
    const { L, D, t } = dims(params);
    const size = (side: number, height: number) => ({ length: round(L + side * t), width: round(L + side * t), depth: round(D + height * t) });
    const reference = hex161080Profile(params);
    const panels = hexLidBasePanels(params);
    const sheet = buildDielineResult(panels, {
        parts: ['lid', 'base'],
        combinedSheet: true,
        bleed: resolveFlaps(params).bleed,
        tidyBleed: !!reference || params.flapSizes?.bleed !== undefined,
        sizes: { inner: size(-3.2, -1.2), knife: size(0, 0), outer: size(0.8, 0.8), foldOffset: round(t) },
    });
    if (!reference) return sheet;
    // Print exports use the lid and base separately. Each needs the same
    // full-precision cuts as the combined drawing, in its own coordinates.
    const partPaths = Object.fromEntries(['lid', 'base'].map(part => {
        const tray = panels.filter(p => p.part === part);
        const print = buildDielineResult(tray, { bleed: sheet.bleed, tidyBleed: true });
        return [part, {
            cutPath: knife(tray), creasePaths: print.creasePaths,
            bleedPath: sheet.bleed ? print.bleedPath : '',
        }];
    }));
    // 161080 measures each tray from the editor origin, not the two outermost
    // tab tips. Across the 18 captured profiles the lid inset on each side
    // is 4 / sqrt(3) and the base inset is half the board thickness.
    const frame = bounds(panels.map(p => p.polygon));
    const editorStack = ['lid', 'base'].map(part => {
        const tray = bounds(panels.filter(p => p.part === part).map(p => p.polygon));
        const x = part === 'lid' ? 4 / Math.sqrt(3) : t / 2;
        return { part, x, y: tray.minY - frame.minY, width: frame.width - 2 * x, height: tray.height };
    });
    return { ...sheet, editorStack, cutPath: knife(panels), partPaths, dxfBleed: true, bleedPath: sheet.bleed ? sheet.bleedPath : '' };
}

function knife(panels: Panel[]) {
    // Remove the hinges before rounding any endpoints. On the slanted
    // walls the short corner flaps share part of a long edge. Rounding
    // first can leave a second knife line over a scored hinge.
    const { minX, minY } = bounds(panels.map(p => p.polygon));
    const local = (q: Pt) => pt(q.x - minX, q.y - minY);
    const edges = panels.flatMap(p => polygonEdges(p.polygon.map(local)));
    const scores = panels.flatMap(p => p.hinge ? [hinge(local(p.hinge.a), local(p.hinge.b))] : []);
    return segmentsToPath(mergeSegments(edges, scores));
}
