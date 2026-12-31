import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { buildOverallDimensionSpecs } from '@/components/editor/dielineAnnotations';
import inches from '@/fixtures/dielines/flip-top-boxes-fixed-150440-inches.json';
import printEdges from '@/fixtures/dielines/print-edges/flip-top-boxes-fixed-150440.json';
import sweep from '@/fixtures/dielines/sweeps/flip-top-boxes-fixed-150440.json';
import type { BoxParams, Pt } from '@/types/design';
import { foldClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { resolveFlaps } from './flaps';
import { furthestFrom, ourPiece, pathLines, type Line } from './pacdoraReading';
import { FLIP_TOP_FIXED_STEPS, generateFlipTopFixed } from './styles/flip-top-fixed';
import { flipTopFixed150440Details } from './styles/flipTopFixed150440Profile';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 150440, read on its editor page (docs/pacdora-reverse-engineering/flip-top-fixed-150440.md). */
const box = ([length, width, depth, thickness]: number[], more: object = {}) =>
    ({ unit: 'mm', style: 'flip-top-fixed', construction: 'folding', length, width, depth, thickness, ...more }) as unknown as BoxParams;
const total = (lines: Pt[][]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);

function edgeOf(d: string) {
    const rings = svgPathToPolylines(d, { precise: true }).map(({ pts }) => pts), all = rings.flat();
    let length = 0, area = 0;
    for (const points of rings) points.forEach((p, i) => {
        const q = points[(i + 1) % points.length];
        length += Math.hypot(q.x - p.x, q.y - p.y);
        area += (p.x * q.y - p.y * q.x) / 2;
    });
    const [x, y] = [all.map((p) => p.x), all.map((p) => p.y)];
    return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y), length, Math.abs(area)];
}

const offLine = (p: Pt, [a, b]: Pt[]) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y], u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - dx * u, p.y - a.y - dy * u);
};
/** The print edge's box, length and area against the page's. */
function edgeIs(ours: number[], theirs: number[]) {
    theirs.slice(0, 4).forEach((v, i) => expect(Math.abs(ours[i] - v), `side ${i}: ${ours[i]} for ${v}`).toBeLessThanOrEqual(0.02));
    expect(Math.abs(ours[4] - theirs[4]), `length ${ours[4]} for ${theirs[4]}`).toBeLessThanOrEqual(0.05);
    expect(Math.abs(ours[5] - theirs[5]), `area ${ours[5]} for ${theirs[5]}`).toBeLessThanOrEqual(1 + 0.0005 * theirs[4]);
}

const rows = [...sweep.sets.flatMap((set) => set.rows.map((row) => ({ stock: set.stock, row }))), ...sweep.longEars.map((row) => ({ stock: row.stock, row }))];

describe('150440 against the page', () => {
    it.each(rows.map((r) => [`${r.row.input.join(' x ')} on ${r.stock}`, r] as const))('%s', (_name, { stock, row }) => {
        const params = box(row.input, { measuredEditorStock: stock }), ours = ourPiece(generateFlipTopFixed(params)), [w, h, cut, crease] = row.pieces[0];
        // The page writes two decimals, sometimes a half cut off.
        const own = Object.values(flipTopFixed150440Details(params).values);
        // Not every row had its Details tab read.
        const read = (row as { details?: number[] }).details;
        if (read) own.forEach((v, i) => expect(Math.abs(v - read[i]), `own size ${i}: ${v} for ${read[i]}`).toBeLessThanOrEqual(0.0101));
        expect(Math.abs(ours.size[0] - w)).toBeLessThanOrEqual(0.02);
        expect(Math.abs(ours.size[1] - h)).toBeLessThanOrEqual(0.02);
        // The page's own measure of an ear's round is a hair short on ears of 60 mm and more.
        expect(Math.abs(total(ours.cut) - cut)).toBeLessThanOrEqual(0.05 + 0.0005 * own[8]);
        expect(Math.abs(total(ours.crease) - crease)).toBeLessThanOrEqual(0.05);
    });
    it.each(printEdges.sets.flatMap((set) => set.rows.map((row) => [`print edge ${row.input.join(' x ')} on ${set.stock}`, set.stock, row] as const)))('%s', (_name, stock, row) => {
        edgeIs(edgeOf(generateFlipTopFixed(box(row.input, { measuredEditorStock: stock })).bleedPath), row.bleed[0]);
    });
    it('draws the whole print edge line on line, 600 x 300 x 100 on B-flute', () => {
        const { stock, input, at: [x, y], d } = sweep.edgeLine, ours = pathLines([generateFlipTopFixed(box(input, { measuredEditorStock: stock })).bleedPath]);
        const theirs = pathLines([d]).map(([a, b]): Line => [{ x: a.x + x, y: a.y + y }, { x: b.x + x, y: b.y + y }]);
        // The page rounds its lengths, ours keeps them: 0.0023 mm at the farthest.
        expect(Math.max(furthestFrom(theirs, ours, 0.5).gap, furthestFrom(ours, theirs, 0.5).gap)).toBeLessThanOrEqual(0.004);
    });
});

