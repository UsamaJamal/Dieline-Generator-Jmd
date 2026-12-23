import { describe, expect, it } from 'vitest';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams, Pt } from '@/types/design';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import reference from './reference/jewellery-drawer-362010.json';
import { editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { extractPart, generateDieline, withBoard } from './index';
import { buildDielineResult } from './result';
import { drawerBleedPolygon } from './styles/rigid-extra';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 362010, Manufacture 184 × 104 × 42 mm in 2 mm board. The reference is the user's own .ai. */
const box = (board = 2, patch: Partial<BoxParams> = {}): BoxParams => ({
    style: 'rigid-jewelry-drawer', construction: 'rigid', unit: 'mm', length: 184, width: 104, depth: 42, thickness: board,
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
/** The lines of one sheet, from its cut outline's top left corner. The sleeve's board is on two sheets. */
const sheet = (result: ReturnType<typeof generateDieline>, part: Part) => {
    const panels = result.panels.filter((p) => (part === 'back' ? p.id === 'sboard-end' : part === 'strip' ? p.part === 'sleeve-board' && p.id !== 'sboard-end' : p.part === part));
    const one = buildDielineResult(panels, { bleedPolygon: drawerBleedPolygon });
    // Bare board has no bleed.
    if (extractPart(result, panels[0].part!).bleedPath.length === 0) one.bleedPath = '';
    const raw = { cut: closed([one.cutPath].flat().map(fine)), crease: lines(one.creasePaths), bleed: closed([one.bleedPath].flat().map(fine)) };
    const all = raw.cut.flat();
    const [x, y] = [Math.min(...all.map((p) => p.x)), Math.min(...all.map((p) => p.y))];
    const move = (drawn: Line[]) => drawn.map((l) => l.map((p) => ({ x: p.x - x, y: p.y - y })));
    return { cut: move(raw.cut), crease: move(raw.crease), bleed: move(raw.bleed), size: [Math.max(...all.map((p) => p.x)) - x, Math.max(...all.map((p) => p.y)) - y] };
};
const result = generateDieline(box());

/** Pacdora's Info panel, read 2026-12-23: board, inner size, outer size. */
const BOARDS: [number, number[], number[]][] = [
    [2, [180, 100, 40], [188, 111, 49]],
    [2.1, [179.8, 99.8, 39.9], [188.1, 111.2, 49.2]],
    [2.6, [178.8, 98.8, 39.4], [188.6, 112.2, 50.2]],
];

describe('jewellery drawer box vs Pacdora 362010', { timeout: 60_000 }, () => {
    it('lays out the five sheets in Pacdora order, each named', () => {
        expect(result.sheetLabels?.map((l) => l.text)).toEqual([
            'Hard board paper on the back panel of the exterior box',
            'Hard board paper of exterior box',
            'Wrapping paper of exterior box',
            'Hard board paper of interior box',
            'Wrapping paper of interior box',
        ]);
    });

    // The bleed is up to 0.27 mm off at the sleeve wrap's lower right corner.
    describe.each(PARTS)('%s', (part) => {
        const own = sheet(result, part);
        it.each([['cut', 0.05], ['crease', 0.05], ['bleed', 0.28]] as const)('has the same %s lines', (layer, tolerance) => {
            const paths = (reference.sheets[part] as Partial<Record<typeof layer, string[]>>)[layer];
            // Bare board has no bleed, and the back panel no creases.
            if (!paths) return expect(own[layer]).toEqual([]);
            const theirs = layer === 'crease' ? lines(paths) : closed(paths.map(fine));
            const box = theirs.flat();
            // The back panel's lines are not from its own corner.
            const [x, y] = part === 'back' ? [Math.min(...box.map((p) => p.x)), Math.min(...box.map((p) => p.y))] : [0, 0];
            const from = theirs.map((l) => l.map((p) => ({ x: p.x - x, y: p.y - y })));
            const [missing, extra] = [furthest(from, own[layer]), furthest(own[layer], from)];
            expect(missing.off, `reference line not drawn at ${JSON.stringify(missing.at)}`).toBeLessThan(tolerance);
            expect(extra.off, `line not in the reference at ${JSON.stringify(extra.at)}`).toBeLessThan(tolerance);
        });
    });

    it.each(BOARDS)('%s mm board: the inner and outer size follow it as on Pacdora', (board, inner, outer) => {
        const { sizes } = generateDieline({ ...box(), ...withBoard(box(), board, 'manufacture') });
        expect([sizes!.inner!, sizes!.outer!].map((s) => [s.length, s.width, s.depth])).toEqual([inner, outer]);
        expect(sizes!.knife).toEqual({ length: 184, width: 104, depth: 42 });
    });

    it.each([0.5, 1, 1.5, 2, 2.5, 3, 4])('%s mm board: every sheet is drawn whole', (board) => {
        const r = generateDieline(box(board));
        const size = (part: Part) => sheet(r, part).size.map((v) => Math.round(v * 100) / 100);
        expect(size('base-board')).toEqual([268, 188]);
        expect(size('strip')).toEqual([185 + board, 300 + 8 * board]);
        expect(size('back')).toEqual([44 + 2 * board, 106 + 2 * board]);
        expect(r.panels.every((p) => p.polygon.every((q) => Number.isFinite(q.x + q.y)))).toBe(true);
    });

    it('opens on 2 mm board in manufacture size, with its three arrows', () => {
        expect(isManufactureTemplate(box())).toBe(true);
        expect(editorCatalogueMeasurement(box(), 'jewellery-drawer-box')?.material).toBe('wrap-paper');
        for (const side of ['outside', 'inside'] as const) {
            expect(pickBasicDimensions(result, side, box()).map((d) => Math.round(d.valueMm * 100) / 100)).toEqual([184, 104, 42]);
        }
    });

    it('slides the tray into its sleeve, the wall with the slot last', () => {
        const at = (p: number) => Object.fromEntries(buildAssembly('rigid-jewelry-drawer', result, p, 2).map((piece) => [piece.key, pieceWorldBounds(piece)]));
        const [shut, open] = [at(1), at(0)];
        expect(Object.keys(shut).sort()).toEqual(['drawer', 'sleeve']);
        expect(shut.drawer.min.x).toBeGreaterThanOrEqual(shut.sleeve.min.x - 0.01);
        expect(shut.drawer.max.x).toBeLessThanOrEqual(shut.sleeve.max.x + 0.01);
        expect(shut.drawer.min.z).toBeGreaterThan(shut.sleeve.min.z - 0.01);
        expect(open.drawer.min.x).toBeGreaterThan(open.sleeve.max.x - 1);
    });
});
