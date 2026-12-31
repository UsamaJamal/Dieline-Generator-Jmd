import { expect, it } from 'vitest';
import read from '@/fixtures/dielines/easy-lock-top-tuck-end-ampoule-box-10201801-limits.json';
import sweep from '@/fixtures/dielines/sweeps/easy-lock-top-tuck-end-ampoule-box-10201801.json';
import { arrowsInMode, pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, Design, FlapKey, Pt } from '@/types/design';
import { MATERIAL_COLORS } from '@/lib/three/materials';
import { catalogueCaliper } from './catalogueMeasurements';
import { flapFields, resolveFlaps } from './flaps';
import { formDimensionMax, shownDimensionMin, validateParams } from './index';
import { boardTopAsShown, shownSize, typeSize, type SizeMode } from './sizeMode';
import { generateAmpouleLockTop } from './styles/ampoule-lock-top';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 10201801: the least and the most of its Details numbers on other boards, typed in our editor in the page's order. Every expected number was read on the page. */
type Size = 'length' | 'width' | 'depth';
/** `dims`: the sides the page prints after a size edit; the browser reads its cut there up to 0.05 mm short on lines of 4 to 12 m (the fixture's note), and ampouleLockTop10201801.test.ts allows 0.15. */
type Step = { type?: [FlapKey, number]; size?: [Size, number]; stock?: [string, number]; shown?: Record<string, number[]>; sheet?: number[]; cut?: number; crease?: number; edge?: number; bleed?: number; cutWithin?: number; tip?: number; line?: string; dims?: number[]; after?: string };
type Walk = { name: string; stock: [string, number]; size: number[]; steps: Step[] };
const prints = read.prints as unknown as Record<string, FlapKey[]>;
const runs = (d: string) => svgPathToPolylines(d, { precise: true, arcSegments: 128 }).map(({ pts, closed }) => (closed ? [...pts, pts[0]] : pts));
const long = (d: string) => runs(d).reduce((sum, pts) => pts.reduce((run, q, i) => (i ? run + Math.hypot(q.x - pts[i - 1].x, q.y - pts[i - 1].y) : run), sum), 0);
/** How far a point lies from the nearest of some lines. */
const awayFrom = (p: Pt, lines: Pt[][]) => Math.min(...lines.flatMap((run) => run.slice(1).map((b, i) => {
    const a = run[i], [dx, dy] = [b.x - a.x, b.y - a.y], u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
})));
/** The browser measures a round as cubic curves (see ampouleLockTop10201801Details.test.ts). */
const browserAdds = (p: BoxParams) => {
    const f = resolveFlaps(p), inner = f.lockCount, corners = 2 * f.tuckRadius + (inner ? 4 : 6) * f.sideTabRadius + 4 * inner * f.tongueRadius + 2 * f.tongueRadius * (inner ? 1 : 0);
    return 1.4e-4 * (Math.PI / 2) * (corners + 7 * f.baseRadius + 4 * f.slitRadius + 2 * f.dustRadius * ((90 - f.dustAngle) / 90) ** 7);
};
const { getState } = useEditorStore, now = () => (getState().design.source as { params: BoxParams }).params;
const params = () => ({ ...now(), measuredEditorStock: getState().design.material }) as BoxParams;
const pick = ([stock, thickness]: [string, number]) => getState().setMaterial(stock as Design['material'], thickness);
const size = (key: Size, value: number) => {
    const stock = getState().design.material;
    getState().updateParams(typeSize(now(), key, Math.min(formDimensionMax(now(), key) ?? Infinity, Math.max(value, shownDimensionMin(now(), key, stock))), stock));
};

