import { describe, expect, it } from 'vitest';
import edges from '@/fixtures/dielines/print-edges/easy-lock-top-tuck-end-ampoule-box-10201801.json';
import sweep from '@/fixtures/dielines/sweeps/easy-lock-top-tuck-end-ampoule-box-10201801.json';
import { foldClashes, summariseClashes } from '@/lib/three/foldCollisions';
import type { BoxParams, Pt } from '@/types/design';
import { fitStockToSize, withMaterialBoard } from '@/lib/three/materials';
import { formDimensionMin } from './index';
import { ourPiece } from './pacdoraReading';
import { generateAmpouleLockTop } from './styles/ampoule-lock-top';
import { ampouleLockTop10201801Details } from './styles/ampouleLockTop10201801Profile';
import { svgPathToPolylines } from './svgPath';

/**
 * Pacdora 10201801, easy lock-top tuck end ampoule box: every reading of the page's drawing, its Details and Info panels and
 * its print edge (fixtures/dielines/sweeps and print-edges) against our generator. All expected numbers are Pacdora's.
 */
const box = (input: number[], stock?: string, base?: object) => ({
    ...sweep.base, ...base, unit: 'mm', length: input[0], width: input[1], depth: input[2], thickness: input[3], measuredEditorStock: stock,
}) as unknown as BoxParams;
const loops = (d: string) => svgPathToPolylines(d, { precise: true, arcSegments: 128 }).map(({ pts }) => pts);
const length = (lines: Pt[][]) => lines.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
const flat = <T extends { input: number[] }>(sets: { stock: string; base?: object; rows: T[] }[]) => sets.flatMap(({ stock, base, rows }) => rows.map((row) => [`${row.input.join(' x ')} on ${stock}${base ? ', typed' : ''}`, stock, row, base] as const));
/** Distance from a point to the nearest piece of a set of lines. */
const off = (p: Pt, lines: Pt[][]) => Math.min(...lines.map(([a, b]) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y], u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
}));
const pieces = (path: string) => loops(path).flatMap((pts) => pts.slice(1).map((p, i) => [pts[i], p]));

/** The Details panel from top to bottom, in our names. S1 is followed by a second corner radius where it is not 0. */
const NAMES = ['glue', 'glueAngle', 'tuck', 'lock', 'tuckRadius', 'tuckAngle', 'tuckGap', 'lockOffset', 'lockNotch', 'lockRadius',
    'dust', 'dustRadius', 'dustAngle', 'dustGap', 'dustFoot', 'dustShoulderWidth', 'dustShoulderHeight', 'dustLidGap', 'dustLidTop', 'dustLidFoot', 'dustRelief', 'dustOffset',
    'notchDepth', 'lockCount', 'sideTab', 'autoAngle', 'sideTabRadius', 'tongueRadius', 'baseRadius', 'baseRaise',
    'slotDepth', 'slitRadius', 'slotWidth', 'slotRadius', 'tabTopRadius', 'bleed'] as const;