const FIELDS = ['liner', 'platform', 'innerWall', 'endFlap', 'rootRadius', 'cornerFlap', 'gapWidth', 'gapRadius', 'wing', 'wingRadius', 'bleed'] as const;

describe('150440 with sizes typed in Flap Details', () => {
    const typed = sweep.typed.map((row, i) => {
        const shown = Object.fromEntries(FIELDS.map((key, k) => [key, row.details[k]])) as Record<(typeof FIELDS)[number], number>;
        const { drawn } = row as { drawn?: Partial<typeof shown> };
        return { ...row, i, shown, on: (sizes: object) => box(row.input, { measuredEditorStock: row.stock, flapSizes: sizes }), set: { ...shown, ...drawn }, name: `${i}: ${row.input.join(' x ')} on ${row.stock}, ${row.details.join(' ')}` };
    });
    it.each(typed.map((row) => [row.name, row] as const))('%s: sizes, sheet and creases', (_name, { shown, set, on, piece: [w, h, , crease] }) => {
        const kept = resolveFlaps(on(shown)), ours = ourPiece(generateFlipTopFixed(on(set)));
        // What the page let stand must stand here too.
        FIELDS.forEach((key) => expect(Math.abs(kept[key] - shown[key]), `${key}: ${kept[key]} for ${shown[key]}`).toBeLessThanOrEqual(0.0101));
        expect(Math.abs(ours.size[0] - w)).toBeLessThanOrEqual(0.02);
        expect(Math.abs(ours.size[1] - h)).toBeLessThanOrEqual(0.02);
        expect(Math.abs(total(ours.crease) - crease), `crease ${total(ours.crease)} for ${crease}`).toBeLessThanOrEqual(0.05);
    });
    it.each(typed.map((row) => [row.name, row] as const))('%s: cut', (_name, { set, on, piece: [, , cut] }) => {
        expect(Math.abs(total(ourPiece(generateFlipTopFixed(on(set))).cut) - cut)).toBeLessThanOrEqual(0.05 + 0.0005 * set.wing);
    });
    const edgeOff = ({ set, on, bleed }: (typeof typed)[number]) => edgeIs(edgeOf(generateFlipTopFixed(on(set)).bleedPath), bleed);
    // This row on 350 g white (100 x 60 x 25, Bleed 2 on the tab) says 5 mm. Read again on a fresh page the same size and stock drew 3 for 2
    // (`bleeds`), as every later reading of white did. The old number is kept as it was read; ours follows the later ones.
    const CONTRADICTS = 68;
    it.each(typed.filter(({ i }) => i !== CONTRADICTS).map((row) => [row.name, row] as const))('%s: print edge', (_name, row) => edgeOff(row));
    it.fails(`${typed[CONTRADICTS].name}: print edge, against the later readings`, () => edgeOff(typed[CONTRADICTS]));

    it.each(sweep.limits.map((r) => [`${r.input.join(' x ')} on ${r.stock}: ${JSON.stringify(r.typed)}`, r] as const))('%s is held to the limit', (_name, { stock, input, typed: sizes, left }) => {
        const kept = resolveFlaps(box(input, { measuredEditorStock: stock, flapSizes: sizes }));
        for (const [key, v] of Object.entries(left)) expect(kept[key as (typeof FIELDS)[number]], key).toBeCloseTo(v as number, 6);
    });
    it.each(sweep.bleeds.map((r) => [`${r.input.join(' x ')} on ${r.stock}`, r.typed, r] as const))('%s: bleed %s', (_name, _typed, r) => {
        edgeIs(edgeOf(generateFlipTopFixed(box(r.input, { measuredEditorStock: r.stock, flapSizes: { bleed: r.typed } })).bleedPath), r.bleed);
    });
    it.each(sweep.gapEnds.map((r) => [`${r.input.join(' x ')} on ${r.stock}, ${JSON.stringify(r.sizes)}`, r] as const))('%s: the back gap ends where the page ends it', (_name, r) => {
        const points = svgPathToPolylines(generateFlipTopFixed(box(r.input, { measuredEditorStock: r.stock, flapSizes: r.sizes })).cutPath, { precise: true }).flatMap(({ pts }) => pts);
        for (const end of [r.right, r.left]) if (end) expect(Math.min(...points.map((p) => Math.hypot(p.x - end[0], p.y - end[1])))).toBeLessThanOrEqual(0.002);
    });
    it.each(sweep.curves.map((r) => [`${r.input.join(' x ')} on ${r.stock}, ${JSON.stringify(r.sizes)}`, r] as const))('%s: every curve of the page round the ears is ours', (_name, r) => {
        const ours = svgPathToPolylines(generateFlipTopFixed(box(r.input, { measuredEditorStock: r.stock, flapSizes: r.sizes })).bleedPath, { precise: true }).flatMap(({ pts }) => pts.map((p, i) => [p, pts[(i + 1) % pts.length]]));
        for (const [ax, ay, cx, cy, bx, by] of r.curves) for (let k = 0; k <= 8; k++) {
            const u = k / 8, at = (a: number, c: number, b: number) => (1 - u) ** 2 * a + 2 * u * (1 - u) * c + u * u * b, p = { x: at(ax, cx, bx), y: at(ay, cy, by) };
            expect(Math.min(...ours.map((line) => offLine(p, line))), `${p.x}, ${p.y}`).toBeLessThanOrEqual(0.01);
        }
    });
});

