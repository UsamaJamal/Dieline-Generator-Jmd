import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import reference from './reference/jewelry-361010.json';
import { editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { extractPart, generateDieline, withBoard } from './index';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 361010, Manufacture 184 × 104 × 42 mm in 2 mm board. The reference is the user's own .ai. */
const box = (board = 2, patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'rigid-jewelry', construction: 'rigid', unit: 'mm', length: 184, width: 104, depth: 42, thickness: board,
    rigid: { boardThickness: board, turnIn: 30, magnet: true }, ...patch,
});

type Line = Pt[];
const lines = (paths: string[]): Line[] => paths.flatMap((d) => svgPathToPolylines(d, { arcSegments: 64 })).map((l) => l.pts);
const closed = (paths: string[]): Line[] =>
    lines(paths.flatMap((d) => d.split(/(?=M)/))).map((l, i) => (paths.flatMap((d) => d.split(/(?=M)/))[i].includes('Z') ? [...l, l[0]] : l));

/** Points every `step` mm along lines. */
const walk = (drawn: Line[], step = 0.5): Pt[] =>
    drawn.flatMap((l) =>
        l.slice(1).flatMap((b, i) => {
            const a = l[i];
            const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
            return Array.from({ length: n + 1 }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }));
        }),
    );
const toSegment = (p: Pt, a: Pt, b: Pt) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
};
/** The furthest any point of `from` is from `to`. */
const furthest = (from: Line[], to: Line[]) => {
    const segments = to.flatMap((l) => l.slice(1).map((b, i) => [l[i], b] as const));
    let worst = { off: 0, at: { x: 0, y: 0 } };
    for (const p of walk(from)) {
        let near = Infinity;
        for (const [a, b] of segments) {
            if (Math.min(a.x, b.x) - p.x > near || p.x - Math.max(a.x, b.x) > near || Math.min(a.y, b.y) - p.y > near || p.y - Math.max(a.y, b.y) > near) continue;
            near = Math.min(near, toSegment(p, a, b));
        }
        if (near > worst.off) worst = { off: near, at: p };
    }
    return worst;
};
const total = (drawn: Line[]) => drawn.reduce((sum, l) => sum + l.slice(1).reduce((s, b, i) => s + Math.hypot(b.x - l[i].x, b.y - l[i].y), 0), 0);

/** The reference's Bézier curves as short lines: the parser's own eight per curve are up to 0.1 mm off. */
const fine = (d: string) => {
    let at = [0, 0];
    return d.replace(/([MLC])([^MLCZ]*)/g, (_, cmd: string, rest: string) => {
        const v = rest.match(/-?[\d.]+/g)!.map(Number);
        const from = at;
        at = v.slice(-2);
        if (cmd !== 'C') return `${cmd}${v.join(' ')}`;
        return Array.from({ length: 48 }, (_, k) => {
            const t = (k + 1) / 48, u = 1 - t;
            return 'L' + [0, 1].map((i) => u ** 3 * from[i] + 3 * u * u * t * v[i] + 3 * u * t * t * v[2 + i] + t ** 3 * v[4 + i]).join(' ');
        }).join('');
    });
};


/** The lines of one sheet, from its cut outline's top left corner. */
const sheet = (result: ReturnType<typeof generateDieline>, part: string) => {
    const one = extractPart(result, part);
    const raw = { cut: closed([one.cutPath].flat().map(fine)), crease: lines(one.creasePaths), bleed: closed([one.bleedPath].flat().map(fine)) };
    const all = raw.cut.flat();
    const [x, y] = [Math.min(...all.map((p) => p.x)), Math.min(...all.map((p) => p.y))];
    const move = (drawn: Line[]) => drawn.map((l) => l.map((p) => ({ x: p.x - x, y: p.y - y })));
    return { cut: move(raw.cut), crease: move(raw.crease), bleed: move(raw.bleed), size: [Math.max(...all.map((p) => p.x)) - x, Math.max(...all.map((p) => p.y)) - y] };
};
const result = generateDieline(box());
type Part = keyof typeof reference.sheets;
const PARTS = Object.keys(reference.sheets) as Part[];

/**
 * Pacdora's Info panel, read 2026-12-23: board, inner size, outer size. Pacdora opens at 190 × 109.5 × 47.5 outside, as
 * its boards are drawn, and says 0.3 mm more each way once the thickness is touched, also back at 2 mm. Ours are the boards.
 */
const BOARDS: [number, number[], number[]][] = [
    [1, [182, 102, 41], [190.3, 107.8, 45.8]],
    [2, [180, 100, 40], [190.3, 109.8, 47.8]],
    [2.2, [179.6, 99.6, 39.8], [190.3, 110.2, 48.2]],
    [3, [178, 98, 39], [190.3, 111.8, 49.8]],
    [4, [176, 96, 38], [190.3, 113.8, 51.8]],
];

