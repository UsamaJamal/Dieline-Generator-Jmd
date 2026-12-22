import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { bounds, intersect, polygonToPath, pt } from '../geometry';
import { buildDielineResult } from '../result';
import { roundedRect, withWindow } from './options';
import { clamp, dims, hinge } from './parts';

/**
 * Order (global progress). The tube's creases and bends share one stage: the sheet folds into
 * a flat glued tube (creases to 180°, keyframe FLAT of the stage), then the tube bulges; keyframes
 * on one eased timeline keep creases and bends in step, so the tube stays closed all the way.
 * Then, the way hands close one, the back face's end flaps go in (the notched ones), and the front
 * face's over them.
 */
const TUBE_STAGE: [number, number] = [0, 0.7];
const FLAT = 0.5;
const BULGE_STAGE: [number, number] = [0.35, 0.7];
const FLAP_STAGES = { back: [0.66, 0.86], front: [0.82, 1] } as const satisfies Record<string, [number, number]>;

/** Drops repeated points (including the last one repeating the first). */
function dedupe(points: Pt[]): Pt[] {
    const same = (a: Pt, b: Pt) => Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;
    const out = points.filter((p, i) => i === 0 || !same(p, points[i - 1]));
    while (out.length > 1 && same(out[0], out[out.length - 1])) out.pop();
    return out;
}

/**
 * Half-angle (radians) of the arc a face of width `w` bends into so the two faces together are
 * `depth` deep: depth = w (1 − cos θ) / θ.
 */
export function pillowBulge(w: number, depth: number): number {
    const target = Math.min(depth / w, 0.7);
    let lo = 1e-4;
    let hi = 2.3;
    for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if ((1 - Math.cos(mid)) / mid < target) lo = mid;
        else hi = mid;
    }
    return (lo + hi) / 2;
}

/** Feasible pillow-box flap sizes in millimetres, derived from its panel proportions. */
export function pillowFlapLimits(width: number, depth: number, thumbWidth: number) {
    const thumbMax = Math.min(30, width * 0.3);
    const thumbMin = Math.min(3, thumbMax);
    const thumb = clamp(thumbWidth, thumbMin, thumbMax);
    const theta = pillowBulge(width, depth);
    const radius = width / (2 * theta);
    const creaseRise = Math.max(0, radius * (1 - Math.cos(theta)));
    const thumbDepthMax = Math.min(thumb / 2, Math.max(0, creaseRise - 1));
    // A practical paperboard glue seam should be wide enough to bond but not take over the face.
    const glueMax = Math.min(25, width * 0.4);
    return {
        thumb: { min: thumbMin, max: thumbMax },
        thumbDepth: { min: Math.min(2, thumbDepthMax), max: thumbDepthMax },
        glue: { min: Math.min(6, glueMax), max: glueMax },
        // 3 mm is the common paperboard default; 5 mm leaves room for printer-specific needs.
        bleed: { min: 0, max: 5 },
    };
}

/**
 * Pillow box: a tube of two faces (width each, length long) whose ends close with curved flaps.
 * Depth is the thickness at the middle. Layout (the industry one: length across the sheet):
 *
 *        _[ glue  ]_
 *       ( [ front ] )
 *       ( [ back  ] )     each face's end flaps are lenses; the back face's carry a thumb notch
 *
 * Each face bows into a circular arc (a cylinder along the length); that is a band of board
 * bending, not a crease, so in 3D a face is two halves joined by a 'bend' spread over the whole
 * face (`bendSpan`). The end creases are (near-circular) arcs curving INTO the face by half the
 * depth (as deep as the face bows, so once bowed the crease lies in one plane at 45°); each end flap
 * then closes onto the mirror image of the face across that plane (see lib/three/foldShape.ts):
 * the end closes as a smooth concave curve, the way a real pillow box does. The cut is the
 * crease's mirror image, bulging out by as much, so every flap is a symmetric lens and the two
 * faces' flaps overlap fully at the end. The glue flap's ends follow the crease of the face it is
 * glued to, so it never covers that face's flaps.
 */
