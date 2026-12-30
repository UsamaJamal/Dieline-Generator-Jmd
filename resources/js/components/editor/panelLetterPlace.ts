import { pointInPolygon } from '@/lib/dieline/geometry';
import type { Pt } from '@/types/design';

/** A drawn line the letter must stay off: a piece of a cut, a crease or a size arrow. */
export type LetterLine = { a: Pt; b: Pt };

/** Lines that fill the upright box round a written number, close enough that no letter fits between them. */
export function blockedBox(centre: Pt, halfWidth: number, halfHeight: number): LetterLine[] {
    const rows = Math.max(2, Math.ceil(halfHeight * 2));
    return Array.from({ length: rows + 1 }, (_, i) => {
        const y = centre.y - halfHeight + (2 * halfHeight * i) / rows;
        return { a: { x: centre.x - halfWidth, y }, b: { x: centre.x + halfWidth, y } };
    });
}

/** How much room a panel's letter takes round its middle, as parts of its font size (one lower-case letter). */
const HALF_WIDTH_EM = 0.42;
const HALF_HEIGHT_EM = 0.46;
/** Clear space kept between the letter and a line. */
const MARGIN_EM = 0.18;
/** The search tries this many places across the panel's longer side. */
const STEPS = 36;

/** Whether the segment a-b touches the upright box round `c`. */
function crossesBox(a: Pt, b: Pt, c: Pt, hw: number, hh: number): boolean {
    // Liang-Barsky clipping of the segment against the box.
    let [t0, t1] = [0, 1];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    for (const [p, q] of [[-dx, a.x - (c.x - hw)], [dx, c.x + hw - a.x], [-dy, a.y - (c.y - hh)], [dy, c.y + hh - a.y]]) {
        if (p === 0) {
            if (q < 0) return false;
            continue;
        }
        const r = q / p;
        if (p < 0) t0 = Math.max(t0, r);
        else t1 = Math.min(t1, r);
        if (t0 > t1) return false;
    }
    return true;
}

/**
 * Where a panel's letter goes so that it lies on no line: `want` if the letter is clear there, else the clear place in
 * the panel nearest to it. `size` is the letter's font size and `own` the panel's outline, in the units of `lines`.
 * When the panel has no clear place (a sliver), `want` is kept.
 */
export function clearLetterSpot(want: Pt, size: number, own: Pt[], lines: LetterLine[]): Pt {
    return findSpot(want, size, own, lines) ?? want;
}

/**
 * The place and size of a letter on a panel that also carries a size number: where the number all but fills a low wall,
 * a smaller letter still finds room beside it.
 */
export function clearLetter(want: Pt, size: number, own: Pt[], lines: LetterLine[]): { spot: Pt; size: number } {
    const usual = findSpot(want, size, own, lines);
    if (usual) return { spot: usual, size };
    for (const part of [0.85, 0.7, 0.55]) {
        const spot = findSpot(want, size * part, own, lines, size * part * 0.15);
        if (spot) return { spot, size: size * part };
    }
    return { spot: want, size };
}

function findSpot(want: Pt, size: number, own: Pt[], lines: LetterLine[], fine = Infinity): Pt | null {
    const [hw, hh] = [(HALF_WIDTH_EM + MARGIN_EM) * size, (HALF_HEIGHT_EM + MARGIN_EM) * size];
    const xs = own.map((q) => q.x);
    const ys = own.map((q) => q.y);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    // Only the lines that reach this panel can be in the letter's way.
    const near = lines.filter(({ a, b }) => Math.max(a.x, b.x) >= minX && Math.min(a.x, b.x) <= maxX && Math.max(a.y, b.y) >= minY && Math.min(a.y, b.y) <= maxY);
    const clear = (c: Pt) =>
        [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh], [0, 0]].every(([x, y]) => pointInPolygon({ x: c.x + x, y: c.y + y }, own)) &&
        !near.some(({ a, b }) => crossesBox(a, b, c, hw, hh));
    if (clear(want)) return want;
    const step = Math.min(fine, Math.max(maxX - minX, maxY - minY) / STEPS);
    if (!(step > 0)) return null;
    let best: Pt | null = null;
    let bestAway = Infinity;
    for (let x = minX + hw; x <= maxX - hw; x += step) {
        for (let y = minY + hh; y <= maxY - hh; y += step) {
            const away = Math.hypot(x - want.x, y - want.y);
            if (away < bestAway && clear({ x, y })) [best, bestAway] = [{ x, y }, away];
        }
    }
    return best;
}
