import nativeBleed from '../reference/bleed-152210-5mm.json';
import { easy152210Stock } from './easy152210Profile';
import { svgPathToPolylines } from '../svgPath';
import { flipTopBleed } from './flipTopBleed';
import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { arcPoints, polygonsToPath, pt, round, segmentToPath, union } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, hinge } from './parts';

/**
 * When each piece folds, from flat to shut, in the order of Pacdora's 3D: the base's end flaps stand up and the
 * side walls' own ones, still flat on the table; the hooks on those swing in and lock (the back ones just ahead,
 * so that they do not go through each other); the halves of the top stand up against the hooks, their inner
 * panels turn right over and down the other side, the tuck strip along the wall; last both walls swing up
 * together and the two halves meet over the box.
 */
export const FLIP_TOP_STAGES = {
    end: [0, 0.14] as [number, number],
    flap: [0.14, 0.28] as [number, number],
    hookBack: [0.28, 0.38] as [number, number],
    hookFront: [0.38, 0.48] as [number, number],
    top: [0.48, 0.71] as [number, number],
    strip: [0.71, 0.8] as [number, number],
    inner: [0.71, 0.87] as [number, number],
    side: [0.87, 1] as [number, number],
};
const STAGES = FLIP_TOP_STAGES;

/**
 * What Pacdora 152210 does with the board's thickness (Manufacture dimensions; measured on its sheet at 0.5,
 * 0.8, 1, 1.1, 1.2, 1.5, 1.6, 1.8, 2, 2.5 and 3 mm, see docs/pacdora-reverse-engineering/easy-flip-top-152210.md).
 * The base, the side walls and the halves of the top keep their size; what moves is:
 *  - `inset`: how far the base's end creases and the hooks' creases stand in from the walls' — the board up to
 *    1.5 mm, then 1 mm, growing again a millimetre behind the board;
 *  - `spine`: from boards over 1 mm on, the inner top hangs from a double crease, two boards apart.
 */
export function flipTopEasyBoard(t: number) {
    const tenth = (v: number) => Math.round(v * 10 + 1e-6) / 10;
    const inset = t <= 1.5 ? t : Math.max(1, t - 1);
    const thick = t > 1.5;
    return {
        inset,
        spine: t > 1 ? 2 * t : 0,
        /** The round at the base's corners: its radius, and how far inside the side wall's crease its middle is. */
        round: inset,
        roundIn: tenth(inset / 3),
        /** The round between a side wall's flap and its hook. */
        relief: Math.min(Math.max(Math.round(24 * t + 1e-6) / 20, t + 0.15), 1.5 + 0.5 * t),
        /** What the gap beside the hooks and the flaps' feet gain on a 0.5 mm board's. */
        gapMore: Math.max(0, t - 0.5),
        footMore: thick ? 1 : 0,
        ease: Math.max(2, 1.5 * t),
        overhang: t <= 0.5 ? t : Math.max(0.5, tenth(t / 2)),
        slot: 1.2 * t,
        slotDeep: thick ? 2 : 1.5,
    };
}

/**
 * Easy flip top box (Pacdora 152210, from its 100.6 × 150.6 × 101.1 mm sheet in 0.5 mm board): the base in
 * the middle of the sheet, a side wall and half of the top on each side of it. Sized crease to crease. The
 * origin is the base's middle.
 */