describe('Pacdora 10201801, easy lock-top tuck end ampoule box', () => {
    it.each(flat(sweep.sets as { stock: string; base?: object; rows: { input: number[]; pieces: number[][]; cutWithin?: number }[] }[]))('draws %s: sheet, cut and crease', (_name, stock, row, base) => {
        const ours = ourPiece(generateAmpouleLockTop(box(row.input, stock, base)), null), [w, h, cut, crease] = row.pieces[0];
        expect(Math.abs(ours.size[0] - w), `width ${ours.size[0]} for ${w}`).toBeLessThanOrEqual(0.02);
        expect(Math.abs(ours.size[1] - h), `height ${ours.size[1]} for ${h}`).toBeLessThanOrEqual(0.02);
        expect(Math.abs(length(ours.crease) - crease), `creases ${length(ours.crease).toFixed(2)} for ${crease}`).toBeLessThanOrEqual(0.06);
        expect(Math.abs(length(ours.cut) - cut), `cut ${length(ours.cut).toFixed(2)} for ${cut}`).toBeLessThanOrEqual(row.cutWithin ?? 0.15);
    });

    it.each(flat(sweep.sets as { stock: string; base?: object; rows: { input: number[]; edge?: number; edgeWithin?: number }[] }[]).filter(([, , row]) => row.edge))('has the bleed line\'s length of %s', (_name, stock, row, base) => {
        const own = length(loops(generateAmpouleLockTop(box(row.input, stock, base)).bleedPath!).flatMap((ring) => ring.map((p, i) => [p, ring[(i + 1) % ring.length]])));
        expect(Math.abs(own - row.edge!), `${own.toFixed(3)} for ${row.edge}`).toBeLessThanOrEqual(row.edgeWithin ?? 0.02);
    });

    it.each(flat(sweep.details as { stock: string; base?: object; rows: { input: number[]; values: number[]; inner: number[]; outer: number[] }[] }[]))('has the Details and Info values of %s', (_name, stock, row, base) => {
        const { values } = ampouleLockTop10201801Details(box(row.input, stock, base));
        // A bleed the page kept from the stock before is an input of the row, not the stock's own.
        const kept = (base as { flapSizes?: Partial<Record<(typeof NAMES)[number], number>> } | undefined)?.flapSizes ?? {};
        const names = NAMES.filter((name) => name !== 'tongueRadius' || values.lockCount > 0);
        expect(Object.fromEntries(names.map((name) => [name, kept[name] ?? values[name]]))).toEqual(Object.fromEntries(names.map((name, i) => [name, row.values[i]])));
        expect(row.values).toHaveLength(names.length);
        const { inner, outer } = generateAmpouleLockTop(box(row.input, stock, base)).sizes!;
        expect([inner, outer].map((s) => [s.length, s.width, s.depth])).toEqual([row.inner, row.outer]);
    });

    it.each((sweep.drawings as { stock: string; base?: object; input: number[]; cut: string; crease: string }[]).map((d) => [`${d.input.join(' x ')} on ${d.stock}${d.base ? ', typed' : ''}`, d] as const))('lies on Pacdora\'s own lines at %s', (_name, d) => {
        const result = generateAmpouleLockTop(box(d.input, d.stock, d.base));
        const theirs = pieces(d.cut), ours = pieces(result.cutPath);
        for (const [a, b] of theirs) for (const p of [a, b]) expect(off(p, ours), `their cut at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`).toBeLessThanOrEqual(0.01);
        for (const [a, b] of ours) for (const p of [a, b]) expect(off(p, theirs), `our cut at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`).toBeLessThanOrEqual(0.01);
        const creases = result.creasePaths.flatMap(pieces), read = d.crease.split(' ').map((line) => line.split(',').map(Number)).map(([x, y, u, v]) => [{ x, y }, { x: u, y: v }]);
        expect(creases).toHaveLength(read.length);
        for (const line of read) for (const p of line) expect(Math.min(...creases.flat().map((q) => Math.hypot(p.x - q.x, p.y - q.y))), `their crease's end at ${p.x}, ${p.y}`).toBeLessThanOrEqual(0.02);
    });

    it.each(flat([...edges.sets, ...sweep.typedEdges] as { stock: string; base?: object; rows: { input: number[]; bleed: number[][] }[] }[]))('has the print edge of %s', (_name, stock, row, base) => {
        const points = loops(generateAmpouleLockTop(box(row.input, stock, base)).bleedPath!), [left, top, right, bottom, long, area] = row.bleed[0];
        const all = points.flat(), xs = all.map((p) => p.x), ys = all.map((p) => p.y);
        [[Math.min(...xs), left], [Math.min(...ys), top], [Math.max(...xs), right], [Math.max(...ys), bottom]].forEach(([ours, theirs]) => expect(Math.abs(ours - theirs), `${ours} for ${theirs}`).toBeLessThanOrEqual(0.03));
        let run = 0, inside = 0;
        for (const ring of points) ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; run += Math.hypot(q.x - p.x, q.y - p.y); inside += (p.x * q.y - p.y * q.x) / 2; });
        expect(Math.abs(run - long), `length ${run.toFixed(2)} for ${long}`).toBeLessThanOrEqual(0.15);
        expect(Math.abs(Math.abs(inside) - area), `area ${Math.abs(inside).toFixed(2)} for ${area}`).toBeLessThanOrEqual(1 + 0.0005 * long);
    });

    // Lid and dust flap two bleeds apart: the row that needs the print edge worked out finer than our polygons' thousandth of a millimetre.
    it.each(flat(sweep.hairEdges as { stock: string; rows: { input: number[]; bleed: number[][] }[] }[]))('has the print edge of %s, where two of its lines meet at a hair\'s angle', (_name, stock, row) => {
        const own = length(loops(generateAmpouleLockTop(box(row.input, stock)).bleedPath!).flatMap((ring) => ring.map((p, i) => [p, ring[(i + 1) % ring.length]])));
        expect(Math.abs(own - row.bleed[0][4]), `${own.toFixed(3)} for ${row.bleed[0][4]}`).toBeLessThanOrEqual(0.03);
    });

    // The two leaning ends of a wide glue flap must not cross on a low box; how far they lean is read (rows with `edge`), these six boards at their lowest are not all.
    it.each([['corrugated-n', 1, 21], ['corrugated-e', 1.5, 22], ['corrugated-b', 3, 24], ['corrugated-c', 4, 25], ['corrugated-a', 5, 26], ['white-350g', 0.5, 20.6]])('keeps an edge on the glue flap of a low box on %s', (stock, t, H) => {
        const glue = generateAmpouleLockTop(box([300, 300, H as number, t as number], stock as string)).panels.find(({ id }) => id === 'glue')!.polygon;
        const edge = glue.filter((p) => Math.abs(p.x - Math.min(...glue.map((q) => q.x))) < 1e-6).map((p) => p.y);
        expect(Math.max(...edge) - Math.min(...edge)).toBeGreaterThan(0.19);
    });

    // Our own fold, not a reading. On paper a long tongue presses the dust flaps of a narrow box down on its way in.
    it.each([[50, 50, 70, 0.5], [50, 50, 70, 1], [40.6, 20.6, 20.6, 0.5], [300, 200, 250, 0.5], [300, 200, 250, 5], [300, 60, 100, 3], [350, 60, 100, 3], [1000, 31, 300, 3], [1000, 600, 500, 5],
        [300, 60, 100, 0.5], [300, 31, 100, 0.5], [300, 31, 100, 1], [1000, 31, 300, 0.5], [120, 21.1, 40, 0.5], [220, 20.6, 100, 0.2], [220, 90, 100, 0.2]])(
        'folds %d x %d x %d x %d with no part passing through another', (...input) => {
            // A tongue longer than the box is wide passes the back wall's top edge so closely that wider steps jump it.
            expect(summariseClashes(foldClashes(generateAmpouleLockTop(box(input)).panels, input[0] === 220 && input[1] < 25 ? 0.0005 : 0.005))).toEqual([]);
        });

    it.each([[[50, 50, 70, 0.5], { tuck: 35 }], [[50, 50, 70, 0.5], { dust: 49, sideTab: 0 }], [[300, 200, 250, 0.5], { tuck: 125 }], [[300, 200, 250, 0.5], { dust: 299 }], [[300, 100, 150, 0.5], { tuck: 75, lockCount: 3 }],
        [[300, 200, 250, 3], { tuck: 125 }], [[300, 200, 250, 3], { notchDepth: 99, sideTab: 40, autoAngle: 20 }]] as [number[], object][])('folds %j with %j typed and no part passing through another', (input, flapSizes) => {
        expect(summariseClashes(foldClashes(generateAmpouleLockTop(box(input, undefined, { flapSizes })).panels, 0.01))).toEqual([]);
    });

    // The height the page put back after 1 mm was typed, at 200 x 100 and 300 x 200.
    it.each([['white-210g', 0.27, 20.3], ['white-350g', 0.5, 20.6], ['white-400g', 0.55, 20.7], ['kraft-190g', 0.26, 20.3], ['art-200g', 0.2, 20.2], ['art-350g', 0.32, 20.4],
        ['corrugated-n', 1, 21], ['corrugated-e', 1.5, 22], ['corrugated-b', 3, 24], ['corrugated-c', 4, 25], ['corrugated-be', 4, 25], ['corrugated-a', 5, 26]])('is no lower on %s than on the page', (stock, t, H) => {
        expect(formDimensionMin(box([200, 100, 50, t], stock), 'depth')).toBeCloseTo(H, 6);
    });

    // The thickness was not read: it is the one our drawing equals the page's at, just after the pick.
    it.each([[[50, 50, 70, 0.8], 'kraft-custom', 0.5], [[50, 50, 70, 0.8], 'art-custom', 0.2], [[300, 200, 250, 0.2], 'white-custom', 0.5], [[300, 200, 250, 0.25], 'kraft-custom', 0.5], [[300, 200, 250, 0.8], 'art-custom', 0.2],
        [[300, 200, 250, 0.5], 'corrugated-custom', 1.5], [[150, 150, 150, 0.32], 'corrugated-custom', 1.5], [[150, 150, 150, 1.2], 'white-custom', 0.5], [[50, 50, 70, 0.5], 'corrugated-custom', 1]] as const)('at %j, %s comes in %d mm', (input, stock, t) => {
        expect(withMaterialBoard(box([...input]), stock).thickness).toBe(t);
    });

    it('goes to 200 g art after a second size edit without 400 g white', () => {
        const first = fitStockToSize(box([300, 25, 100, 0.55]), 'white-400g');
        expect(fitStockToSize({ ...first.params, depth: 90 }, first.material).material).toBe('art-200g');
    });

    it('draws a width above the length as the length', () => {
        expect(generateAmpouleLockTop(box([50, 100, 70, 0.5], 'white-350g')).cutPath).toBe(generateAmpouleLockTop(box([50, 50, 70, 0.5], 'white-350g')).cutPath);
    });
});
