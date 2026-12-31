import { Clipper, FillRule } from 'clipper2-js';
import type { Pt } from '@/types/design';
import { cleanPolygon, signedArea } from './geometry';

const SCALE = 10000;
/** Longest miter, as a multiple of the offset; sharper corners are bevelled (as geometry's `offset`). */
const MITER = 2;

/**
 * One closed outline grown (or, below zero, shrunk) by `delta` mm. geometry's `offset` sweeps every edge and merges the
 * sweeps, which takes a second on an outline with many rounds; this moves the outline itself and has Clipper drop the
 * loops that turn the wrong way, once. Gaps the bleed leaves between two flaps are filled, as Pacdora's are.
 */
export function offsetOutline(outline: Pt[], delta: number): Pt[][] {
    const clean = cleanPolygon(outline);
    if (clean.length < 3 || !delta) return clean.length < 3 ? [] : [clean];
    const poly = signedArea(clean) < 0 ? [...clean].reverse() : clean;
    const normals = poly.map((a, i) => {
        const b = poly[(i + 1) % poly.length], len = Math.hypot(b.x - a.x, b.y - a.y);
        return { x: (b.y - a.y) / len, y: (a.x - b.x) / len };
    });
    const raw: Pt[] = [];
    poly.forEach((v, i) => {
        const m = normals[(i - 1 + poly.length) % poly.length], n = normals[i];
        const turn = (m.x * n.y - m.y * n.x) * delta, cos = m.x * n.x + m.y * n.y;
        const [p, q] = [{ x: v.x + m.x * delta, y: v.y + m.y * delta }, { x: v.x + n.x * delta, y: v.y + n.y * delta }];
        if (turn < -1e-9) raw.push(p, v, q);
        else if (cos > -0.999 && Math.sqrt(2 / (1 + cos)) <= MITER) raw.push({ x: v.x + ((m.x + n.x) * delta) / (1 + cos), y: v.y + ((m.y + n.y) * delta) / (1 + cos) });
        else raw.push(p, q);
    });
    const path = raw.map((p) => ({ x: Math.round(p.x * SCALE), y: Math.round(p.y * SCALE) }));
    return Clipper.Union([path] as never, undefined, FillRule.Positive)
        .map((loop) => cleanPolygon(loop.map((p) => ({ x: p.x / SCALE, y: p.y / SCALE }))))
        .filter((loop) => loop.length >= 3 && signedArea(loop) > 0);
}
