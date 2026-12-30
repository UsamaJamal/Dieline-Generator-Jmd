import { expect, it } from 'vitest';
import type { BoxParams, DielineResult, Panel, Pt } from '../../types/design';
import { backOpenLocks } from './flapSpecs';
import { resolveFlaps } from './flaps';
import { generateDieline } from './index';
import { bookSleeveSizes } from './styles/book-sleeve';
import { giftDrawerInsertSizes } from './styles/gift-drawer-insert';
import { tearOpenSizes } from './styles/tear-open';
import { svgPathToPolylines } from './svgPath';

/**
 * Range check: a box compared with what Pacdora draws at many sizes, not only at its default one
 * (docs/pacdora-reverse-engineering/range-check.md). The numbers in `reference/range/*.json` are read from
 * Pacdora's own drawing; none of them may come from our generator.
 */
type Row = { size: number[]; crease: number; sheet?: number[]; cut?: number; pieces?: (number | null)[][] };
export type Readings = {
    source: string;
    params: object;
    /** Pieces that Pacdora draws this far apart, side by side (mm). */
    gap?: number;
    /** How far the whole length of the cuts may be off (mm), where it is more than the usual 0.15. */
    cutTolerance?: number;
    /** Sizes that are NOT matched yet: how far off the cut and crease lengths are, and why. */
    known: Record<string, unknown>;
    rows: unknown[];
};
type Known = { cut?: number; crease?: number; sheet?: boolean; why: string };

const LIMITS = { sheet: 0.045, cut: 0.15, crease: 0.05 };

const pointsOf = (path: string) => svgPathToPolylines(path, { arcSegments: 64 });
function lengthOf(path: string): number {
    return path.split(/(?=M)/).filter(Boolean).reduce((sum, one) => sum + pointsOf(one).reduce((all, line) => {
        const pts = /z/i.test(one) ? [...line.pts, line.pts[0]] : line.pts;
        return all + pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0);
    }, 0), 0);
}
function extent(points: Pt[]) {
    const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)];
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}
const across = (panels: Panel[]) => {
    const b = extent(panels.flatMap((p) => p.polygon));
    return [b.x1 - b.x0, b.y1 - b.y0];
};

/** Lines that Pacdora's drawing has twice and ours once, where that changes with the size: [cut, crease]. */
function drawnTwice(params: BoxParams): [number, number] {
    if (params.style === 'gift-drawer-insert') {
        const s = giftDrawerInsertSizes(params);
        return [4 * Math.max(0, s.rim - s.t / 2 - s.back - s.t), 0];
    }
    // The crease before the bottom board's front wall.
    if (params.style === 'rigid-lined-lid') return [0, params.length];
    if (params.style === 'folding-display') {
        const f = resolveFlaps(params) as Record<string, number>;
        return [2 * (f.catchDepth - f.catchNotch), 0];
    }
    if (params.style === 'tear-open') {
        // The corners of the lid's end: where the tear lines lean less than 30° its line goes past their ends and back.
        const s = tearOpenSizes(params.length, params.width, params.depth, params.thickness);
        return [4 * s.round * Math.sin(Math.PI / 3 - 2 * s.angle) * Math.sin(s.angle), 0];
    }
    if (params.style === 'book-sleeve') {
        const s = bookSleeveSizes(params);
        return s.lockCount > 1 ? [0, 0] : [2 * (s.lockBase + 2 * s.lockLength) + 0.4, 2 * s.lockBase + 2.4];
    }
    return [0, 0];
}

/** Each sheet on a board with several: its cut lines' extent and length, islands counted with the sheet they are in. */
function sheets(result: DielineResult) {
    const lines = result.cutPath.split(/(?=M)/).filter(Boolean).map((path) => ({ ...extent(pointsOf(path).flatMap((l) => l.pts)), cut: lengthOf(path) }));
    const found: typeof lines = [];
    // An outline may be drawn in several lines: those that touch are one sheet.
    for (let line of lines) {
        for (let near; (near = found.findIndex((s) => line.x0 <= s.x1 + 1 && line.x1 >= s.x0 - 1 && line.y0 <= s.y1 + 1 && line.y1 >= s.y0 - 1)) >= 0;) {
            const [s] = found.splice(near, 1);
            line = { x0: Math.min(s.x0, line.x0), x1: Math.max(s.x1, line.x1), y0: Math.min(s.y0, line.y0), y1: Math.max(s.y1, line.y1), cut: s.cut + line.cut };
        }
        found.push(line);
    }
    return found;
}