export function flipTopEasyPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const board = flipTopEasyBoard(t);
    // 152210 Manufacture, named stock readings in easy-flip-top-152210.md.
    // The lightest papers have a square joint, with both score insets zero.
    const fresh = params.flapSizes?.standard;
    const paper = fresh && t < .56;
    const measured = easy152210Stock(params);
    const measuredPaper = paper && measured;
    if (measured && t > 1) board.ease = t * 1.5;
    const square = paper && t < .335; // 0.33 is square, a custom 0.34 is not
    const stockStep = Math.round(t * 20 + 1e-6) / 20;
    if (paper) {
        board.inset = square ? 0 : t;
        board.round = Math.max(.5, t);
        board.roundIn = t > .5 ? .15 : board.inset - .3;
        board.relief = square ? 0 : Math.min(.65, Math.round(26*t + 1e-6)/20);
        board.gapMore = stockStep - .5;
    }
    if (fresh && t <= 1) board.overhang = Math.round(t * 10 + 1e-6) / 10;
    if (fresh && Math.abs(t-1) < 1e-6) board.relief = 1.2;
    const { inset: c, spine } = board;
    /** A size the user has not set follows the board as Pacdora's does. */
    const own = (key: string) => (params.flapSizes as Record<string, number | undefined> | undefined)?.[key] !== undefined;
    const same = { side: 'outside' as const };
    const [hx, hy] = [L / 2, W / 2];
    const [half, inner] = [L / 2, L / 2 - t];

    // Corners, as `x` up the side wall from the base and `y` out from its end. One is a round between the base,
    // the side wall and their two end flaps, with a slant up the side wall's flap; the other is at the top, between
    // the side wall, its flap, the hook and the top.
    const R = own('baseRadius') ? f.baseRadius : board.round;
    const floorDot = pt(0, own('baseRaise') ? f.baseRaise - R : -board.roundIn);
    const foot = f.dustFoot - t + board.footMore + (paper && !own('dustFoot') ? Math.min(0, stockStep - .5) : 0);
    const rise = f.dustGap + (own('dustGap') ? 0 : board.gapMore);
    /** Where that slant touches the round at the base's corner. */
    const slant = (() => {
        const [dx, dy] = [foot - floorDot.x, rise - floorDot.y];
        const far = Math.hypot(dx, dy);
        const a = Math.atan2(dy, dx) - Math.acos(R / far);
        return { a, touch: pt(floorDot.x + R * Math.cos(a), floorDot.y + R * Math.sin(a)) };
    })();
    /** Where it crosses the flap's crease. */
    const start = foot + ((slant.touch.x - foot) * rise) / (rise - slant.touch.y);
    const topDot = own('dustRelief') ? Math.max(f.dustRelief, c) : board.relief;
    const notch = topDot + Math.sqrt(topDot * topDot - c * c);

    const panels: Panel[] = [];
    /** Where the base's end crease, a board in, meets the round; and where the side wall's starts. */
    const atEnd = -Math.PI + Math.asin(Math.min(1, (floorDot.y + c) / R));
    const [endIn, sideIn] = [-R * Math.cos(atEnd), R - floorDot.y];
    const ends = [['back', -1], ['front', 1]] as const;
    const sides = [['left', -1], ['right', 1]] as const;

    const baseCorner = (sx: number, sy: number) => {
        const points = arcPoints(floorDot, R, -Math.PI / 2, atEnd, 4).map((q) => pt(sx * (hx + q.x), sy * (hy + q.y)));
        return sx * sy > 0 ? points : [...points].reverse();
    };
    panels.push({ id: 'base', name: 'Base', polygon: [...baseCorner(-1, -1), ...baseCorner(1, -1), ...baseCorner(1, 1), ...baseCorner(-1, 1)], foldAngle: 0, ...same });

    for (const [end, sy] of ends) {
        const Name = end === 'back' ? 'Back' : 'Front';
        const at = (x: number, v: number) => pt(x, sy * (hy + v));
        const deep = D - 2 * t - c - spine;
        // An eighth of the flap's width on a 0.5 mm board; it gets smaller with the flap's height.
        const scaledRadius = f.tuckRadius * Math.min(1, (deep + c) / Math.max(1, D - 1));
        const namedRadius = paper ? (square ? 12.6 : 12.5) : Math.round((deep + c) * 1.25) / 10;
        const atReference = fresh && Math.abs(L-100.6)<1e-6 && Math.abs(D-101.1)<1e-6;
        const r = own('tuckRadius') ? f.tuckRadius : atReference ? namedRadius : scaledRadius;
        const edge = [...arcPoints(floorDot, R, atEnd, -Math.PI, 4), ...arcPoints(pt(-(fresh ? R : c) - r, deep - r), r, 0, Math.PI / 2, fresh ? 20 : 10)];
        panels.push({
            id: `end-${end}`,
            name: `${Name} Base Flap`,
            polygon: [...edge.map((q) => at(-hx - q.x, q.y)), ...edge.map((q) => at(hx + q.x, q.y)).reverse()],
            hinge: hinge(at(-hx + endIn, -c), at(hx - endIn, -c)),
            parentId: 'base',
            foldAngle: 90,
            foldStage: STAGES.end,
            ...same,
        });
    }

    for (const [side, sx] of sides) {
        const Name = side === 'left' ? 'Left' : 'Right';
        /** A point `u` up this side from the base, at `y` down the sheet. */
        const up = (u: number, y: number) => pt(sx * (hx + u), y);
        const low = arcPoints(floorDot, R, -Math.PI / 2, slant.a, 6);
        const shaped = (edge: { x: number; y: number }[]) => [...edge.map((q) => up(q.x, -(hy + q.y))), ...edge.map((q) => up(q.x, hy + q.y)).reverse()];
        const top = D + half;
        /** Where the inner top starts: past the double crease on a thick board. */
        const turn = top + spine;
        const tip = turn + inner;
        const ease = measured ? board.ease : Math.min(board.ease, inner * 0.04 * (board.ease / 2));
        const [inset, overhang, round] = [own('foldOffset') ? f.foldOffset : c, own('tabStep') ? f.tabStep : board.overhang, f.tabRadius];
        panels.push(
            {
                id: `side-${side}`,
                name: `${Name} Wall`,
                polygon: shaped([...low, pt(start, 0), pt(D, 0)]),
                hinge: hinge(up(0, -(hy - sideIn)), up(0, hy - sideIn)),
                parentId: 'base',
                foldAngle: 90,
                foldStage: STAGES.side,
                ...same,
            },
            { id: `top-${side}`, name: `${Name} Top`, polygon: shaped([pt(D, 0), pt(top, 0)]), hinge: hinge(up(D, -hy), up(D, hy)), parentId: `side-${side}`, foldAngle: 90, foldStage: STAGES.top, stackLayer: 0, ...same },
            ...(spine > 0
                ? [{ id: `spine-${side}`, name: `${Name} Top Fold`, polygon: shaped([pt(top, 0), pt(turn, 0)]), hinge: hinge(up(top, -hy), up(top, hy)), parentId: `top-${side}`, foldAngle: 90, foldStage: STAGES.inner, stackLayer: 0, ...same }]
                : []),
            {
                id: `inner-${side}`,
                name: `${Name} Inner Top`,
                // With zero inset the tab overhang belongs to the strip alone.
                // Including it here would double back over the inner edge.
                polygon: measuredPaper && square ? shaped([pt(turn, 0), pt(tip, 0)])
                    : shaped([pt(turn, 0), pt(turn + ease, -inset), pt(tip - c, -inset), pt(tip, overhang)]),
                hinge: hinge(up(turn, -hy), up(turn, hy)),
                parentId: spine > 0 ? `spine-${side}` : `top-${side}`,
                foldAngle: spine > 0 ? 90 : 180,
                foldStage: STAGES.inner,
                // Under the hooks, which are under the top: turned over, its layers count the other way.
                stackLayer: -2,
                ...same,
            },
            {
                id: `strip-${side}`,
                name: `${Name} Tuck Strip`,
                polygon: shaped([pt(tip, overhang), ...arcPoints(pt(tip + f.tab - round, overhang - round), round, Math.PI / 2, 0, fresh ? 8 : 5)]),
                hinge: hinge(up(tip, -(hy + overhang)), up(tip, hy + overhang)),
                parentId: `inner-${side}`,
                foldAngle: -90,
                foldStage: STAGES.strip,
                stackLayer: 0,
                ...same,
            },
        );

        for (const [end, sy] of ends) {
            const End = end === 'back' ? 'Back' : 'Front';
            /** A point `u` up this side, `v` out from the end of the side wall. */
            const at = (u: number, v: number) => pt(sx * (hx + u), sy * (hy + v));
            const r = f.cornerRadius;
            panels.push({
                id: `flap-${side}-${end}`,
                name: `${Name} ${End} Flap`,
                polygon: [
                    at(start, 0),
                    at(foot, rise),
                    ...arcPoints(pt(foot + r, half - r), r, Math.PI, Math.PI / 2, fresh ? 28 : 12).map((q) => at(q.x, q.y)),
                    at(D - c, half),
                    at(D - c, notch),
                    ...(topDot > 0 ? arcPoints(pt(D, topDot), topDot, Math.PI - Math.asin((notch - topDot) / topDot), 1.5 * Math.PI, fresh ? 20 : 8).slice(1).map((q) => at(q.x, q.y)) : []),
                ],
                hinge: hinge(at(start, 0), at(D, 0)),
                parentId: `side-${side}`,
                foldAngle: 90,
                foldStage: STAGES.flap,
                stackLayer: 0,
                ...same,
            });
            const front = end === 'front';
            panels.push({
                id: `hook-${side}-${end}`,
                name: `${Name} ${End} Hook`,
                polygon: hookShape(
                    {
                        t: c, half, W, rise, notch, length: f.wing, ease: board.ease,
                        // The slot centres follow the rounded dust gap, even at
                        // a square joint where the hook's crease inset is zero.
                        radius: f.wingRadius,
                        deep: board.slotDeep + (measuredPaper ? (stockStep - c) / 2 : 0),
                        segments: fresh ? 12 : 6,
                        slot: own('notchWidth') ? f.notchWidth : Math.max(Math.min(2, W * 0.03), board.slot),
                        // The slot stays as deep as it is in a 0.5 mm board, so the step follows the hook's width.
                        step: measured || own('wingNotch') ? f.wingNotch : paper ? f.wingNotch + .5 - stockStep : f.wingNotch - (c - 0.5) / 2 - (rise - f.dustGap) / 2 - (board.slotDeep - 1.5),
                    },
                    front,
                ).map((q) => at(D - c + q.x, q.y)),
                hinge: hinge(at(D - c, notch), at(D - c, half)),
                parentId: `flap-${side}-${end}`,
                foldAngle: 90,
                foldStage: front ? STAGES.hookFront : STAGES.hookBack,
                // The front hooks lie on the back ones.
                stackLayer: front ? 0 : 1,
                ...same,
            });
        }
    }
    return panels;
}