export function pillowPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const len = L;
    const theta = pillowBulge(W, D);
    const radius = W / (2 * theta);
    const half = D / 2;
    const measured = pillow187000Size(params);
    const thumbDefault = measured ? 15 : clamp(D * 0.24, 1.5, 6) * 2;
    const limits = pillowFlapLimits(W, D, params.pillowDetails?.thumb ?? thumbDefault);
    const glue = clamp(params.pillowDetails?.glue ?? (measured ? 18 : clamp(W * 0.22, 8, 15)), limits.glue.min, limits.glue.max);
    // A thumb notch at the tip of each back-face flap (6 mm on a 25 mm deep box).
    const notch = clamp(params.pillowDetails?.thumb ?? thumbDefault, limits.thumb.min, limits.thumb.max) / 2;
    const notchDepth = clamp(params.pillowDetails?.thumbDepth ?? notch, limits.thumbDepth.min, limits.thumbDepth.max);
    const bendDeg = (2 * theta * 180) / Math.PI;
    /**
     * How far an end crease (or, mirrored, an end cut) stands off the face's end at `v` mm across
     * it: the face's height above its edges once bowed, half the depth in the middle. Within a few
     * tenths of a mm of a circular arc, but exact: the crease then lies in one plane, and a closed
     * flap's cut lands right on the other face's crease instead of running into that face.
     */
    // 187000 uses a circular score on the flat sheet, with a sagitta of 20 mm.
    const reach = (v: number) => measured
        ? Math.sqrt(72.5 ** 2 - (v - W / 2) ** 2) - 52.5
        : Math.max(0, radius * (Math.cos((v - W / 2) / radius) - Math.cos(theta)));
    const SEGMENTS = measured ? 80 : 16;

    // Laid out first with the length running down the sheet (faces side by side, x across them),
    // then turned a quarter turn so the length runs across it: back at the bottom, glue on top.
    const s = half; // where the faces start along the length (the cut bulges out before it)
    const panels: Panel[] = [];
    for (const [body, x] of [
        ['back', 0],
        ['front', W],
    ] as const) {
        const across = Array.from({ length: SEGMENTS + 1 }, (_, i) => (W * i) / SEGMENTS);
        const topCrease = across.map((v) => pt(x + v, s + reach(v)));
        const botCrease = across.map((v) => pt(x + v, s + len - reach(v)));
        /** One half of an end cut (outer corner first, centre line last), notched on the back face. */
        const cutHalf = (end: 'top' | 'bottom', side: 'l' | 'r'): Pt[] => {
            const dir = end === 'top' ? -1 : 1; // outwards along the length
            const edge = end === 'top' ? s : s + len;
            const at = (v: number) => pt(x + v, edge + dir * reach(v));
            const r = body === 'back' ? Math.min(notch, W / 4) : 0;
            const n = SEGMENTS >> 1;
            const stop = W / 2 - r;
            const line = Array.from({ length: n + 1 }, (_, i) => at((stop * i) / n));
            if (r > 0) {
                // The notch: a half circle about the cut at the tip, reaching back into the flap.
                const cy = edge + dir * reach(stop);
                const steps = measured ? 32 : 6;
                for (let i = 1; i <= steps; i++) {
                    const a = Math.PI - ((Math.PI / 2) * i) / steps;
                    line.push(pt(x + W / 2 + r * Math.cos(a), cy - dir * notchDepth * Math.sin(a)));
                }
            }
            // The right half runs from its outer corner (v = W) to the centre line.
            return side === 'l' ? line : line.map((q) => pt(2 * x + W - q.x, q.y));
        };
        const mid = SEGMENTS >> 1;
        for (const side of ['l', 'r'] as const) {
            const id = `${body}-${side}`;
            const pick = <T>(line: T[]) => (side === 'l' ? line.slice(0, mid + 1) : line.slice(mid));
            const top = pick(topCrease);
            const bot = pick(botCrease);
            // Half face: top crease, centre line, bottom crease, outer edge.
            panels.push({
                id,
                name: `${body === 'back' ? 'Back' : 'Front'} ${side === 'l' ? 'Left' : 'Right'}`,
                polygon: dedupe([...top, ...[...bot].reverse()]),
                foldAngle: 0,
                side: 'outside',
            });
            for (const [end, creaseHalf] of [
                ['top', top],
                ['bottom', bot],
            ] as const) {
                // Outer corner → centre line, ordered like the crease half.
                const cut = cutHalf(end, side);
                const cutLine = side === 'l' ? cut : [...cut].reverse();
                const centre = creaseHalf[side === 'l' ? creaseHalf.length - 1 : 0];
                const centreCut = cut[cut.length - 1];
                const outer = creaseHalf[side === 'l' ? 0 : creaseHalf.length - 1];
                panels.push({
                    id: `${id}-${end}`,
                    name: `${end === 'top' ? 'Top' : 'Bottom'} Flap ${body} ${side === 'l' ? 'left' : 'right'}`,
                    polygon: dedupe([...creaseHalf, ...[...cutLine].reverse()]),
                    // The chord only places the flap in the hinge tree; it folds on its curved crease.
                    hinge: hinge(outer, centre),
                    hingePath: creaseHalf,
                    parentId: id,
                    foldAngle: 0,
                    foldStage: [...FLAP_STAGES[body]],
                    side: 'outside',
                    // The front face's flaps close last, over the back face's: where the two overlap the
                    // back ones lie one board further in (layer 1), under them and out of sight.
                    ...(body === 'back' ? { stackLayer: 1 } : {}),
                    // The two halves of a flap are one piece of board.
                    ...(side === 'l' ? { bends: [{ a: centre, b: centreCut }] } : {}),
                });
            }
        }
    }

    // Join the halves into the tube. Across each face the board bends (spread over the whole face);
    // between the faces it creases. Flat sheet → flat glued tube (creases to 180°) → bulge (faces
    // bow by 2θ while the creases open to 180° − 2θ, which keeps the tube closed all the way).
    const order = ['back-l', 'back-r', 'front-l', 'front-r'];
    order.forEach((id, i) => {
        if (i === 0) return;
        const p = panels.find((q) => q.id === id)!;
        const x0 = id.endsWith('-r') ? (id.startsWith('back') ? W / 2 : W + W / 2) : W;
        const isBend = i % 2 === 1;
        p.parentId = order[i - 1];
        // A bend runs the whole centre line, flaps included (one piece of board, cut edge to cut edge).
        p.hinge = isBend ? hinge(pt(x0, 0), pt(x0, len + 2 * s)) : hinge(pt(x0, s), pt(x0, s + len));
        if (isBend) {
            p.hingeKind = 'bend';
            p.bendSpan = [-W / 2, W / 2];
            p.foldAngle = bendDeg;
            p.foldStage = TUBE_STAGE;
            p.foldCurve = [{ at: FLAT, angle: 0 }];
        } else {
            p.hingeKind = 'crease';
            p.foldAngle = 180 - bendDeg;
            p.foldStage = TUBE_STAGE;
            p.foldCurve = [{ at: FLAT, angle: 180 }];
        }
    });

    // The glue flap: straight along the length, its ends cut along the crease of the face it lies
    // on once glued (the back face, carried on past the front face's edge), clear of its flaps.
    const xg = 2 * W;
    const glueSteps = measured ? 32 : 6;
    const glueTop = Array.from({ length: glueSteps + 1 }, (_, i) => (glue * i) / glueSteps).map((v) => pt(xg + v, s + reach(v)));
    const glueBot = glueTop.map((q) => pt(q.x, 2 * s + len - q.y));
    panels.push({
        id: 'glue',
        name: 'Glue Flap',
        polygon: dedupe([...glueTop, ...[...glueBot].reverse()]),
        hinge: hinge(pt(xg, s), pt(xg, s + len)),
        parentId: 'front-r',
        foldAngle: 180 - bendDeg,
        foldStage: TUBE_STAGE,
        foldCurve: [{ at: FLAT, angle: 180 }],
        // Glued on the inside of the back face, it bows with it.
        curl: { angle: (bendDeg * glue) / W, stage: BULGE_STAGE },
        stackLayer: 1,
        side: 'inside',
    });

    // A quarter turn (x, y) → (y, 2W + glue − x): the length runs across the sheet, glue on top.
    const top = 2 * W + glue;
    const turn = (q: Pt): Pt => pt(q.y, top - q.x);
    const seg = (e: { a: Pt; b: Pt }) => ({ a: turn(e.a), b: turn(e.b) });
    const turned = panels.map(
        (p): Panel => ({
            ...p,
            polygon: p.polygon.map(turn),
            ...(p.hinge ? { hinge: seg(p.hinge) } : {}),
            ...(p.hingePath ? { hingePath: p.hingePath.map(turn) } : {}),
            ...(p.bends ? { bends: p.bends.map(seg) } : {}),
        }),
    );
    if (!params.options?.window || !params.pillowDetails || !('windowLength' in params.pillowDetails || 'windowWidth' in params.pillowDetails || 'windowRadius' in params.pillowDetails)) {
        return withWindow(turned, 'front-l', params.options?.window);
    }
    const faces = turned.filter((p) => p.id === 'front-l' || p.id === 'front-r');
    const b = bounds(faces.map((p) => p.polygon));
    // Keep a frame inside the curved end creases and the face's edges.
    const wl = clamp(params.pillowDetails.windowLength ?? L * 0.6, 1, Math.max(1, L - D - 16));
    const ww = clamp(params.pillowDetails.windowWidth ?? W * 0.6, 1, Math.max(1, W - 16));
    const rr = clamp(params.pillowDetails.windowRadius ?? 5, 0, Math.min(wl, ww) / 2);
    const window = roundedRect((b.minX + b.maxX - wl) / 2, (b.minY + b.maxY - ww) / 2, wl, ww, rr);
    return turned.map((p) => {
        if (!faces.includes(p)) return p;
        const holes = intersect([window], [p.polygon]);
        return holes.length ? { ...p, holes: [...(p.holes ?? []), ...holes] } : p;
    });
}

