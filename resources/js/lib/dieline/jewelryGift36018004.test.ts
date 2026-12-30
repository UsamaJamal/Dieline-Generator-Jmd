import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import reference from './reference/jewelry-gift-36018004.json';
import { editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { extractPart, generateDieline, withBoard } from './index';
import { buildDielineResult } from './result';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 36018004, Manufacture 370 × 120 × 45 mm in 2 mm board. The reference is the user's own .ai. */
const box = (board = 2, patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'rigid-jewelry-gift', construction: 'rigid', unit: 'mm', length: 370, width: 120, depth: 45, thickness: board,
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
    const one = buildDielineResult(result.panels.filter((p) => p.part === part));
    // Bare board has no bleed.
    if (extractPart(result, part).bleedPath.length === 0) one.bleedPath = '';
    const raw = { cut: closed([one.cutPath].flat().map(fine)), crease: lines(one.creasePaths), bleed: closed([one.bleedPath].flat().map(fine)) };
    const all = raw.cut.flat();
    const [x, y] = [Math.min(...all.map((p) => p.x)), Math.min(...all.map((p) => p.y))];
    const move = (drawn: Line[]) => drawn.map((l) => l.map((p) => ({ x: p.x - x, y: p.y - y })));
    return { cut: move(raw.cut), crease: move(raw.crease), bleed: move(raw.bleed), size: [Math.max(...all.map((p) => p.x)) - x, Math.max(...all.map((p) => p.y)) - y] };
};
const result = generateDieline(box());

/** Pacdora's drawing at each board, read 2026-12-28: [width, height, cut length] of the tray's and the frame's sheets, and all crease lengths. */
const BOARDS: [number, Partial<Record<Part, number[]>>, number][] = [
    [0.5, { 'base-board': [460, 210, 1639.279], base: [503.3, 253.3, 1667.435], 'sleeve-a-board': [485.8, 99, 1173.6], 'sleeve-a': [525.6, 130, 1358.899], 'sleeve-b-board': [485.8, 99, 1171.6], 'sleeve-b': [485.3, 130, 1291.171] }, 10899],
    [1, { 'base-board': [460, 210, 1631.279], base: [504.3, 254.3, 1671.773], 'sleeve-a-board': [483.8, 98, 1171.6], 'sleeve-a': [523.6, 129.5, 1353.97], 'sleeve-b-board': [483.8, 98, 1167.6], 'sleeve-b': [483.3, 129.5, 1286.242] }, 10861],
    [1.5, { 'base-board': [460, 210, 1623.279], base: [505.3, 255.3, 1676.65], 'sleeve-a-board': [481.8, 97, 1169.6], 'sleeve-a': [521.6, 129, 1349.041], 'sleeve-b-board': [481.8, 97, 1163.6], 'sleeve-b': [481.3, 129, 1281.313] }, 10839],
    [2, { 'base-board': [460, 210, 1615.279], base: [506.3, 256.3, 1682.751], 'sleeve-a-board': [479.8, 96, 1167.6], 'sleeve-a': [519.6, 128.5, 1344.112], 'sleeve-b-board': [479.8, 96, 1159.6], 'sleeve-b': [479.3, 128.5, 1276.384] }, 10809],
    [2.5, { 'base-board': [460, 210, 1615.279], base: [507.3, 257.3, 1688.938], 'sleeve-a-board': [477.8, 95, 1163.6], 'sleeve-a': [517.6, 128, 1339.183], 'sleeve-b-board': [477.8, 95, 1153.6], 'sleeve-b': [477.3, 128, 1271.455] }, 10787],
    [3, { 'base-board': [460, 210, 1615.279], base: [508.3, 258.3, 1691.663], 'sleeve-a-board': [475.8, 94, 1159.6], 'sleeve-a': [515.6, 127.5, 1334.254], 'sleeve-b-board': [475.8, 94, 1147.6], 'sleeve-b': [475.3, 127.5, 1266.526] }, 10757],
    [4, { 'base-board': [460, 210, 1615.279], base: [510.3, 260.3, 1700.929], 'sleeve-a-board': [471.8, 92, 1151.6], 'sleeve-a': [511.6, 126.5, 1324.396], 'sleeve-b-board': [471.8, 92, 1135.6], 'sleeve-b': [471.3, 126.5, 1256.668] }, 10721],
];

describe('jewelry gift box vs Pacdora 36018004', { timeout: 60_000 }, () => {
    it('lays out the eight sheets in Pacdora order, each named', () => {
        expect(result.sheetLabels?.map((l) => l.text)).toEqual([
            'Hard board paper of bottom box', 'Wrapping paper of bottom box',
            'Hard board paper of top box', 'Wrapping paper of top box',
            'Left - Hard board paper of interior frame', 'Left - wrapping paper of interior frame',
            'Right - Hard board paper of interior frame', 'Right - wrapping paper of interior frame',
        ]);
    });

    // The bleed is up to 0.72 mm off beside the notches of the frame's wraps, and 0.15 mm at the trays' corners.
    describe.each(PARTS)('%s', (part) => {
        const own = sheet(result, part);
        it.each([['cut', 0.05], ['crease', 0.05], ['bleed', 0.72]] as const)('has the same %s lines', (layer, tolerance) => {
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
        expect(Math.abs(total(lines(r.creasePaths)) - crease)).toBeLessThan(0.1);
    });

    // Pacdora's Info panel, read 2026-12-28: board, inner size, outer size.
    it.each([[2, [361.4, 111.4, 96]], [4, [353.4, 103.4, 92]]])('%s mm board: the inner size follows it, the outer does not', (board, inner) => {
        const { sizes } = generateDieline(box(board));
        const list = (s: { length: number; width: number; depth: number }) => [s.length, s.width, s.depth];
        expect(list(sizes!.inner!)).toEqual(inner);
        expect(list(sizes!.outer!)).toEqual([370.3, 120.3, 100.3]);
        expect(list(sizes!.knife!)).toEqual([370, 120, 45]);
    });

    it('opens on 2 mm board in manufacture size, with its three arrows', () => {
        expect(isManufactureTemplate(box())).toBe(true);
        expect(editorCatalogueMeasurement(box(), 'jewelry-gift-box')?.material).toBe('wrap-paper');
        for (const side of ['outside', 'inside'] as const) {
            expect(pickBasicDimensions(result, side, box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([370, 120, 45]);
        }
    });

    it('shuts its top on the frame, 10 mm above the bottom', () => {
        const pieces = Object.fromEntries(buildAssembly('rigid-jewelry-gift', result, 1, 2).map((piece) => [piece.key, pieceWorldBounds(piece)]));
        expect(Object.keys(pieces).sort()).toEqual(['base', 'lid', 'sleeve-a', 'sleeve-b']);
        expect(pieces.lid.min.y - pieces.base.max.y).toBeCloseTo(10, 0);
        expect(pieces.lid.max.y - pieces.base.min.y).toBeCloseTo(100.3, 0);
        for (const key of ['sleeve-a', 'sleeve-b']) {
            expect(pieces[key].min.x).toBeGreaterThan(pieces.base.min.x);
            expect(pieces[key].max.x).toBeLessThan(pieces.base.max.x);
        }
    });
});