describe('flip top jewelry box vs Pacdora 361010', { timeout: 60_000 }, () => {
    it('lays out the five sheets in Pacdora order, each named', () => {
        expect(result.parts).toEqual(PARTS);
        expect(result.sheetLabels?.map((l) => l.text)).toEqual([
            'Hard board paper of interior box',
            'Wrapping paper of interior box',
            'Hard board paper of cover box',
            'Outside - Wrapping paper of cover box',
            'Inside - Wrapping paper of cover box',
        ]);
    });

    describe.each(PARTS)('%s', (part) => {
        const own = sheet(result, part);
        it.each([['cut', 0.05], ['crease', 0.151], ['bleed', 0.16]] as const)('has the same %s lines', (layer, tolerance) => {
            const paths = (reference.sheets[part] as Partial<Record<typeof layer, string[]>>)[layer];
            // Bare board has no bleed.
            if (!paths) return expect(own[layer]).toEqual([]);
            // The tray wrap's crease has a 0.15 mm stub at one corner that ours leaves out.
            const theirs = layer === 'crease' ? lines(paths) : closed(paths.map(fine));
            const [missing, extra] = [furthest(theirs, own[layer]), furthest(own[layer], theirs)];
            expect(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
            expect(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
            if (layer !== 'bleed') expect(Math.abs(total(own[layer]) - total(theirs))).toBeLessThan(0.3);
        });
    });

    it.each(BOARDS)('%s mm board: the inner and outer size follow it as on Pacdora', (board, inner, outer) => {
        const { sizes } = generateDieline({ ...box(), ...withBoard(box(), board, 'manufacture') });
        expect([sizes!.inner!, sizes!.outer!].map((s) => [s.length, s.width, s.depth])).toEqual([inner, outer.map((v) => Math.round((v - 0.3) * 100) / 100)]);
        expect(sizes!.knife).toEqual({ length: 184, width: 104, depth: 42 });
    });

    it.each([0.5, 1, 1.5, 2, 2.5, 3, 4])('%s mm board: every sheet is drawn whole', (board) => {
        const r = generateDieline(box(board));
        const size = (part: string) => sheet(r, part).size;
        expect(size('base-board')[0]).toBeCloseTo(268, 2);
        expect(size('lid-board')[0]).toBeCloseTo(190, 2);
        // Flap, top, spine and bottom: seven thicknesses in all.
        expect(size('lid-board')[1]).toBeCloseTo(297 + 7 * board, 2);
        expect(r.panels.every((p) => p.polygon.every((q) => Number.isFinite(q.x + q.y)))).toBe(true);
    });

    it('opens on 2 mm board in manufacture size, with its three arrows', () => {
        expect(isManufactureTemplate(box())).toBe(true);
        expect(editorCatalogueMeasurement(box(), 'flip-top-jewelry-box')?.material).toBe('wrap-paper');
        for (const side of ['outside', 'inside'] as const) {
            expect(pickBasicDimensions(result, side, box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([184, 104, 42]);
        }
    });

    // Read on Pacdora, 31 December 2026: one magnet up to 100 mm of length, three from 160.
    it.each([[60, 1], [100, 1], [101, 2], [110, 2], [156, 2], [159, 2], [160, 3], [184, 3], [400, 3]])('%s mm long: %s magnets in the tray and as many marks on the flap', (length, count) => {
        const { panels } = generateDieline(box(2, { length }));
        expect(panels.find((p) => p.id === 'base-board-front')!.holes).toHaveLength(count);
        expect(panels.find((p) => p.id === 'lid-board-flap')!.slits).toHaveLength(count);
    });

    it.each([[100, [50], [50]], [101, [27.5, 73.5], [27.5, 76.5]], [184, [27.5, 92, 156.5], [27.5, 95, 162.5]]])('%s mm long: the magnets stand where Pacdora has them', (length, seats, marks) => {
        const { panels } = generateDieline(box(2, { length }));
        const [front, flap] = ['base-board-front', 'lid-board-flap'].map((id) => panels.find((p) => p.id === id)!);
        const left = (pts: Pt[]) => Math.min(...pts.map((q) => q.x));
        front.holes!.forEach((h, i) => expect((left(h) + Math.max(...h.map((q) => q.x))) / 2 - left(front.polygon)).toBeCloseTo(seats[i], 1));
        flap.slits!.forEach((s, i) => expect(s.a.x - left(flap.polygon)).toBeCloseTo(marks[i], 1));
    });

    it('stands the tray in its cover', () => {
        const pieces = buildAssembly('rigid-jewelry', result, 1, 2);
        expect(pieces.map((p) => p.key)).toEqual(expect.arrayContaining(['base', 'lid']));
        expect(pieces.map((p) => p.key)).not.toContain('liner');
        expect(pieces.every((p) => p.position.every(Number.isFinite))).toBe(true);
    });
});