// Only the unmodified 187000 catalogue format was measured in Manufacture mm.
export function pillow187000Size(p: BoxParams) {
    return !!p.pillow187000 && p.style === 'pillow' && p.unit === 'mm' && p.construction === 'folding'
        && p.length === 160 && p.width === 100 && p.depth === 40 && !p.options?.window;
}

// 2026-12-21. Right half of the measured print allowance in cut coordinates.
// The editor fits quadratic segments around both lobes and tightens each
// thumb opening to a 4.5 mm radius. Mirror it across the length centre.
function print187000() {
    const half: Pt[] = [pt(169.31188, -3), pt(170.1362, -1.32414)];
    const curve = (cx: number, cy: number, ex: number, ey: number) => {
        const a = half[half.length - 1];
        for (let i = 1; i <= 48; i++) {
            const t = i / 48, u = 1 - t;
            half.push(pt(u * u * a.x + 2 * t * u * cx + t * t * ex, u * u * a.y + 2 * t * u * cy + t * t * ey));
        }
    };
    curve(174.83326, 8.22493, 182.17241, 15.93103);
    curve(203, 37.8, 203, 68);
    curve(203, 96.78494, 184.07848, 118.00129);
    curve(200.07749, 135.98502, 202.59493, 160.18965);
    half.push(pt(202.93923, 163.5), pt(199.61103, 163.5));
    curve(197.74706, 163.5, 196.42905, 164.81802);
    curve(195.11104, 166.13603, 195.11104, 168);
    curve(195.11104, 169.864, 196.42905, 171.18199);
    curve(197.74706, 172.5, 199.61103, 172.5);
    half.push(pt(202.93923, 172.5), pt(202.59493, 175.81035));
    curve(199.93111, 201.42233, 182.17241, 220.06897);
    half.push(pt(181.28573, 221));
    return polygonToPath([...half, ...half.map(p => pt(200 - p.x, p.y)).reverse()]);
}

export function generatePillow(params: BoxParams): DielineResult {
    const result = buildDielineResult(pillowPanels(params), { bleed: params.pillowDetails?.bleed ?? (pillow187000Size(params) ? 3 : undefined) });
    const details = params.pillowDetails;
    if (pillow187000Size(params)) result.previewTemplate = 187000;
    if (pillow187000Size(params) && result.bleed === 3 && (details?.thumb ?? 15) === 15
        && (details?.thumbDepth ?? 7.5) === 7.5 && (details?.glue ?? 18) === 18)
        return { ...result, bleedPath: print187000(), dxfBleed: true };
    return result;
}
