import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { folderRoom } from '../flapSpecs';
import { diagonalStep, glueStep, insetStep } from '../pacdoraSteps';
import { arcPoints, pt, round, signedArea } from '../geometry';
import { buildDielineResult } from '../result';
import { dims, fillet, hinge } from './parts';

/**
 * Carton with triangle walls (Pacdora 114070, "tuck end box variations triangle"): the floor and the top are the same
 * square, the top turned by 45°, joined by eight triangles. The top is two half squares with a carry handle standing up
 * along the diagonal; the floor is four flaps that lock into each other.
 *
 *          strip      strip            top: half + handle strip | small flap + web | half + strip | small + web
 *   [glue] ▲ ▼ ▲ ▼ ▲ ▼ ▲ ▼            ▲ stands on the floor's edge, ▼ hangs from the top's edge
 *          lock  side  lock  side      bottom
 *
 * Measured on Pacdora's 120.6 mm Manufacture sheet in 350 g white (its .ai file, see
 * docs/pacdora-reverse-engineering/triangle-twist-114070.md). It has no Details panel there, so no size of a flap can be set.
 */
const DEG = Math.PI / 180;
const Q = Math.SQRT1_2;

/** Straight between the measured sizes, level outside them. */
const between = (at: number, table: readonly (readonly [number, number])[]) => {
    if (at <= table[0][0]) return table[0][1];
    for (let i = 1; i < table.length; i++) {
        const [[x0, y0], [x1, y1]] = [table[i - 1], table[i]];
        if (at <= x1) return y0 + ((y1 - y0) * (at - x0)) / (x1 - x0);
    }
    return table[table.length - 1][1];
};

/** The parts of the box that follow its side `S` and the board `t`, in mm. */
export function triangleTwistSizes(S: number, t: number) {
    // The half square's diagonal turns by one degree per mm of board, so the two halves close without rubbing.
    const theta = (45 - Math.min(t, 8)) * DEG;
    const diagonal = S / Math.cos(theta);
    // The hand hole leaves a quarter of the diagonal free at each end, 20 mm at least.
    const free = Math.max(20, Math.round(diagonal / 4));
    const hole = Math.floor(diagonal - 2 * free);
    const holeDepth = Math.min(hole, Math.round(free / 2));
    const reach = Math.round(0.6 * S) / 2;
    const corner = Math.min(4, Math.round(reach / 3));
    return {
        theta, diagonal, holeDepth, hole,
        holeRadius: Math.min(Math.round(holeDepth / 2), hole / 2),
        /** Width of the handle strip, and how far the web beside it reaches. */
        strip: free / 2 + (diagonal - hole) / 4,
        /** How far a lock flap reaches past the middle of the floor. */
        reach,
        /** Its hook runs at 45° from a step past the middle to the flap's end: where that is, from the wall's left. */
        heel: S / 2 - reach + corner + 0.126,
        side: insetStep(S),
        corner,
        /** Where the lock flap's diagonal crease starts, from the wall's corner. */
        notch: diagonalStep(S),
        glue: glueStep(2 * S + 0.5),
        /** Room between two floor flaps, on each side of their corner. */
        gap: between(t, [[1.2, 0.4], [1.5, 0.714], [3, 1.52], [4, 1.832], [5, 2.236]]),
    };
}

type V = [number, number, number];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a: V, m: number, b: V, n: number): V => [a[0] * m + b[0] * n, a[1] * m + b[1] * n, a[2] * m + b[2] * n];
const unit = (a: V): V => mix(a, 1 / (Math.hypot(...a) || 1), a, 0);
/** `v` turned about the unit axis `u`. */
const turn = (v: V, u: V, angle: number): V => mix(mix(v, Math.cos(angle), cross(u, v), Math.sin(angle)), 1, u, dot(u, v) * (1 - Math.cos(angle)));
/** A ray in the sheet, `deg` from the right, x right and y up; z is the box's inside. */
const ray = (deg: number): V => [Math.cos(deg * DEG), Math.sin(deg * DEG), 0];
/** How far `moved` has turned to the inside about the sheet's ray `axis`, from where it lies flat. */
const turned = (axis: V, flat: V, moved: V) => Math.atan2(moved[2], dot(moved, unit(mix(flat, 1, axis, -dot(flat, axis))))) / DEG;

