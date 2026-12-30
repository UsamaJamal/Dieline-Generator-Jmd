import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import reference from './reference/box-with-lid-360011.json';
import { editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { extractPart, generateDieline, withBoard } from './index';
import { buildDielineResult } from './result';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 360011, Manufacture 184.3 × 104.3 × 42.15 mm in 2 mm board. The reference is the user's own .ai. */
const box = (board = 2, patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'rigid-lined-lid', construction: 'rigid', unit: 'mm', length: 184.3, width: 104.3, depth: 42.15, thickness: board,
    rigid: { boardThickness: board, turnIn: 20 }, ...patch,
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

type Part = keyof typeof reference.sheets;
const PARTS = Object.keys(reference.sheets) as Part[];
/** The lines of one sheet, from its cut outline's top left corner. */
const sheet = (result: ReturnType<typeof generateDieline>, part: Part) => {
    const panels = result.panels.filter((p) => p.part === part);
    const one = buildDielineResult(panels);
    // Bare board has no bleed.
    if (extractPart(result, part).bleedPath.length === 0) one.bleedPath = '';
    const raw = { cut: closed([one.cutPath].flat().map(fine)), crease: lines(one.creasePaths), bleed: closed([one.bleedPath].flat().map(fine)) };
    const all = raw.cut.flat();
    const [x, y] = [Math.min(...all.map((p) => p.x)), Math.min(...all.map((p) => p.y))];
    const move = (drawn: Line[]) => drawn.map((l) => l.map((p) => ({ x: p.x - x, y: p.y - y })));
    return { cut: move(raw.cut), crease: move(raw.crease), bleed: move(raw.bleed), size: [Math.max(...all.map((p) => p.x)) - x, Math.max(...all.map((p) => p.y)) - y] };
};
const result = generateDieline(box());

/** Pacdora's drawing at each board, read 2026-12-28: [width, height, cut length] of each sheet, and all crease lengths (the bottom board's front crease is drawn twice there). */
const BOARDS: [number, Record<Part, number[]>, number][] = [
    [1.5, { 'base-board': [268.6, 188.6, 1178.219], base: [368.8, 288.8, 1390.278], liner: [178.3, 98.3, 553.2], 'lid-board': [276.9, 196.9, 1221.661], lid: [380.5, 300.5, 1437.078], 'lid-liner': [183.6, 103.6, 574.4] }, 6511],
    [2, { 'base-board': [268.6, 188.6, 1170.218], base: [368.8, 288.8, 1389.631], liner: [177.3, 97.3, 549.2], 'lid-board': [278.9, 198.9, 1225.075], lid: [383.5, 303.5, 1448.431], 'lid-liner': [183.6, 103.6, 574.4] }, 6517],
    [2.5, { 'base-board': [268.6, 188.6, 1170.218], base: [368.8, 288.8, 1389.099], liner: [176.3, 96.3, 545.2], 'lid-board': [280.9, 200.9, 1236.49], lid: [386.5, 306.5, 1459.9], 'lid-liner': [183.6, 103.6, 574.4] }, 6523],
    [3, { 'base-board': [268.6, 188.6, 1170.218], base: [368.8, 288.8, 1383.143], liner: [175.3, 95.3, 541.2], 'lid-board': [282.9, 202.9, 1247.904], lid: [389.5, 309.5, 1465.943], 'lid-liner': [183.6, 103.6, 574.4] }, 6521],
    [4, { 'base-board': [268.6, 188.6, 1170.218], base: [368.8, 288.8, 1382.004], liner: [173.3, 93.3, 533.2], 'lid-board': [286.9, 206.9, 1270.732], lid: [395.5, 315.5, 1488.804], 'lid-liner': [183.6, 103.6, 574.4] }, 6549],
];

describe('box with lid, luxury box vs Pacdora 360011', { timeout: 60_000 }, () => {
    it('lays out the six sheets in Pacdora order, each named', () => {
        expect(result.sheetLabels?.map((l) => l.text)).toEqual(['bottom', 'top'].flatMap((box) => ['Hard board paper', 'Outside - Wrapping paper', 'Inside - Wrapping paper'].map((sheet) => `${sheet} of ${box} box`)));
    });

    describe.each(PARTS)('%s', (part) => {
        const own = sheet(result, part);
        // Pacdora's bleed is not quite 3 mm off beside the rounds over the trays' rims, as on 36018004.
        it.each([['cut', 0.05], ['crease', 0.05], ['bleed', 0.16]] as const)('has the same %s lines', (layer, tolerance) => {
            const paths = (reference.sheets[part] as Partial<Record<typeof layer, string[]>>)[layer];
            if (!paths) return expect(own[layer]).toEqual([]);
            const from = layer === 'crease' ? lines(paths) : closed(paths.map(fine));
            const [missing, extra] = [furthest(from, own[layer]), furthest(own[layer], from)];
            expect(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
            expect(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
        });
    });

    it.each(BOARDS)('%s mm board: every sheet as on Pacdora', (board, pieces, crease) => {
        const r = generateDieline({ ...box(), ...withBoard(box(), board, 'manufacture') });
        for (const [part, [w, h, cut]] of Object.entries(pieces)) {
            const own = sheet(r, part as Part);
            expect([own.size[0] - w, own.size[1] - h, (total(own.cut) - cut) / 4].map((v) => +v.toFixed(2)), part).toEqual([0, 0, 0].map((v) => expect.closeTo(v, 1)));
        }
        expect(Math.abs(total(lines(r.creasePaths)) + 184.3 - crease)).toBeLessThan(0.1);
    });

    // Pacdora's Info panel, read 2026-12-28: board, inner and outer size.
    it.each([[2, [180, 100, 40], [190.9, 110.9, 44.6]], [4, [176, 96, 38], [194.9, 114.9, 46.6]]])('%s mm board: the inner and outer sizes follow it', (board, inner, outer) => {
        const { sizes } = generateDieline(box(board));
        const list = (s: { length: number; width: number; depth: number }) => [s.length, s.width, s.depth];
        expect(list(sizes!.inner!)).toEqual(inner);
        expect(list(sizes!.knife!)).toEqual([184.3, 104.3, 42.15]);
        expect(list(sizes!.outer!)).toEqual(outer);
    });

    const at = (progress: number) => Object.fromEntries(buildAssembly('rigid-lined-lid', result, progress, 2).map((piece) => [piece.key, pieceWorldBounds(piece)]));
    it('shuts its lid over the box, down to the bottom, and lifts it straight off', () => {
        const shut = at(1);
        expect(Object.keys(shut).sort()).toEqual(['base', 'lid', 'lid-liner', 'liner']);
        for (const axis of ['x', 'z'] as const) {
            expect(shut.base.min[axis]).toBeGreaterThan(shut.lid.min[axis]);
            expect(shut.base.max[axis]).toBeLessThan(shut.lid.max[axis]);
        }
        expect(shut.lid.max.y).toBeGreaterThan(shut.base.max.y);
        expect(shut.lid.min.y).toBeCloseTo(shut.base.min.y, 0);
        const open = at(0);
        expect(open.lid.min.y).toBeGreaterThan(open.base.max.y);
        expect(open.lid.min.x).toBeCloseTo(shut.lid.min.x, 5);
        expect(open.base.max.y).toBeCloseTo(shut.base.max.y, 5);
    });

    it('opens on 2 mm board in manufacture size, with its three arrows', () => {
        expect(isManufactureTemplate(box())).toBe(true);
        expect(editorCatalogueMeasurement(box(), 'custom-dimensions-box-with-lid-luxury-box')?.material).toBe('wrap-paper');
        for (const side of ['outside', 'inside'] as const) {
            expect(pickBasicDimensions(result, side, box()).map((d) => Math.round(d.valueMm * 100) / 100).sort((a, b) => b - a)).toEqual([184.3, 104.3, 42.15]);
        }
        // Width and height are one above the other at the right, a quarter in, as Pacdora draws them.
        const [, width, height] = pickBasicDimensions(result, 'outside', box()).sort((a, b) => b.valueMm - a.valueMm);
        expect(width.x1 - height.x1).toBeCloseTo(0, 1);
    });
});