describe('150440 Info panel', () => {
    // Read on the page, 30 December 2026: [size and board, stock, inside, outside]. C-flute at 200 x 140 x 45 is cut at 3 mm.
    it.each([
        [[333, 101, 41, 1.5], 'corrugated-e', [301, 69, 39], [334, 103.5, 42]],
        [[600, 300, 100, 1.5], 'corrugated-e', [568, 268, 98], [601, 302.5, 101]],
        [[600, 300, 100, 3], 'corrugated-b', [556, 266, 96], [602, 305, 102]],
        [[200, 140, 45, 3], 'corrugated-b', [156, 106, 41], [202, 145, 47]],
        [[200, 140, 45, 4], 'corrugated-c', [155, 105, 40], [203, 146, 48]],
        [[200, 140, 45, 0.5], 'white-350g', [179.4, 119.4, 44.4], [200.4, 140.9, 45.4]],
        [[600, 252, 60, 5], 'corrugated-a', [554, 216, 54], [604, 261, 64]],
    ])('%j on %s: inside %j, outside %j', (input, stock, inner, outer) => {
        const { sizes } = generateFlipTopFixed(box(input, { measuredEditorStock: stock })), list = (s: { length: number; width: number; depth: number }) => [s.length, s.width, s.depth];
        expect([sizes!.inner, sizes!.outer, sizes!.knife].map(list)).toEqual([inner, outer, input.slice(0, 3)]);
    });
});