/** How the closed box stands: the walls' lean, the fold between two walls and that of a flap on its wall, in degrees. */
export function triangleTwistPose(S: number, H: number) {
    const lean = Math.asin(Math.min(0.95, (S * (Q - 0.5)) / H));
    const wall = Math.acos(Math.cos(lean) ** 2 * Q - Math.sin(lean) ** 2) / DEG;
    return { lean: lean / DEG, wall, flap: 90 - lean / DEG };
}

/**
 * Where a small top flap, its web, the handle strip and the half square meet in one corner, they are one sheet: with the
 * walls and the flaps at a given angle the web and the strip can only stand one way. `wall` and `flap` are those angles
 * in degrees; the answer is the web's fold on its flap, the strip's on its half and the fold between web and strip.
 */
export function handleCorner(S: number, H: number, t: number, wall: number, flap: number) {
    const slant = Math.atan2(H, S / 2) / DEG;
    const [webAt, stripAt, foldAt] = [ray(135 - t), ray(45 - t), ray(90 - t)];
    // The walls left and right of the middle one, then their flaps on the top edge (level in the sheet).
    const [left, right] = [ray(180 + slant), ray(-slant)];
    const place = (v: V, side: 1 | -1): V => turn(turn(v, [1, 0, 0], flap * DEG), side < 0 ? left : right, side * wall * DEG);
    const [a, b] = [place(webAt, -1), place(stripAt, 1)];
    const c = Math.min(1, dot(a, b));
    const m = Q / (1 + c);
    const out = cross(a, b);
    const n = Math.sqrt(Math.max(0, 1 - 2 * m * m * (1 + c)));
    const fold = mix(mix(a, m, b, m), 1, unit(out), n);
    // Back into each flap's own flat frame.
    const flat = (v: V, side: 1 | -1): V => turn(turn(v, side < 0 ? left : right, -side * wall * DEG), [1, 0, 0], -flap * DEG);
    const web = turned(webAt, foldAt, flat(fold, -1));
    const strip = turned(stripAt, foldAt, flat(fold, 1));
    const webOnStrip = turned(foldAt, webAt, turn(flat(a, 1), stripAt, -strip * DEG));
    return { web, strip, webOnStrip: webOnStrip < -1 ? webOnStrip + 360 : webOnStrip, open: Math.hypot(...out) };
}

/** The walls close into a tube, then the floor, then the top, in Pacdora's order. */
const STAGE = { walls: [0, 0.42], last: [0.3, 0.48], glue: [0, 0.3], bottom: [0.5, 0.74], top: [0.76, 1] } as const;
const smooth = (p: number, [from, to]: readonly [number, number]) => {
    const u = Math.max(0, Math.min(1, (p - from) / (to - from)));
    return u * u * (3 - 2 * u);
};

