import type { Pt } from '@/types/design';

/**
 * An outline without the points that lie within `off` mm of the straight line between the ones kept: the bleed grows
 * round every point of a panel, and the fine pieces the knife's rounds are drawn with make that slow for nothing.
 * The outline's first point and every corner stay.
 */
export function thinOutline(polygon: Pt[], off = 0.05): Pt[] {
    const all = [...polygon, polygon[0]], keep = new Set([0, polygon.length]);
    const away = (p: Pt, a: Pt, b: Pt) => {
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
    };
    const spans: [number, number][] = [[0, polygon.length]];
    while (spans.length) {
        const [from, to] = spans.pop()!;
        let far = off, at = -1;
        for (let i = from + 1; i < to; i++) {
            const d = away(all[i], all[from], all[to]);
            if (d > far) [far, at] = [d, i];
        }
        if (at < 0) continue;
        keep.add(at);
        spans.push([from, at], [at, to]);
    }
    return polygon.filter((_, i) => keep.has(i));
}
