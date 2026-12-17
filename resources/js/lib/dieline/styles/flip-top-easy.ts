import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { resolveFlaps } from '../flaps';
import { arcPoints, pt, rect, round } from '../geometry';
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
 * Easy flip top box (Pacdora 152210, from its 100.6 × 150.6 × 101.1 mm sheet in 0.5 mm board): the base in
 * the middle of the sheet, a side wall and half of the top on each side of it. Sized crease to crease. The
 * origin is the base's middle.
 */
export function flipTopEasyPanels(params: BoxParams): Panel[] {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const same = { side: 'outside' as const };
    const [hx, hy] = [L / 2, W / 2];
    const [half, inner] = [L / 2, L / 2 - t];

    // Corners, as `x` up the side wall from the base and `y` out from its end. One is a round between the base,
    // the side wall and their two end flaps, with a slant up the side wall's flap; the other is at the top, between
    // the side wall, its flap, the hook and the top.
    const R = f.baseRadius;
    const floorDot = pt(0, f.baseRaise - R);
    const foot = f.dustFoot - t;
    const rise = f.dustGap;
    /** Where that slant touches the round at the base's corner. */
    const slant = (() => {
        const [dx, dy] = [foot - floorDot.x, rise - floorDot.y];
        const far = Math.hypot(dx, dy);
        const a = Math.atan2(dy, dx) - Math.acos(R / far);
        return { a, touch: pt(floorDot.x + R * Math.cos(a), floorDot.y + R * Math.sin(a)) };
    })();
    /** Where it crosses the flap's crease. */
    const start = foot + ((slant.touch.x - foot) * rise) / (rise - slant.touch.y);
    const topDot = f.dustRelief;
    const notch = topDot + Math.sqrt(topDot * topDot - t * t);

    const panels: Panel[] = [];
    /** Where the base's end crease, a board in, meets the round; and where the side wall's starts. */
    const atEnd = -Math.PI + Math.asin((floorDot.y + t) / R);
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
        const r = f.tuckRadius;
        const deep = D - 3 * t;
        const edge = [...arcPoints(floorDot, R, atEnd, -Math.PI, 4), ...arcPoints(pt(-t - r, deep - r), r, 0, Math.PI / 2, 10)];
        panels.push({
            id: `end-${end}`,
            name: `${Name} Base Flap`,
            polygon: [...edge.map((q) => at(-hx - q.x, q.y)), ...edge.map((q) => at(hx + q.x, q.y)).reverse()],
            hinge: hinge(at(-hx + endIn, -t), at(hx - endIn, -t)),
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
        const tip = D + half + inner;
        const ease = Math.min(2, inner * 0.04);
        const [inset, overhang, round] = [f.foldOffset, f.tabStep, f.tabRadius];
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
            {
                id: `inner-${side}`,
                name: `${Name} Inner Top`,
                polygon: shaped([pt(top, 0), pt(top + ease, -inset), pt(tip - t, -inset), pt(tip, overhang)]),
                hinge: hinge(up(top, -hy), up(top, hy)),
                parentId: `top-${side}`,
                foldAngle: 180,
                foldStage: STAGES.inner,
                // Under the hooks, which are under the top: turned over, its layers count the other way.
                stackLayer: -2,
                ...same,
            },
            {
                id: `strip-${side}`,
                name: `${Name} Tuck Strip`,
                polygon: shaped([pt(tip, overhang), ...arcPoints(pt(tip + f.tab - round, overhang - round), round, Math.PI / 2, 0, 5)]),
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
                    ...arcPoints(pt(foot + r, half - r), r, Math.PI, Math.PI / 2, 12).map((q) => at(q.x, q.y)),
                    at(D - t, half),
                    at(D - t, notch),
                    ...arcPoints(pt(D, topDot), topDot, Math.PI - Math.asin((notch - topDot) / topDot), 1.5 * Math.PI, 8).slice(1).map((q) => at(q.x, q.y)),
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
                polygon: hookShape({ t, half, W, rise, notch, length: f.wing, slot: f.notchWidth, step: f.wingNotch, radius: f.wingRadius }, front).map((q) => at(D - t + q.x, q.y)),
                hinge: hinge(at(D - t, notch), at(D - t, half)),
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

type Hook = { t: number; half: number; W: number; rise: number; notch: number; length: number; slot: number; step: number; radius: number };

/**
 * A hook: `x` out from its crease at the end of the box, `y` in from the side wall. Its slot is at the middle
 * of the box's width, open to the middle of the top on the back hooks and to the side wall on the front ones.
 */
function hookShape({ t, half, W, rise, notch, length, slot, step, radius }: Hook, front: boolean): Pt[] {
    const [near, far] = [rise, half - t];
    const to = W / 2;
    const [from, end] = [to - slot, to + length];
    const mid = (near + far) / 2;
    const r = slot / 2;
    const deep = Math.min(1.5, (far - near) * 0.06);
    const limit = Math.min(radius, (end - to) * 0.4, (far - near) * 0.2);
    // Drawn as a back hook, its slot open at `far`; a front one is the same the other way up.
    const bottom = mid + deep;
    const edge = [
        pt(from - limit, far),
        ...arcPoints(pt(from - limit, far - limit), limit, Math.PI / 2, 0, 6).slice(1),
        ...arcPoints(pt(from + r, bottom + r), r, Math.PI, 2 * Math.PI, 8),
        ...arcPoints(pt(to + limit, far - step - limit), limit, Math.PI, Math.PI / 2, 6),
        ...arcPoints(pt(end - limit, far - step - limit), limit, Math.PI / 2, 0, 6),
        ...arcPoints(pt(end - limit, near + limit), limit, 0, -Math.PI / 2, 6),
    ];
    const ease = Math.min(2, rise);
    if (!front) return [pt(0, notch), pt(0, half), pt(ease, far), ...edge, pt(rise, near)];
    const turned = edge.map((q) => pt(q.x, near + far - q.y)).reverse();
    return [pt(0, notch), pt(0, half), pt(ease, far), ...turned, pt(rise, near)];
}

export function generateFlipTopEasy(params: BoxParams): DielineResult {
    const { L, W, D, t } = dims(params);
    const f = resolveFlaps(params);
    const size = (length: number, width: number, depth: number) => ({ length: round(length), width: round(width), depth: round(depth) });
    const out = t - 0.1;
    return buildDielineResult(flipTopEasyPanels(params), {
        bleed: f.bleed,
        tidyBleed: params.flapSizes?.bleed !== undefined,
        sizes: {
            // As Pacdora gives them: 100 × 150 × 100 mm inside, 101 × 151 × 101.5 mm outside.
            inner: size(L - t - 0.1, W - t - 0.1, D - 2 * t - 0.1),
            knife: size(L, W, D),
            outer: size(L + out, W + out, D + out),
            foldOffset: round(t),
        },
    });
}
