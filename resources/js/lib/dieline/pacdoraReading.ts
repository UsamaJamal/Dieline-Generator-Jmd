import type { DielineResult, Pt } from '@/types/design';
import { extractPart } from './index';
import { svgPathToPolylines } from './svgPath';

/**
 * A reading of one piece on Pacdora's editor page, written down by hand from the page's own drawing:
 *
 *   [size X Y] V x:y1-y2 … H y:x1-x2 … S x1,y1-x2,y2 … A r flags x1,y1-x2,y2 … C x1,y1-x2,y2 … [X cmd …]
 *
 * V, H and S are the straight cuts (upright, level, slanted), A the cuts' rounds (radius, the large and sweep flags,
 * the two ends), C the creases, X the curve commands the reading left out. Millimetres in the drawing's own frame.
 * Tests of a box use it to hold the box's rules against sizes and boards its formulas were not found on.
 */
export type Line = [Pt, Pt];
export type PacdoraReading = {
    /** The page's size of the piece, where the reading wrote it down. */
    size: [number, number] | null;
    /** Every cut, rounds as short straight pieces, from the cut's own top left corner. */
    cut: Line[];
    /** The straight cuts alone, in the same frame. */
    straight: Line[];
    /** The rounds alone: radius and the two ends, in the same frame. */
    rounds: { radius: number; from: Pt; to: Pt }[];
    crease: Line[];
    /** Curve commands the reading did not take ("cmd Q 4"): our drawing has lines there that the reading has not. */
    unread: string[];
};

const KEYS = new Set(['V', 'H', 'S', 'A', 'C', 'X']);
const numbers = (item: string) => item.split(/[:,]|(?<=\d)-/).map(Number);
const ends = (item: string): Line => {
    const [x1, y1, x2, y2] = numbers(item);
    return [{ x: x1, y: y1 }, { x: x2, y: y2 }];
};

/** A round of radius `r` between two points, as `pieces` straight pieces (SVG's arc, not turned, same radius both ways). */
export function roundBetween(r: number, large: boolean, sweep: boolean, a: Pt, b: Pt, pieces = 256): Line[] {
    const [hx, hy] = [(a.x - b.x) / 2, (a.y - b.y) / 2];
    const radius = Math.max(r, Math.hypot(hx, hy));
    const k = (large !== sweep ? 1 : -1) * Math.sqrt(Math.max(0, radius * radius - hx * hx - hy * hy) / (hx * hx + hy * hy || 1));
    const [cx, cy] = [k * hy + (a.x + b.x) / 2, -k * hx + (a.y + b.y) / 2];
    const start = Math.atan2(a.y - cy, a.x - cx);
    let turn = Math.atan2(b.y - cy, b.x - cx) - start;
    if (sweep && turn < 0) turn += 2 * Math.PI;
    if (!sweep && turn > 0) turn -= 2 * Math.PI;
    const count = Math.max(2, Math.ceil((pieces * Math.abs(turn)) / (2 * Math.PI)));
    const at = (i: number): Pt => (i === 0 ? a : i === count ? b : { x: cx + radius * Math.cos(start + (turn * i) / count), y: cy + radius * Math.sin(start + (turn * i) / count) });
    return Array.from({ length: count }, (_, i): Line => [at(i), at(i + 1)]);
}

export function pacdoraReading(text: string): PacdoraReading {
    const size = /^size (\S+) (\S+)/.exec(text);
    const lists: Record<string, string[]> = { V: [], H: [], S: [], A: [], C: [], X: [] };
    let key = '';
    for (const token of text.replace(/^size \S+ \S+/, '').split(/\s+/).filter(Boolean)) {
        if (KEYS.has(token)) key = token;
        else if (key) lists[key].push(token);
        else throw new Error(`Pacdora reading: "${token}" comes before any list`);
    }
    if (lists.A.length % 3) throw new Error('Pacdora reading: a round needs a radius, its flags and its ends');

    const straight: Line[] = [
        ...lists.V.map(numbers).map(([x, y1, y2]): Line => [{ x, y: y1 }, { x, y: y2 }]),
        ...lists.H.map(numbers).map(([y, x1, x2]): Line => [{ x: x1, y }, { x: x2, y }]),
        ...lists.S.map(ends),
    ];
    const rounds: PacdoraReading['rounds'] = [];
    const round: Line[] = [];
    const crease = lists.C.map(ends);
    for (let i = 0; i < lists.A.length; i += 3) {
        const [radius, flags, line] = [lists.A[i], lists.A[i + 1], ends(lists.A[i + 2])];
        const pieces = roundBetween(Number(radius.replace(/^c/, '')), flags[0] === '1', flags[1] === '1', line[0], line[1]);
        // A round written "c…" is a crease's.
        if (radius.startsWith('c')) crease.push(...pieces);
        else {
            round.push(...pieces);
            rounds.push({ radius: Number(radius), from: line[0], to: line[1] });
        }
    }
    for (const line of [...straight, ...round, ...crease]) if (line.flat().some((p) => !Number.isFinite(p.x + p.y))) throw new Error(`Pacdora reading: not a number in "${text.slice(0, 60)}…"`);

    // The page's frame can carry a margin: every list moves to the cut's own corner.
    const all = [...straight, ...round].flat();
    const [ox, oy] = [Math.min(...all.map((p) => p.x)), Math.min(...all.map((p) => p.y))];
    const moved = (lines: Line[]) => lines.map(([a, b]): Line => [{ x: a.x - ox, y: a.y - oy }, { x: b.x - ox, y: b.y - oy }]);
    return {
        size: size ? [Number(size[1]), Number(size[2])] : null,
        cut: moved([...straight, ...round]),
        straight: moved(straight),
        rounds: rounds.map(({ radius, from, to }) => ({ radius, from: { x: from.x - ox, y: from.y - oy }, to: { x: to.x - ox, y: to.y - oy } })),
        crease: moved(crease),
        unread: lists.X,
    };
}