it.each((read.walks as unknown as Walk[]).map((walk) => [`${walk.name}: ${walk.size.join(' x ')} on ${walk.stock.join(' ')} mm`, walk] as const))('10201801 Details limits, %s', (_name, walk) => {
    getState().loadDesign({ ...getState().design, material: 'white-350g', source: { kind: 'parametric', params: { ...sweep.base, unit: 'mm', length: 50, width: 50, depth: 70, thickness: 0.5, flapSizes: undefined, measuredEditorStock: undefined } } } as unknown as Design);
    (['length', 'width', 'depth'] as const).forEach((key, i) => size(key, walk.size[i]));
    pick(walk.stock);
    const wrong: string[] = [];
    walk.steps.forEach((step, n) => {
        if (step.type) getState().setFlapSize(...step.type);
        if (step.size) size(...step.size);
        if (step.stock) pick(step.stock);
        if (!step.sheet) return;
        const p = params(), fields = flapFields(p), ours = generateAmpouleLockTop(p), at = `${n} ${JSON.stringify(step.type ?? step.size ?? step.stock)}`;
        for (const [group, numbers] of Object.entries(step.shown ?? {})) {
            // Where there is an extra lock the page prints its inner corner [MR1] last.
            const keys = group === 'snapLock' && numbers.length > prints[group].length ? [...prints[group], 'tongueRadius' as FlapKey] : prints[group];
            const own = keys.map((key) => fields[key].value);
            if (own.length !== numbers.length || own.some((v, i) => Math.abs(v - numbers[i]) > 0.0001)) wrong.push(`${at}: ${group} ${own.join(' ')} for ${numbers.join(' ')}`);
        }
        if (step.dims && [p.length, p.width, p.depth].some((v, i) => Math.abs(v - step.dims![i]) > 0.001)) wrong.push(`${at}: ${p.length} x ${p.width} x ${p.depth} for ${step.dims.join(' x ')}`);
        if (step.after && p.measuredEditorStock !== step.after) wrong.push(`${at}: ${p.measuredEditorStock} for ${step.after}`);
        const off = {
            width: ours.overallSize.width - step.sheet[0], height: ours.overallSize.height - step.sheet[1], bleed: fields.bleed.value - step.bleed!,
            cut: long(ours.cutPath) + browserAdds(p) - step.cut!, crease: long(ours.creasePaths.join(' ')) - step.crease!, edge: long(ours.bleedPath!) + 2 * (step.tip ?? 0) - step.edge!,
        };
        for (const [what, by] of Object.entries(off)) if (Math.abs(by) > (what === 'width' || what === 'height' ? 0.02 : what === 'cut' ? step.cutWithin ?? (step.dims ? 0.06 : 0.03) : 0.03)) wrong.push(`${at}: ${what} ${by.toFixed(3)} off`);
        if (step.line) {
            const [theirs, own] = [runs(step.line), runs(ours.cutPath)];
            const apart = (from: Pt[][], to: Pt[][]) => Math.max(...from.flat().map((q) => awayFrom(q, to)));
            for (const [what, by] of Object.entries({ theirs: apart(theirs, own), ours: apart(own, theirs) })) if (by > 0.01) wrong.push(`${at}: ${what} ${by.toFixed(3)} from the other line`);
        }
    });
    expect(wrong).toEqual([]);
}, 60_000);

it('10201801 has the page\'s print lines where they meet at a hair\'s angle', () => {
    const { input: [length, width, depth, thickness], stock, flapSizes, tip, foot, ...page } = read.hairTip;
    const ours = generateAmpouleLockTop({ ...sweep.base, unit: 'mm', length, width, depth, thickness, measuredEditorStock: stock, flapSizes } as unknown as BoxParams), line = runs(ours.bleedPath!).flat();
    const near = ([x, y]: number[]) => line.reduce((a, b) => (Math.hypot(a.x - x, a.y - y) <= Math.hypot(b.x - x, b.y - y) ? a : b));
    const [top, low] = [near(tip), near(foot)];
    expect(Math.abs(long(ours.cutPath) - page.cut), 'cut').toBeLessThanOrEqual(0.05);
    expect(Math.abs(long(ours.creasePaths.join(' ')) - page.crease), 'crease').toBeLessThanOrEqual(0.03);
    expect(Math.hypot(low.x - foot[0], low.y - foot[1]), 'foot').toBeLessThanOrEqual(0.0006);
    expect(Math.abs(top.x - tip[0]), 'upright line').toBeLessThanOrEqual(0.0006);
    // Our leaning line, drawn on to the height of the page's crossing, is within a thousandth of a millimetre of it (our path is written in thousandths).
    expect(Math.abs(low.x + ((top.x - low.x) * (tip[1] - low.y)) / (top.y - low.y) - tip[0]), 'leaning line').toBeLessThanOrEqual(0.001);
    expect(Math.abs(long(ours.bleedPath!) + 2 * (tip[1] - top.y) - page.edge), 'print edge').toBeLessThanOrEqual(0.005);
});

const several = (stock: string, thickness: number, bleed: number) => generateAmpouleLockTop({ ...sweep.base, unit: 'mm', length: 300, width: 60, depth: 100, thickness, typedThickness: stock === 'corrugated-custom', measuredEditorStock: stock, flapSizes: { bleed } } as unknown as BoxParams);

