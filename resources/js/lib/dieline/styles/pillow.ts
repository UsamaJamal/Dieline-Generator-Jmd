import type { BoxParams, DielineResult, Panel, Pt } from '../../../types/design';
import { pt } from '../geometry';
import { buildDielineResult } from '../result';
import { withWindow } from './options';
import { clamp, dims, flap, hinge, RIGHT } from './parts';

/**
 * Points of a circular arc from a to b (horizontal chord) bulging by `sagitta` towards
 * `dir` (-1 = up, +1 = down). First point a, last point b.
 */
function arc(a: Pt, b: Pt, sagitta: number, dir: 1 | -1, segments = 16): Pt[] {
    const half = (b.x - a.x) / 2;
    const r = (half * half + sagitta * sagitta) / (2 * sagitta);
    const cx = (a.x + b.x) / 2;
    const cy = a.y + dir * (sagitta - r);
    const start = Math.atan2(a.y - cy, a.x - cx);
    const end = Math.atan2(b.y - cy, b.x - cx);
    let sweep = end - start;
    // Sweep through the bulge side (Y grows down: upwards is through -90°, downwards through +90°).
    if (dir === -1 && sweep < 0) sweep += Math.PI * 2;
    if (dir === 1 && sweep > 0) sweep -= Math.PI * 2;
    return Array.from({ length: segments + 1 }, (_, i) => {
        if (i === 0) return a;
        if (i === segments) return b;
        const t = start + (sweep * i) / segments;
        return pt(cx + r * Math.cos(t), cy + r * Math.sin(t));
    });
}

/** Drops repeated points (including the last one repeating the first). */
function dedupe(points: Pt[]): Pt[] {
    const same = (a: Pt, b: Pt) => Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6;
    const out = points.filter((p, i) => i === 0 || !same(p, points[i - 1]));
    while (out.length > 1 && same(out[0], out[out.length - 1])) out.pop();
    return out;
}

/**
 * Pillow box: a tube of two panels (width each, length long) whose ends close with curved
 * flaps folded in along curved creases. Depth is the thickness at the middle. Layout:
 *
 *     (   )(   )
 *     [back][front][glue]
 *     (   )(   )
 *
 * The board bends rather than folds across each panel, so in 3D each panel is two halves
 * joined by a 'bend' (no crease on the sheet) and the end flaps fold around the chord of
 * their curved crease.
 */
export function pillowPanels(params: BoxParams): Panel[] {
    const { L, W, D } = dims(params);
    const len = L;
    const crease = clamp(D * 0.5, 4, W * 0.3);
    const cut = crease + clamp(W * 0.28, 8, 60);
    const glue = clamp(W * 0.12, 8, 15);
    const glueTaper = Math.min(glue * 0.6, len / 6);
    // Bend between two halves: makes the cross-section a diamond as deep as `D`.
    const theta = Math.asin(Math.min(0.95, D / W));
    const bend = (2 * theta * 180) / Math.PI;

    const panels: Panel[] = [];
    const halves: { id: string; x0: number; x1: number }[] = [];
    for (const [body, x] of [
        ['back', 0],
        ['front', W],
    ] as const) {
        const xm = x + W / 2;
        const topCrease = arc(pt(x, 0), pt(x + W, 0), crease, -1);
        const topCut = arc(pt(x, 0), pt(x + W, 0), cut, -1);
        const botCrease = arc(pt(x, len), pt(x + W, len), crease, 1);
        const botCut = arc(pt(x, len), pt(x + W, len), cut, 1);
        const mid = topCrease.length >> 1;
        for (const side of ['l', 'r'] as const) {
            const id = `${body}-${side}`;
            const top = side === 'l' ? topCrease.slice(0, mid + 1) : topCrease.slice(mid);
            const bot = side === 'l' ? botCrease.slice(0, mid + 1) : botCrease.slice(mid);
            halves.push({ id, x0: side === 'l' ? x : xm, x1: side === 'l' ? xm : x + W });
            // Half panel: top crease arc, centre line, bottom crease arc, outer edge.
            const polygon = dedupe([...top, ...[...bot].reverse()]);
            panels.push({
                id,
                name: `${body === 'back' ? 'Back' : 'Front'} ${side === 'l' ? 'Left' : 'Right'}`,
                polygon,
                foldAngle: 0,
                side: 'outside',
            });
            // End flaps on this half, hinged (in 3D) on the chord of their half of the crease.
            for (const [end, creaseHalf, cutArc] of [
                ['top', top, topCut],
                ['bottom', bot, botCut],
            ] as const) {
                const cutHalf = side === 'l' ? cutArc.slice(0, mid + 1) : cutArc.slice(mid);
                const centre = end === 'top' ? pt(xm, -crease) : pt(xm, len + crease);
                const centreCut = end === 'top' ? pt(xm, -cut) : pt(xm, len + cut);
                const outer = creaseHalf[side === 'l' ? 0 : creaseHalf.length - 1];
                panels.push({
                    id: `${id}-${end}`,
                    name: `${end === 'top' ? 'Top' : 'Bottom'} Flap ${body} ${side === 'l' ? 'left' : 'right'}`,
                    polygon: dedupe([...creaseHalf, ...[...cutHalf].reverse()]),
                    hinge: hinge(outer, centre),
                    hingePath: creaseHalf,
                    parentId: id,
                    foldAngle: 80,
                    side: 'outside',
                    // The two halves of a flap are one piece of board.
                    ...(side === 'l' ? { bends: [{ a: centre, b: centreCut }] } : {}),
                });
            }
        }
    }

    // Join the halves into the tube: bends across each panel, creases between back and front.
    const order = ['back-l', 'back-r', 'front-l', 'front-r'];
    order.forEach((id, i) => {
        if (i === 0) return;
        const p = panels.find((q) => q.id === id)!;
        const x0 = halves.find((h) => h.id === id)!.x0;
        const isBend = i % 2 === 1;
        p.parentId = order[i - 1];
        p.hinge = isBend ? hinge(pt(x0, -crease), pt(x0, len + crease)) : hinge(pt(x0, 0), pt(x0, len));
        p.hingeKind = isBend ? 'bend' : 'crease';
        p.foldAngle = isBend ? bend : 180 - bend;
    });

    const xg = 2 * W;
    panels.push({
        id: 'glue',
        name: 'Glue Flap',
        polygon: flap(pt(xg, 0), pt(xg, len), RIGHT, glue, glueTaper),
        hinge: hinge(pt(xg, 0), pt(xg, len)),
        parentId: 'front-r',
        foldAngle: 180 - bend,
        side: 'inside',
    });
    return withWindow(panels, 'front-l', params.options?.window);
}

export function generatePillow(params: BoxParams): DielineResult {
    return buildDielineResult(pillowPanels(params));
}