/** Straight pieces of SVG paths; a round is `arcSegments` pieces. */
export function pathLines(paths: string[], arcSegments = 256): Line[] {
    return paths.filter(Boolean).flatMap((d) => svgPathToPolylines(d, { precise: true, arcSegments })).flatMap(({ pts, closed }) => {
        const all = pts.slice(1).map((b, i): Line => [pts[i], b]);
        return (closed && pts.length > 2 ? [...all, [pts[pts.length - 1], pts[0]] as Line] : all).filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) > 1e-7);
    });
}

/** One of our pieces (or the whole sheet, with no part), from its own cut corner. */
export function ourPiece(result: DielineResult, part: string | null = null): { cut: Line[]; crease: Line[]; size: [number, number] } {
    const one = extractPart(result, part);
    const cut = pathLines([one.cutPath]);
    const [ox, oy] = [Math.min(...cut.flat().map((p) => p.x)), Math.min(...cut.flat().map((p) => p.y))];
    const moved = (lines: Line[]) => lines.map(([a, b]): Line => [{ x: a.x - ox, y: a.y - oy }, { x: b.x - ox, y: b.y - oy }]);
    const far = (pick: (p: Pt) => number) => Math.round((Math.max(...cut.flat().map(pick)) - pick({ x: ox, y: oy })) * 10000) / 10000;
    return { cut: moved(cut), crease: moved(pathLines(one.creasePaths)), size: [far((p) => p.x), far((p) => p.y)] };
}

const toSegment = (p: Pt, [a, b]: Line) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
};

/**
 * The furthest any point of `from` (every `step` mm along it) lies from the lines of `to`, and where. 0 when `from`
 * is empty, Infinity when only `to` is.
 */
export function furthestFrom(from: Line[], to: Line[], step = 0.25): { gap: number; at: Pt | null } {
    let worst = { gap: 0, at: null as Pt | null };
    // Lines by the cell of a coarse grid they pass, so a point asks only the lines near it.
    const CELL = 10;
    const cells = new Map<string, Line[]>();
    for (const line of to) {
        const [a, b] = line;
        for (let i = Math.floor(Math.min(a.x, b.x) / CELL) - 1; i <= Math.floor(Math.max(a.x, b.x) / CELL) + 1; i++) {
            for (let j = Math.floor(Math.min(a.y, b.y) / CELL) - 1; j <= Math.floor(Math.max(a.y, b.y) / CELL) + 1; j++) {
                const key = `${i},${j}`;
                if (!cells.has(key)) cells.set(key, []);
                cells.get(key)!.push(line);
            }
        }
    }
    for (const [a, b] of from) {
        const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
        for (let k = 0; k <= steps; k++) {
            const p = { x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps };
            // A line in the point's own cell (they are filed one cell wide of their box) is within CELL of it, or none is.
            let near = Infinity;
            for (const line of cells.get(`${Math.floor(p.x / CELL)},${Math.floor(p.y / CELL)}`) ?? []) near = Math.min(near, toSegment(p, line));
            if (near === Infinity) for (const line of to) near = Math.min(near, toSegment(p, line));
            if (near > worst.gap) worst = { gap: near, at: p };
        }
    }
    return worst;
}

export type ReadingGaps = {
    /** Pacdora's cuts lie this far from ours at most, and ours from Pacdora's. */
    theirCutOnOurs: number;
    ourCutOnTheirs: number;
    theirCreaseOnOurs: number;
    ourCreaseOnTheirs: number;
    /** The overall size, ours less Pacdora's cut box. */
    size: [number, number];
    /** Where each of the four is worst, for a failing test's message. */
    where: string;
};

/**
 * A Pacdora reading against one of our pieces, both ways. The page writes some folds as a 0.0001 mm tick at the fold's
 * start; a box that draws the whole fold there passes `minCrease` to leave ticks shorter than that out of Pacdora's
 * side when asking whether Pacdora's creases lie on ours (ours are still held against every mark of Pacdora's).
 */
export function readingGaps(theirs: PacdoraReading, ours: { cut: Line[]; crease: Line[]; size: [number, number] }, minCrease = 0): ReadingGaps {
    const creases = theirs.crease.filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) >= minCrease);
    const far = (pick: (p: Pt) => number) => Math.max(...theirs.cut.flat().map(pick));
    const pairs = {
        theirCutOnOurs: furthestFrom(theirs.cut, ours.cut),
        ourCutOnTheirs: furthestFrom(ours.cut, theirs.cut),
        theirCreaseOnOurs: furthestFrom(creases, ours.crease),
        ourCreaseOnTheirs: furthestFrom(ours.crease, theirs.crease),
    };
    const r = (v: number) => Math.round(v * 10000) / 10000;
    return {
        theirCutOnOurs: r(pairs.theirCutOnOurs.gap),
        ourCutOnTheirs: r(pairs.ourCutOnTheirs.gap),
        theirCreaseOnOurs: r(pairs.theirCreaseOnOurs.gap),
        ourCreaseOnTheirs: r(pairs.ourCreaseOnTheirs.gap),
        size: [r(ours.size[0] - far((p) => p.x)), r(ours.size[1] - far((p) => p.y))],
        where: Object.entries(pairs).filter(([, v]) => v.at && v.gap > 0.005).map(([name, v]) => `${name} ${r(v.gap)} at ${r(v.at!.x)},${r(v.at!.y)}`).join('; '),
    };
}