describe('150440 Info panel after a typed size', () => {
    // Read on E-flute at 333 x 101 x 41, 30 December 2026: only the inside changes.
    it.each([[{ liner: 20 }, [291, 69, 39]], [{ platform: 10 }, [301, 79, 39]]])('%j: inside %j', (flapSizes, inner) => {
        const { sizes } = generateFlipTopFixed(box([333, 101, 41, 1.5], { measuredEditorStock: 'corrugated-e', flapSizes }));
        expect([sizes!.inner, sizes!.outer].map((s) => [s.length, s.width, s.depth])).toEqual([inner, [334, 103.5, 42]]);
    });
});

describe('150440 typed in inches', () => {
    it.each(inches.rows.map((r) => [r.typed.join(' x '), r] as const))('%s in', (_name, { typed: [l, w, h], sheet: [across, down, cut, crease], print, labels, inner, outer }) => {
        const out = generateFlipTopFixed({ ...box([l, w, h, 0.0591], { measuredEditorStock: 'corrugated-e' }), unit: 'in' }), ours = ourPiece(out);
        expect(Math.abs(ours.size[0] - across)).toBeLessThanOrEqual(0.02);
        expect(Math.abs(ours.size[1] - down)).toBeLessThanOrEqual(0.02);
        expect(Math.abs(total(ours.cut) - cut)).toBeLessThanOrEqual(0.1);
        expect(Math.abs(total(ours.crease) - crease)).toBeLessThanOrEqual(0.05);
        edgeIs(edgeOf(out.bleedPath), print);
        const sides = buildOverallDimensionSpecs(out).map((s) => (s.labelMm ?? s.valueMm) / 25.4);
        for (const label of labels) expect(sides.some((v) => Math.abs(v - label) < 0.0002), `${label} in ${sides}`).toBe(true);
        for (const [read, size] of [[inner, out.sizes!.inner], [outer, out.sizes!.outer]] as const) read?.forEach((v, i) => expect(Math.abs([size.length, size.width, size.depth][i] / 25.4 - v)).toBeLessThan(0.0004));
    });
});

describe('150440 line by line', () => {
    it.each(sweep.drawings.map((d) => [`${d.input.join(' x ')} on ${d.stock}`, d] as const))('%s: every cut and crease of the page is ours, and none more', (_name, drawing) => {
        const result = generateFlipTopFixed(box(drawing.input, { measuredEditorStock: drawing.stock }));
        // Fine steps on the page's rounds: with the usual ones a long ear's chords lie 0.024 mm off their own curve.
        const lines = (d: string) => svgPathToPolylines(d, { precise: true, arcSegments: 720 }).flatMap(({ pts, closed }) => pts.slice(closed ? 0 : 1).map((p, i) => (closed ? [p, pts[(i + 1) % pts.length]] : [pts[i], p])));
        const theirs = lines(drawing.cut), ours = lines(result.cutPath);
        for (const [from, to] of [[theirs, ours], [ours, theirs]]) for (const [a, b] of from) for (const p of [a, b]) {
            expect(Math.min(...to.map((line) => offLine(p, line))), `cut at ${p.x}, ${p.y}`).toBeLessThanOrEqual(0.02);
        }
        const name = ([a, b]: Pt[]) => [`${a.x.toFixed(2)},${a.y.toFixed(2)}`, `${b.x.toFixed(2)},${b.y.toFixed(2)}`].sort().join(' ');
        const crease = drawing.crease.split(' ').map((s) => s.split(',').map(Number)).map(([x1, y1, x2, y2]) => name([{ x: x1, y: y1 }, { x: x2, y: y2 }]));
        expect(result.creasePaths.flatMap(lines).map(name).sort()).toEqual(crease.sort());
    });
});