type Hook = { segments: number; t: number; half: number; W: number; rise: number; notch: number; length: number; slot: number; step: number; radius: number; ease: number; deep: number };

/**
 * A hook: `x` out from its crease at the end of the box, `y` in from the side wall. Its slot is at the middle
 * of the box's width, open to the middle of the top on the back hooks and to the side wall on the front ones.
 */
function hookShape({ segments, t, half, W, rise, notch, length, slot, step, radius, ease: lead, deep: sunk }: Hook, front: boolean): Pt[] {
    const [near, far] = [rise, half - t];
    const to = W / 2;
    const [from, end] = [to - slot, to + length];
    const mid = (near + far) / 2;
    const r = slot / 2;
    const deep = Math.min(sunk, (far - near) * 0.06 * (sunk / 1.5));
    const limit = Math.min(radius, (end - to) * 0.4, (far - near) * 0.2);
    // Drawn as a back hook, its slot open at `far`; a front one is the same the other way up.
    const bottom = mid + deep;
    const edge = [
        pt(from - limit, far),
        ...arcPoints(pt(from - limit, far - limit), limit, Math.PI / 2, 0, segments).slice(1),
        ...arcPoints(pt(from + r, bottom + r), r, Math.PI, 2 * Math.PI, segments + 2),
        ...arcPoints(pt(to + limit, far - step - limit), limit, Math.PI, Math.PI / 2, segments),
        ...arcPoints(pt(end - limit, far - step - limit), limit, Math.PI / 2, 0, segments),
        ...arcPoints(pt(end - limit, near + limit), limit, 0, -Math.PI / 2, segments),
    ];
    const ease = Math.min(lead, rise);
    if (!front) return [pt(0, notch), pt(0, half), pt(ease, far), ...edge, pt(rise, near)];
    const turned = edge.map((q) => pt(q.x, near + far - q.y)).reverse();
    return [pt(0, notch), pt(0, half), pt(ease, far), ...turned, pt(rise, near)];
}