/** How far our drawing is from Pacdora's at one size: extents, cut lengths and the crease length. */
function differences(readings: Readings, row: Row) {
    const [length, width, depth] = row.size;
    const params = { ...readings.params, length, width, depth } as BoxParams;
    if (params.rigid?.turnIn) params.rigid = { ...params.rigid, turnIn: Math.min(params.rigid.turnIn, depth - 1) };
    const result = generateDieline(params);
    const [cutTwice, creaseTwice] = drawnTwice(params);
    const crease = result.creasePaths.reduce((s, p) => s + lengthOf(p), 0) + creaseTwice - row.crease;
    if (row.pieces) {
        const left = sheets(result);
        const pairs = row.pieces.map(([w, h, cut]) => {
            const off = (s: (typeof left)[number]) => (w && h ? Math.hypot(s.x1 - s.x0 - w, s.y1 - s.y0 - h) : 0) + Math.abs(s.cut - cut!) * (w && h ? 1e-6 : 1);
            const best = left.reduce((a, b) => (off(b) < off(a) ? b : a));
            left.splice(left.indexOf(best), 1);
            return { sheet: w && h ? [best.x1 - best.x0 - w, best.y1 - best.y0 - h] : [], cut: cut ? best.cut - cut : null };
        });
        return { sheet: pairs.flatMap((p) => p.sheet), cut: pairs.map((p) => p.cut), crease, locks: 1 };
    }
    const parts = [...new Set(result.panels.map((p) => p.part))].map((part) => across(result.panels.filter((p) => p.part === part)));
    const [w, h] = readings.gap === undefined
        ? across(result.panels)
        : [parts.reduce((s, p) => s + p[0], 0) + readings.gap * (parts.length - 1), Math.max(...parts.map((p) => p[1]))];
    return {
        sheet: [w - row.sheet![0], h - row.sheet![1]],
        cut: [lengthOf(result.cutPath) + cutTwice - row.cut!],
        crease,
        // Pacdora draws the ends of the slits beside each lock tab of 103090 twice; a long box has two such tabs.
        locks: params.style === 'tuck-back-open' ? backOpenLocks(length) : 1,
    };
}

/**
 * One test for every size. The first row is the default size, whose lines are compared one by one in the box's own
 * test; what its cut and crease lengths differ by here is Pacdora drawing a line twice, and is taken off the others.
 */
export function checkRange(name: string, readings: Readings) {
    const TOLERANCE = { ...LIMITS, cut: readings.cutTolerance ?? LIMITS.cut };
    const rows = readings.rows as Row[];
    const known = readings.known as Record<string, Known>;
    const base = differences(readings, rows[0]);
    for (const row of rows) {
        const key = row.size.join(',');
        const not = known[key];
        it(`${name} at ${row.size.join(' × ')} mm${not ? ` (NOT matched yet: ${not.why})` : ''}`, { timeout: 60_000 }, () => {
            const d = differences(readings, row);
            const worst = {
                sheet: Math.max(0, ...d.sheet.map(Math.abs)),
                cut: Math.max(0, ...d.cut.map((c, i) => (c === null ? 0 : Math.abs(c - (base.cut[i] ?? 0) * (d.locks / base.locks))))),
                crease: Math.abs(d.crease - base.crease),
            };
            if (not) {
                // Listed openly; it must not get worse, and leaves the list once it matches.
                if (!not.sheet) expect(worst.sheet).toBeLessThanOrEqual(TOLERANCE.sheet);
                expect(worst.cut).toBeLessThanOrEqual((not.cut ?? 0) + TOLERANCE.cut);
                expect(worst.crease).toBeLessThanOrEqual((not.crease ?? 0) + TOLERANCE.crease);
                expect(worst.sheet > TOLERANCE.sheet || worst.cut > TOLERANCE.cut || worst.crease > TOLERANCE.crease).toBe(true);
                return;
            }
            expect(worst.sheet, `sheet ${JSON.stringify(worst)}`).toBeLessThanOrEqual(TOLERANCE.sheet);
            expect(worst.cut, `cut ${JSON.stringify(worst)}`).toBeLessThanOrEqual(TOLERANCE.cut);
            expect(worst.crease, `crease ${JSON.stringify(worst)}`).toBeLessThanOrEqual(TOLERANCE.crease);
        });
    }
}