describe('150440 folded', () => {
    const SIZES = [[333, 101, 41, 1.5], [333, 200, 83, 1.5], [100, 120, 25, 0.5], [600, 300, 100, 4], [500, 42, 125, 0.5], [2000, 1000, 500, 1.5]];
    it.each(SIZES)('%s x %s x %s in %s mm board: closes round its liner', (...input) => {
        const [L, , H, t] = input, result = generateFlipTopFixed(box(input)), tree = buildFoldTree(result.panels);
        const face = (id: string) => result.panels.find((p) => p.id === id)!.polygon;
        for (let i = 0; i <= 60; i++) {
            const matrices = panelMatrices(tree, i / 60);
            // The two edges of the liner stay on its rest while they come down.
            for (const side of ['left', 'right']) for (const k of [1, 2]) {
                const rest = face(`rest-${side}`), shared = face(`drop-${side}-${k}`).filter((p) => rest.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-6));
                expect(shared).toHaveLength(2);
                for (const p of shared) expect(toWorld(p).applyMatrix4(matrices.get(`drop-${side}-${k}`)!).distanceTo(toWorld(p).applyMatrix4(matrices.get(`rest-${side}`)!)), `at ${i / 60}`).toBeLessThan(0.01 * H);
            }
        }
        const shut = panelMatrices(tree, 1), at = (id: string, p: Pt): Vector3 => toWorld(p).applyMatrix4(shut.get(id)!);
        const end = (id: string) => face(id).map((p) => at(id, p)), base = face('base').map((p) => at('base', p));
        const middle = base.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(base.length);
        // The two rests meet over the middle of the base, a board above it.
        for (const side of ['left', 'right']) {
            const along = end(`rest-${side}`).map((p) => Math.abs(p.x - middle.x));
            expect(Math.min(...along)).toBeLessThan(0.05 + t);
            expect(Math.max(...along)).toBeLessThan(L / 2);
        }
    });
    it('goes in the order of the page: side walls and liners, front and back wall, lid, front flap', () => {
        const S = FLIP_TOP_FIXED_STEPS;
        expect(Math.max(S.sides[1], S.left[1], S.right[1], S.flaps[1])).toBeLessThanOrEqual(S.walls[0]);
        expect(S.walls[1]).toBeLessThanOrEqual(S.lid[0]);
        expect(S.ears[1]).toBeLessThan(S.lid[1]);
        expect(S.lid[0]).toBeLessThan(S.tuck[0]);
    });
    // As on Pacdora's page: the liner is down before the front and back wall rise, so their corner flaps pass through its shelf (and, on thick
    // board, its front flap) just inside the side wall. Nothing else crosses, and nothing once the walls stand.
    const PASSING = /^back-flap-(left|right) shelf-\1$|^front-flap-(left|right) shelf-\2$|^front-flap-(left|right) liner-flap-\3-2$/;
    const crossings = (input: number[]) => foldClashes(generateFlipTopFixed(box(input)).panels, 0.01).map((c) => ({ ...c, pair: [c.a, c.b].sort().join(' ') }));
    it.each(SIZES.filter(([, , , t]) => t < 2))('%s x %s x %s in %s mm board: only the corner flaps pass the shelf, while the walls rise', (...input) => {
        const S = FLIP_TOP_FIXED_STEPS, found = crossings(input);
        expect([...new Set(found.map((c) => c.pair))].filter((pair) => !PASSING.test(pair))).toEqual([]);
        expect(found.filter((c) => c.progress <= S.walls[0] || c.progress > S.walls[1] + 0.005)).toEqual([]);
    }, 60_000);
    it('4 mm board: besides those only an ear with the shelf, no deeper than the board', () => {
        const others = crossings([600, 300, 100, 4]).filter((c) => !PASSING.test(c.pair));
        expect(others.filter((c) => !/^ear-(left|right) shelf-\1$/.test(c.pair) || c.depth > 4.01)).toEqual([]);
    }, 60_000);
    it.each([[333, 101, 41, 1.5, 0.5], [333, 101, 41, 1, 0.25], [600, 300, 100, 4, 1.5]])('%s x %s x %s in %s mm board: shut, an ear stands %s mm above the shelf it lies under, as its creases put it', (L, W, H, t, over) => {
        // The shelf hangs `end` under the lid, the ear only R1: Pacdora's own lines, and less than the board is thick.
        const { rules, board } = flipTopFixed150440Details(box([L, W, H, t]));
        expect(board.end - rules.earFoot).toBeCloseTo(over, 6);
        expect(over).toBeLessThan(t);
    });
});