export function generateFlipTopEasy(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const size = (length: number, width: number, depth: number) => ({ length: round(length), width: round(width), depth: round(depth) });
    const out = t - 0.1;
    const row = easy152210Stock(params);
    const measuredMargin = row && row.bleedMm === f.bleed;
    const sheet = buildDielineResult(flipTopEasyPanels(params), {
        bleed: measuredMargin ? 0 : f.bleed,
        tidyBleed: params.flapSizes?.bleed !== undefined,
        sizes: {
            // As Pacdora gives them: 100 × 150 × 100 mm inside, 101 × 151 × 101.5 mm outside.
            inner: size(L - t - 0.1, W - t - 0.1, D - 2 * t - 0.1),
            knife: size(L, W, D),
            outer: size(L + out, W + out, D + out),
            foldOffset: round(t),
        },
    });
    if (params.flapSizes?.standard) {
        if (row && t < .335) {
            // On the square joint the strip's outer ends coincide with the
            // score. Subtracting all hinge lines loses these four short cuts.
            sheet.cutPath = polygonsToPath(union(sheet.panels.map(p => p.polygon)));
            sheet.creasePaths = sheet.panels.flatMap(p => p.hinge ? [segmentToPath(p.hinge)] : []);
        }
        if (measuredMargin) {
            sheet.bleed = row.bleedMm;
            const margin = svgPathToPolylines(row.bleed, { precise: true });
            sheet.bleedPath = polygonsToPath(margin.map(c => c.pts.map(p => pt(p.x - row.bleedMm, p.y - row.bleedMm))));
        }
        sheet.dxfBleed = !!sheet.bleed;
        if (!sheet.bleed) sheet.bleedPath = '';
        if (sheet.bleed === 5 && Math.abs(L-100.6)+Math.abs(W-150.6)+Math.abs(D-101.1)+Math.abs(t-.5)<1e-6
            && !Object.entries(params.flapSizes).some(([k,v])=>k!=='standard' && k!=='bleed' && v!==undefined)) {
            sheet.bleedPath = flipTopBleed(nativeBleed);
        }
    }
    return sheet;
}