/** Sheet frame: x 0 at the first wall's foot, y 0 on the top edge, y down; the walls' foot at y H. */
export function triangleTwistPanels(params: BoxParams): Panel[] {
    const { L: S, D: H, t } = dims(params);
    const z = triangleTwistSizes(S, t);
    const { lean, wall, flap } = triangleTwistPose(S, H);
    const half = S / 2;
    const top = (k: number) => pt(half + k * S, 0);
    const foot = (k: number) => pt(k * S, H);
    const outside = { side: 'outside' as const };

    /* The walls: up 0–3 stand on the floor, down 0–3 hang from the top. The third one up faces the viewer. */
    const up = (k: number, more: Partial<Panel>): Panel => ({
        id: `wall-up-${k + 1}`, name: `Wall ${2 * k + 1}`, polygon: [foot(k), top(k), foot(k + 1)], foldAngle: wall, foldStage: [...STAGE.walls], ...outside, ...more,
    });
    const down = (k: number, more: Partial<Panel>): Panel => ({
        id: `wall-down-${k + 1}`, name: `Wall ${2 * k + 2}`, polygon: [top(k), top(k + 1), foot(k + 1)], foldAngle: wall, foldStage: [...STAGE.walls], ...outside, ...more,
    });
    const panels: Panel[] = [
        up(2, { foldAngle: 0, lean }),
        down(1, { parentId: 'wall-up-3', hinge: hinge(top(2), foot(2)) }),
        up(1, { parentId: 'wall-down-2', hinge: hinge(top(1), foot(2)) }),
        down(0, { parentId: 'wall-up-2', hinge: hinge(top(1), foot(1)) }),
        up(0, { parentId: 'wall-down-1', hinge: hinge(top(0), foot(1)) }),
        down(2, { parentId: 'wall-up-3', hinge: hinge(top(2), foot(3)) }),
        up(3, { parentId: 'wall-down-3', hinge: hinge(top(3), foot(3)) }),
        down(3, { parentId: 'wall-up-4', hinge: hinge(top(3), foot(4)), foldStage: [...STAGE.last] }),
        {
            id: 'glue', name: 'Glue Flap', parentId: 'wall-up-1', hinge: hinge(foot(0), top(0)), foldAngle: wall, foldStage: [...STAGE.glue], side: 'inside', stackLayer: 1,
            polygon: [foot(0), pt(-z.glue, H - (z.glue * H) / half), pt(-z.glue, z.glue * Math.tan(15 * DEG)), pt(0, 0), top(0)],
        },
    ];

    /* The top: `u` along the diagonal from the corner, `v` across it into the handle strip. */
    const [cos, sin] = [Math.cos(z.theta), Math.sin(z.theta)];
    const at = (k: number, u: number, v: number) => pt(top(k).x + u * cos - v * sin, -(u * sin + v * cos));
    const tip = (k: number) => pt(top(k).x - z.strip * Math.cos((45 + t) * DEG), -z.strip * Math.sin((45 + t) * DEG));
    const end = (k: number) => pt(top(k + 1).x, -S * Math.tan(z.theta));
    const from = (z.diagonal - z.hole) / 2;
    const [r, deep] = [z.holeRadius, z.holeDepth];
    const hand = (k: number) => [
        at(k, from + z.hole, 0),
        ...arcPoints(pt(from + z.hole - r, deep - r), r, 0, Math.PI / 2, 16).map((q) => at(k, q.x, q.y)),
        ...arcPoints(pt(from + r, deep - r), r, Math.PI / 2, Math.PI, 16).map((q) => at(k, q.x, q.y)),
        at(k, from, 0),
    ];

    // The strips and webs move as one sheet with the walls and flaps: their folds are worked out along the way.
    const closing = Array.from({ length: 121 }, (_, i) => i / 120).map((p) => {
        const c = handleCorner(S, H, t, wall * smooth(p, STAGE.walls), flap * smooth(p, STAGE.top));
        return { p, ...c };
    });
    // Shut, the four plies of the handle stand side by side: each strip leans a little to its own half.
    const lie = Math.min(12, (1.5 * t) / z.strip / DEG);
    const shut = { web: -90, strip: -90, webOnStrip: 180 };
    const curve = (key: keyof typeof shut, bias: number) => closing.slice(1).map((c) => ({
        at: smooth(c.p, [0, 1]),
        angle: (c.open < 1e-4 && c.p > 0.9 ? shut[key] : c[key]) + bias * smooth(c.p, STAGE.top),
    }));
    const moving = (key: keyof typeof shut, bias = 0) => ({
        foldAngle: shut[key] + bias, foldStage: [0, 1] as [number, number], foldCurve: curve(key, bias), foldCurveEase: 'linear' as const,
    });
    const lid = { foldAngle: flap, foldStage: [...STAGE.top] as [number, number] };
    for (const [k, name] of [[0, 'Left'], [2, 'Right']] as const) {
        const id = k ? 'right' : 'left';
        panels.push(
            { id: `top-${id}`, name: `Top ${name}`, parentId: `wall-down-${k + 1}`, hinge: hinge(top(k), top(k + 1)), polygon: [top(k), end(k), top(k + 1)], ...lid, ...outside },
            {
                id: `handle-${id}`, name: `Handle ${name}`, parentId: `top-${id}`, hinge: hinge(top(k), end(k)), ...moving('strip', lie), ...outside,
                polygon: [top(k), at(k, z.strip, z.strip), at(k, z.strip + z.hole, z.strip), end(k)], holes: [hand(k)], hingeGaps: [hinge(at(k, from, 0), at(k, from + z.hole, 0))],
            },
            {
                id: `top-side-${id}`, name: `Top Side Flap ${name}`, parentId: `wall-down-${k + 2}`, hinge: hinge(top(k + 1), top(k + 2)), polygon: [top(k + 1), tip(k + 2), top(k + 2)],
                ...lid, side: 'inside', stackLayer: 1,
            },
        );
    }
    const strip0 = (k: number) => at(k, z.strip, z.strip);
    panels.push(
        // Joined to the right strip in the sheet; the crease between them is drawn here, the fold follows from the corner.
        {
            id: 'web-middle', name: 'Handle Web', parentId: 'top-side-left', hinge: hinge(top(2), tip(2)), polygon: [top(2), tip(2), strip0(2)],
            creases: [hinge(top(2), strip0(2))], ...moving('web', -lie), side: 'inside',
        },
        { id: 'web-left', name: 'Handle Web Left', parentId: 'handle-left', hinge: hinge(top(0), strip0(0)), polygon: [top(0), tip(0), strip0(0)], ...moving('webOnStrip'), side: 'inside' },
        // The last web is glued on the first one's outside.
        {
            id: 'web-right', name: 'Handle Web Right', parentId: 'top-side-right', hinge: hinge(top(4), tip(4)), polygon: [top(4), tip(4), strip0(4)],
            ...moving('web', -lie), side: 'inside', stackLayer: -1,
        },
    );

    /* The floor: two lock flaps with a tab across the diagonal, two plain ones over their tabs. `v` down from the foot. */
    const { gap: g, notch: n } = z;
    const [q, o] = [n * Q, (t / 2) * Q];
    const deepest = half + z.reach;
    const floor = { foldAngle: flap, foldStage: [...STAGE.bottom] as [number, number] };
    for (const [k, id] of [[0, 'left'], [2, 'right']] as const) {
        const spot = (x: number, y: number) => pt(k * S + x, H + y);
        const a = k ? g : 0;
        const toe = a + deepest * Math.tan(5 * DEG);
        const heel = Math.max(toe + 1, z.heel);
        const slit = deepest - (half - heel);
        const hook = fillet([pt(heel, deepest), pt(half, slit), pt(half, half)], 1, z.corner, 12, 0.95);
        const tab = fillet([pt(half + z.reach, deepest), pt(S - z.side, deepest), pt(S - z.side, 2 * q - z.side)], 1, z.corner, 16, 0.95);
        panels.push(
            {
                id: `bottom-${id}`, name: `Bottom Lock Flap ${k ? 2 : 1}`, parentId: `wall-up-${k + 1}`, hinge: hinge(spot(a, 0), spot(S - g, 0)), ...floor, ...outside,
                polygon: [pt(a, 0), pt(toe, deepest), ...hook, pt(S - q, q), pt(S - q - o, q - o), pt(S - g, 0)].map((p) => spot(p.x, p.y)),
            },
            {
                id: `bottom-tab-${id}`, name: `Bottom Glue Tab ${k ? 2 : 1}`, parentId: `bottom-${id}`, hinge: hinge(spot(S - q, q), spot(half, half)), foldAngle: 0, ...outside, stackLayer: 1,
                polygon: [pt(half, half), ...tab, pt(S - q, q)].map((p) => spot(p.x, p.y)),
            },
        );
        const last = k === 2;
        const next = (x: number, y: number) => pt((k + 1) * S + x, H + y);
        const middle = half - (last ? 0 : g / 2);
        panels.push({
            id: `bottom-side-${id}`, name: `Bottom Side Flap ${k ? 2 : 1}`, parentId: `wall-up-${k + 2}`, hinge: hinge(next(g, 0), next(last ? S : S - g, 0)), ...floor, side: 'inside', stackLayer: 2,
            polygon: [next(g, 0), next(g + half * Math.tan(20 * DEG), half), next(middle, half), next(last ? S : S - g, 0)],
            ...(last ? { hingeGaps: [hinge(next(S - g, 0), next(S, 0))] } : {}),
        });
    }
    for (const p of panels) if (signedArea(p.polygon) < 0) p.polygon.reverse();
    return panels;
}