it.each(read.bottoms.map((row) => [`${row.stock} ${row.t} mm`, row] as const))('10201801 has the page\'s bottom tongues at 300 x 60 x 100 on %s', (_name, row) => {
    const ours = several(row.stock, row.t, 5), floor = ours.overallSize.height * 0.6, found = new Set<number>();
    for (const run of runs(ours.cutPath)) run.slice(1).forEach((b, i) => { const a = run[i]; if (Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) > 3 && Math.min(a.y, b.y) > floor) found.add(b.x); });
    expect([...found]).toHaveLength(row.edges.length);
    expect([...found].sort((a, b) => b - a).map((x, i) => Math.abs(x - row.edges[i])).filter((by) => by > 0.0011)).toEqual([]);
    expect(Math.abs(ours.overallSize.width - row.sheet[0]) + Math.abs(ours.overallSize.height - row.sheet[1])).toBeLessThanOrEqual(0.02);
    expect(Math.abs(long(ours.cutPath) - row.cut), 'cut').toBeLessThanOrEqual(0.05);
    expect(Math.abs(long(ours.creasePaths.join(' ')) - row.crease), 'crease').toBeLessThanOrEqual(0.03);
    expect(Math.abs(long(ours.bleedPath!) - row.edge), 'print edge').toBeLessThanOrEqual(0.03);
});

it('10201801 has the page\'s whole print line at 300 x 60 x 100 on 0.55 mm', () => {
    const { stock, t, bleed, path } = read.printLine, start = (lines: Pt[][]) => { const all = lines.flat(), x = Math.min(...all.map((q) => q.x)), y = Math.min(...all.map((q) => q.y)); return lines.map((run) => run.map((q) => ({ x: q.x - x, y: q.y - y }))); };
    const theirs = start(runs(path)), ours = start(runs(several(stock, t, bleed).bleedPath!));
    expect(Math.max(...theirs.flat().map((q) => awayFrom(q, ours)), ...ours.flat().map((q) => awayFrom(q, theirs)))).toBeLessThanOrEqual(0.005);
});

const open = (length: number, width: number, depth: number) => getState().loadDesign({ ...getState().design, material: 'white-350g', source: { kind: 'parametric', params: { ...sweep.base, unit: 'mm', length, width, depth, thickness: 0.5, flapSizes: undefined, measuredEditorStock: undefined } } } as unknown as Design);
const list = (v: { length: number; width: number; depth: number }) => [v.length, v.width, v.depth].map((n) => Number(n.toFixed(2)));

it.each(read.modes.info.map((row) => [`${row[0]} at ${(row[2] as number[]).join(' x ')}`, row] as const))('10201801 Info sizes where the box is a step behind its board: %s', (_name, [stock, t, typed, inner, outer]) => {
    const box = { ...sweep.base, unit: 'mm', thickness: t, measuredEditorStock: stock, flapSizes: undefined } as unknown as BoxParams, [length, width, depth] = typed as number[];
    const sizes = generateAmpouleLockTop({ ...box, length, width, depth }).sizes!;
    expect([list(sizes.inner!), list(sizes.outer!)]).toEqual([inner, outer]);
});

type ModeStep = { mode?: SizeMode; pick?: [string, number]; type?: [Size, number][]; shows: number[]; manufacture?: number[]; inner?: number[]; outer?: number[]; stock: string; sheet: number[]; cut: number; crease: number; edge: number };
it('10201801 typed as Outer and Inner on and beside those sizes, one walk', () => {
    open(170, 100, 100);
    pick(['corrugated-c', 4]);
    const wrong = (read.modes.steps as unknown as ModeStep[]).flatMap((step, n) => {
        if (step.mode) getState().updateParams({ sizeMode: step.mode });
        if (step.pick) pick(step.pick);
        step.type?.forEach(([key, value]) => size(key, value));
        const p = params(), ours = generateAmpouleLockTop(p), sizes = ours.sizes!;
        const same = (name: string, got: unknown, want: unknown) => (want === undefined || JSON.stringify(got) === JSON.stringify(want) ? [] : [`${n} ${name}: ${JSON.stringify(got)} for ${JSON.stringify(want)}`]);
        const close = (name: string, got: number, want: number) => (Math.abs(got - want) < 0.03 ? [] : [`${n} ${name}: ${got.toFixed(3)} for ${want}`]);
        return [
            ...same('stock', p.measuredEditorStock, step.stock), ...same('shows', list(shownSize(p, p.measuredEditorStock)), step.shows),
            ...same('manufacture', list(sizes.knife), step.manufacture), ...same('inner', list(sizes.inner!), step.inner), ...same('outer', list(sizes.outer!), step.outer),
            ...close('width', ours.overallSize.width, step.sheet[0]), ...close('height', ours.overallSize.height, step.sheet[1]),
            ...close('cut', long(ours.cutPath) + browserAdds(p), step.cut), ...close('crease', long(ours.creasePaths.join(' ')), step.crease), ...close('edge', long(ours.bleedPath!), step.edge),
        ];
    });
    expect(wrong).toEqual([]);
});

