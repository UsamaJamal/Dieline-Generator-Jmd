import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { flipMagnetic360110Bleed } from './styles/rigid-flip-magnetic-360110';
import reference from './reference/flip-top-magnetic-360110.json';
import { editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { extractPart, generateDieline, withBoard } from './index';
import { buildDielineResult } from './result';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 360110, Manufacture 184 × 104 × 42 mm in 2 mm board. The reference is the user's own .ai. */
const box = (board = 2, patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'rigid-flip-magnetic', construction: 'rigid', unit: 'mm', length: 184, width: 104, depth: 42, thickness: board,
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
    const one = buildDielineResult(panels, flipMagnetic360110Bleed(panels));
    // Bare board has no bleed.
    if (extractPart(result, part).bleedPath.length === 0) one.bleedPath = '';
    const raw = { cut: closed([one.cutPath].flat().map(fine)), crease: lines(one.creasePaths), bleed: closed([one.bleedPath].flat().map(fine)) };
    const all = raw.cut.flat();
    const [x, y] = [Math.min(...all.map((p) => p.x)), Math.min(...all.map((p) => p.y))];
    const move = (drawn: Line[]) => drawn.map((l) => l.map((p) => ({ x: p.x - x, y: p.y - y })));
    return { cut: move(raw.cut), crease: move(raw.crease), bleed: move(raw.bleed), size: [Math.max(...all.map((p) => p.x)) - x, Math.max(...all.map((p) => p.y)) - y] };
};
const result = generateDieline(box());

/** Pacdora's drawing at each board, read 2026-12-28: [width, height, cut length without the magnets' holes] of the tray's wrap and its strip and the cover's sheets, and all crease lengths. */
const BOARDS: [number, Partial<Record<Part, number[]>>, number][] = [
    [0.5, { base: [424.1, 78.3, 1173.902], 'back-strip': [181.7, 30.6, 424.6], 'lid-liner': [189, 295.389, 931.563], lid: [231.2, 338.789, 1100.899] }, 6102.523],
    [1, { base: [424.1, 78.8, 1177.401], 'back-strip': [181.7, 31.1, 425.6], 'lid-liner': [188, 294.779, 928.538], lid: [232.2, 342.801, 1110.705] }, 6119.231],
    [1.5, { base: [424.1, 79.3, 1183.462], 'back-strip': [181.7, 31.6, 426.6], 'lid-liner': [187, 294.168, 925.514], lid: [233.2, 346.813, 1120.51] }, 6134.579],
    [2, { base: [424.1, 79.8, 1179.933], 'back-strip': [180.7, 32.1, 425.6], 'lid-liner': [186, 293.558, 922.49], lid: [234.2, 350.825, 1130.316] }, 6150.009],
    [2.5, { base: [424.1, 80.3, 1181.068], 'back-strip': [180.7, 32.6, 426.6], 'lid-liner': [185, 292.947, 919.466], lid: [235.2, 354.837, 1140.121] }, 6167.378],
    [3, { base: [424.1, 80.8, 1186.027], 'back-strip': [180.7, 33.1, 427.6], 'lid-liner': [184, 292.337, 916.442], lid: [236.2, 358.849, 1149.927] }, 6183.869],
    [4, { base: [424.1, 81.8, 1198.037], 'back-strip': [180.7, 34.1, 429.6], 'lid-liner': [184, 291.125, 914.351], lid: [240.2, 366.9, 1173.444] }, 6242.736],
];

describe('flip top magnetic gift box vs Pacdora 360110', { timeout: 60_000 }, () => {
    it('lays out the six sheets in Pacdora order, each named', () => {
        expect(result.sheetLabels?.map((l) => l.text)).toEqual([
            'Hard board paper of interior box', 'Wrapping paper of interior box', 'Back - Wrapping paper of interior box',
            'Hard board paper of cover box', 'Inside - Wrapping paper of cover box', 'Outside - Wrapping paper of cover box',
        ]);
    });

    describe.each(PARTS)('%s', (part) => {
        const own = sheet(result, part);
        it.each([['cut', 0.05], ['crease', 0.05], ['bleed', 0.05]] as const)('has the same %s lines', (layer, tolerance) => {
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

    // Pacdora's Info panel, read 2026-12-28: board, inner size.
    it.each([[2, [180, 100, 40]], [4, [176, 96, 38]]])('%s mm board: the inner size follows it', (board, inner) => {
        const { sizes } = generateDieline(box(board));
        const list = (s: { length: number; width: number; depth: number }) => [s.length, s.width, s.depth];
        expect(list(sizes!.inner!)).toEqual(inner);
        expect(list(sizes!.knife!)).toEqual([184, 104, 42]);
        if (board === 2) expect(list(sizes!.outer!)).toEqual([190.3, 109.3, 47.3]);
    });

    it('shuts its cover round the tray, the flap in front of it', () => {
        const pieces = Object.fromEntries(buildAssembly('rigid-flip-magnetic', result, 1, 2).map((piece) => [piece.key, pieceWorldBounds(piece)]));
        expect(Object.keys(pieces).sort()).toEqual(['back-strip', 'base', 'lid', 'lid-liner-bottom', 'lid-liner-flap', 'lid-liner-spine', 'lid-liner-top']);
        const [tray, cover] = [pieces.base, pieces.lid];
        for (const axis of ['x', 'y', 'z'] as const) {
            expect(tray.min[axis]).toBeGreaterThan(cover.min[axis]);
            expect(tray.max[axis]).toBeLessThan(cover.max[axis]);
        }
        expect(pieces['lid-liner-top'].min.y).toBeGreaterThan(tray.max.y);
        expect(pieces['lid-liner-flap'].min.z).toBeGreaterThan(tray.max.z);
        expect([cover.max.x - cover.min.x, cover.max.z - cover.min.z, cover.max.y - cover.min.y]).toEqual([190, 109, 47].map((v) => expect.closeTo(v, 0)));
    });

    it('opens on 2 mm board in manufacture size, with its three arrows', () => {
        expect(isManufactureTemplate(box())).toBe(true);
        expect(editorCatalogueMeasurement(box(), 'flip-top-magnetic-gift-box-360110')?.material).toBe('wrap-paper');
        for (const side of ['outside', 'inside'] as const) {
            expect(pickBasicDimensions(result, side, box()).map((d) => Math.round(d.valueMm * 100) / 100).sort((a, b) => b - a)).toEqual([184, 104, 42]);
        }
        // The height is over the left end of the floor, the width at the right, both a quarter in, as Pacdora draws them.
        const [, width, height] = pickBasicDimensions(result, 'outside', box()).sort((a, b) => b.valueMm - a.valueMm);
        expect(width.x1 - height.x1).toBeCloseTo(92, 1);
    });
});