/** 3 mm round a paper sheet and 5 mm round a corrugated one (read in every paper and flute on 2026-12-28). */
const bleedOf = (t: number) => (t >= 0.8 ? 5 : 3);

/** The bleed runs to a point round the last web's sharp corner. */
function webCorner(panels: Panel[], bleed: number): Pt[] {
    const web = panels.find((p) => p.id === 'web-right')!;
    const [foot, tip] = [web.hinge!.a, web.hinge!.b];
    const at = web.polygon.find((p) => ![foot, tip].some((q) => q.x === p.x && q.y === p.y))!;
    const away = (to: Pt, side: 1 | -1) => {
        const d = Math.hypot(to.x - at.x, to.y - at.y) / bleed;
        return pt((side * (to.y - at.y)) / d, (-side * (to.x - at.x)) / d);
    };
    const [a, b] = [away(tip, -1), away(foot, 1)];
    const reach = 1 / (1 + (a.x * b.x + a.y * b.y) / bleed ** 2);
    return [at, pt(at.x + a.x, at.y + a.y), pt(at.x + (a.x + b.x) * reach, at.y + (a.y + b.y) * reach), pt(at.x + b.x, at.y + b.y)];
}

export function generateTriangleTwist(params: BoxParams): DielineResult {
    const { L: S, D: H, t } = dims(params);
    const room = folderRoom(t);
    const bleed = bleedOf(t);
    const size = (side: number, depth: number) => ({ length: round(side, 2), width: round(side, 2), depth: round(depth, 2) });
    const inside = H - room - t;
    const panels = triangleTwistPanels(params);
    const result = buildDielineResult(panels, {
        bleed,
        bleedGlue: true,
        bleedExtra: [webCorner(panels, bleed)],
        sizes: {
            // As Pacdora's Info gives them: 120 × 120 × 119.5 mm inside, 121 × 121 × 122 mm outside at 0.5 mm.
            inner: size(S - room, inside),
            knife: size(S, H),
            outer: size(S - room + 2 * t, inside + 5 * t),
            foldOffset: 0,
        },
    });
    // The last web leans a hair past the walls, and in the thinnest paper the half squares' points pass the handles:
    // Pacdora gives the sheet's size to the walls and the handles.
    const z = triangleTwistSizes(S, t);
    const height = round((z.strip + z.hole) * Math.sin(z.theta) + z.strip * Math.cos(z.theta) + H + S / 2 + z.reach, 2);
    return {
        ...result,
        editorWidth: round(4.5 * S + z.glue, 2),
        ...(result.overallSize.height - height > 0.02 ? { editorHeight: { mm: result.overallSize.height, labelMm: height } } : {}),
    };
}