type Read = { cutWithin?: number; shows?: number[]; menu?: 'none' | 'F' | 'E' | 'B' | 'BE' | 'A'; line?: string };
type WalkStep = [edit: string, stock?: string, width?: number, height?: number, cut?: number, crease?: number, edge?: number, read?: Read];
const BOARDS: Record<string, number> = { 'white-400g': 0.55, 'corrugated-e': 1.5, 'corrugated-b': 3, 'corrugated-c': 4, 'corrugated-a': 5 };
const MENU = { none: 0.5, F: 1, E: 2, B: 3, BE: 4, A: 5 };
it.each([['through its modes, stocks and sizes at the steps, with the menu, S1 and MR1', read.walkThrough], ['with 250g paper and the least sizes as Inner and Outer', read.leastWalk]] as const)('10201801 in the page\'s own order %s', (_name, walk) => {
    open(50, 50, 70);
    const wrong = (walk.steps as unknown as WalkStep[]).flatMap(([edit, stock, width, height, cut, crease, edge, more], n) => {
        const [what, value] = edit.split(' ');
        if (what === 'mode') getState().updateParams({ sizeMode: value as SizeMode });
        else if (what === 'pick') pick([value, BOARDS[value] ?? catalogueCaliper(now(), value, MATERIAL_COLORS[value].thicknessMm)!]);
        else if (what === 'length' || what === 'width' || what === 'depth') size(what, Number(value));
        else getState().setFlapSize(what as FlapKey, Number(value));
        if (!stock) return [];
        const p = params(), ours = generateAmpouleLockTop(p), at = `${n} ${edit}`;
        const same = (name: string, got: unknown, want: unknown) => (want === undefined || JSON.stringify(got) === JSON.stringify(want) ? [] : [`${at}, ${name}: ${JSON.stringify(got)} for ${JSON.stringify(want)}`]);
        const close = (name: string, got: number, want: number, within = 0.03) => (Math.abs(got - want) < within ? [] : [`${at}, ${name}: ${got.toFixed(3)} for ${want}`]);
        const [theirs, own] = more?.line ? [runs(more.line), runs(ours.cutPath)] : [[], []];
        const apart = (from: Pt[][], to: Pt[][]) => Math.max(0, ...from.flat().map((q) => awayFrom(q, to)));
        return [
            ...same('errors', validateParams(p, getState().design.material), []),
            ...same('stock', p.measuredEditorStock, stock), ...same('shows', list(shownSize(p, p.measuredEditorStock)), more?.shows), ...same('menu', boardTopAsShown(p), more?.menu && MENU[more.menu]),
            ...close('width', ours.overallSize.width, width!), ...close('height', ours.overallSize.height, height!),
            ...close('cut', long(ours.cutPath) + browserAdds(p), cut!, more?.cutWithin), ...close('crease', long(ours.creasePaths.join(' ')), crease!), ...close('edge', long(ours.bleedPath!), edge!),
            ...close('their cut path', apart(theirs, own), 0, 0.01), ...close('our cut path', apart(own, theirs), 0, 0.01),
        ];
    });
    expect(wrong).toEqual([]);
}, 60_000);

it.each(read.arrows.rows.map((row) => [`${row[0]} ${(row[1] as number[]).join(' x ')}`, row] as const))('10201801 has the page\'s arrows of L, W and H: %s', (_name, [mode, typed, stock, , ends]) => {
    open(50, 50, 70);
    pick([stock as string, stock === 'art-200g' ? 0.2 : 0.5]);
    getState().updateParams({ sizeMode: mode as SizeMode });
    (['length', 'width', 'depth'] as const).forEach((key, i) => size(key, (typed as number[])[i]));
    const p = params(), specs = pickBasicDimensions(generateAmpouleLockTop(p), 'outside', p), span = (s: (typeof specs)[number]) => (s.orientation === 'horizontal' ? Math.abs(s.x2 - s.x1) : Math.abs(s.y2 - s.y1));
    expect(list(shownSize(p, p.measuredEditorStock))).toEqual(typed);
    expect(arrowsInMode(specs, p).map((s) => s.endsOutPx ?? 0)).toEqual(ends);
    if (mode !== 'manufacture') return;
    // At 3.8206 pixels a millimetre; the height's arrow starts at the dust flaps' crease, half a millimetre under the lid's.
    const own = specs.map((s) => span(s) * (read.arrows.spans[0] / 50));
    expect(own.map((v, i) => Math.abs(v - read.arrows.spans[i])).filter((by) => by > 0.05)).toEqual([]);
});
