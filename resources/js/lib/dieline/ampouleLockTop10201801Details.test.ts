import { beforeEach, describe, expect, it } from 'vitest';
import read from '@/fixtures/dielines/easy-lock-top-tuck-end-ampoule-box-10201801-details.json';
import { inOtherUnit } from '@/components/editor/UnitSwitch';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import inches from '@/fixtures/dielines/easy-lock-top-tuck-end-ampoule-box-10201801-inches.json';
import sweep from '@/fixtures/dielines/sweeps/easy-lock-top-tuck-end-ampoule-box-10201801.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, Design, FlapKey, Pt } from '@/types/design';
import { flapFields, flapGroups, resolveFlaps } from './flaps';
import { formatMeasuredDimension, shownDimensionMin } from './index';
import { pacdoraFormSize } from './size';
import { typeSize, type SizeMode } from './sizeMode';
import { generateAmpouleLockTop } from './styles/ampoule-lock-top';
import { ampouleLockTop10201801Details } from './styles/ampouleLockTop10201801Profile';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 10201801 with numbers typed in its Details panel: ours against the page's. Every expected number was read on the page. */
type Row = { typed: Record<string, number>; shown?: Record<string, number>; sheet: number[]; cut: number; crease: number; edge: number };
const box = ([length, width, depth, thickness]: number[], stock: string, flapSizes: object) =>
    ({ ...sweep.base, unit: 'mm', length, width, depth, thickness, measuredEditorStock: stock, flapSizes }) as unknown as BoxParams;
const lines = (d: string) => svgPathToPolylines(d, { precise: true, arcSegments: 128 }).map(({ pts, closed }) => (closed ? [...pts, pts[0]] : pts));
const long = (d: string) => lines(d).reduce((sum, pts) => pts.reduce((run, q, i) => (i ? run + Math.hypot(q.x - pts[i - 1].x, q.y - pts[i - 1].y) : run), sum), 0);
/** The browser measures a round as cubic curves: a quarter turn comes out 1.4e-4 too long (fixture's note), a smaller one with the sixth power of its turn less. */
const browserAdds = (p: BoxParams) => {
    const f = resolveFlaps(p), inner = f.lockCount, corners = 2 * f.tuckRadius + (inner ? 4 : 6) * f.sideTabRadius + 4 * inner * f.tongueRadius + 2 * f.tongueRadius * (inner ? 1 : 0);
    // The three half rounds and the quarter of the bottom's reliefs, the two half rounds of the tab's slots.
    return 1.4e-4 * (Math.PI / 2) * (corners + 7 * f.baseRadius + 4 * f.slitRadius + 2 * f.dustRadius * ((90 - f.dustAngle) / 90) ** 7);
};
const check = (p: BoxParams, row: Row, within = 0.03) => {
    const ours = generateAmpouleLockTop(p), gap = { cut: long(ours.cutPath) + browserAdds(p) - row.cut, crease: long(ours.creasePaths.join(' ')) - row.crease, edge: long(ours.bleedPath!) - row.edge };
    expect([ours.overallSize.width, ours.overallSize.height].map((v, i) => Math.abs(v - row.sheet[i]) <= 0.02), `sheet ${ours.overallSize.width} x ${ours.overallSize.height}`).toEqual([true, true]);
    for (const [name, v] of Object.entries(gap)) expect(Math.abs(v), `${name} ${v.toFixed(3)}`).toBeLessThanOrEqual(within);
};

describe.each(read.boxes as unknown as { name: string; stock: string; input: number[]; own: Record<string, number>; rows: Row[] }[])('10201801 Details at $name', ({ stock, input, own, rows }) => {
    it.each(rows.map((row) => [JSON.stringify(row.typed), row] as const))('%s', (_name, row) => {
        const p = box(input, stock, { bleed: 5, ...row.typed }), fields = flapFields(p), shown = { ...own, ...row.shown };
        expect(Object.fromEntries(Object.keys(shown).map((key) => [key, fields[key as FlapKey].value]))).toEqual(shown);
        check(p, row);
    });
});

// The first readings, each made with what the ones before it had pushed still in place: every number of them is given.
it.each((read.earlier as unknown as Row[]).map((row) => [JSON.stringify(row.typed), row] as const))('10201801 at 50 x 50 x 70, 30 December: %s', (_name, row) => {
    check(box([50, 50, 70, 0.5], 'white-350g', { bleed: 5, ...row.typed }), row);
});

it('10201801 has the print line of 0.2 mm paper on the page\'s own, to a fiftieth of a millimetre', () => {
    const { input, stock, shift, path, length } = read.printLine, ours = lines(generateAmpouleLockTop(box(input, stock, { bleed: 5 })).bleedPath!)[0];
    const theirs = lines(path)[0].map((q) => ({ x: q.x - shift, y: q.y - shift }));
    const off = (p: Pt, run: Pt[]) => Math.min(...run.slice(1).map((b, i) => {
        const a = run[i], [dx, dy] = [b.x - a.x, b.y - a.y], u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
    }));
    expect(Math.max(...theirs.map((p) => off(p, ours)))).toBeLessThanOrEqual(0.02);
    expect(Math.max(...ours.map((p) => off(p, theirs)))).toBeLessThanOrEqual(0.02);
    expect(Math.abs(long(generateAmpouleLockTop(box(input, stock, { bleed: 5 })).bleedPath!) - length)).toBeLessThanOrEqual(0.03);
});

it('10201801: a size typed moves none of the box\'s own others, at every size read', () => {
    const wrong: string[] = [];
    for (const { stock, base, rows } of sweep.details as { stock: string; base?: object; rows: { input: number[] }[] }[]) for (const { input } of rows) {
        const p = { ...box(input, stock, { bleed: 9 }), ...base, flapSizes: { bleed: 9 } } as BoxParams, f = resolveFlaps(p);
        for (const [key, value] of Object.entries(ampouleLockTop10201801Details(p).values)) if (key !== 'bleed' && Math.abs(f[key as FlapKey] - value) > 0.0051) wrong.push(`${input} ${stock}: ${key} ${f[key as FlapKey]} for ${value}`);
    }
    expect(wrong).toEqual([]);
});

it('10201801 has the page\'s groups and codes in the page\'s order', () => {
    const codes = (sizes: object) => flapGroups(box([300, 200, 250, 0.5], 'white-350g', sizes)).map((g) => [g.label, ...g.more.map((m) => m.code)]);
    expect(codes({})).toEqual([
        ['Glue flap', 'GT'], ['Tuck flap and lock', 'E', 'CR', 'CT', 'CX', 'Y1', 'Y2', 'CR1'],
        ['Dust flap', 'AR', 'ATT', 'AX1', 'S', 'NX', 'NY', 'AX', 'AXX', 'AS', 'R', 'OF'],
        ['Snap-lock bottom', 'S1', 'K3', 'MT', 'MR', 'BR', 'RY'], ['Locking tabs and slots', 'R2', 'SW1', 'SR1', 'Y'], ['Bleed'],
    ]);
    // One more field once there is an inner lock.
    expect(codes({ lockCount: 1 })[3]).toEqual(['Snap-lock bottom', 'S1', 'K3', 'MT', 'MR', 'MR1', 'BR', 'RY']);
});

type InchRow = Row & { typed: never; stock: string; t: number; mode?: SizeMode; bleed?: number; printed?: number[]; details?: [FlapKey, number][]; shown?: Record<string, number>; mm?: Record<string, number>; info?: Record<'manufacture' | 'inner' | 'outer', number[]> };
it.each((inches.rows as unknown as (Omit<InchRow, 'typed'> & { typed: number[] })[]).map((row) => [`${row.typed.join(' x ')} in, ${row.mode ?? 'manufacture'}, ${row.stock} ${row.t} mm ${JSON.stringify(row.details ?? '')}`, row] as const))('10201801 typed in inches: %s', (_name, row) => {
    const { getState } = useEditorStore, params = { ...box([50, 50, 70, row.t], row.stock, {}), unit: 'in', length: 9, width: 5, depth: 6, thickness: row.t / 25.4, flapSizes: row.bleed ? { bleed: row.bleed / 25.4 } : undefined, ...(row.mode ? { sizeMode: row.mode } : {}) } as BoxParams;
    const typed = (['length', 'width', 'depth'] as const).reduce((p, key, i) => ({ ...p, ...typeSize(p, key, row.typed[i], row.stock) }), params);
    if (row.printed) expect(pickBasicDimensions(generateAmpouleLockTop(typed), 'outside', typed).map((d) => formatMeasuredDimension(d.valueMm, 'in'))).toEqual(row.printed.map((v) => `${v} in`));
    if (row.info) {
        const { knife: manufacture, inner, outer } = generateAmpouleLockTop(typed).sizes!;
        for (const [name, own] of Object.entries({ manufacture, inner, outer })) expect([own!.length, own!.width, own!.depth].map((v) => formatMeasuredDimension(v, 'in')), name).toEqual(row.info[name as 'inner'].map((v) => `${v} in`));
    }
    getState().loadDesign({ ...getState().design, material: row.stock, source: { kind: 'parametric', params: { ...typed, measuredEditorStock: undefined } } } as Design);
    row.details?.forEach(([key, value]) => getState().setFlapSize(key, value));
    const now = () => ({ ...(getState().design.source as { params: BoxParams }).params, measuredEditorStock: row.stock }) as BoxParams;
    const shown = (keys: object) => { const f = flapFields(now()); return Object.fromEntries(Object.keys(keys).map((key) => [key, f[key as FlapKey].value])); };
    if (row.shown) expect(shown(row.shown)).toEqual(row.shown);
    check(now(), row as unknown as Row);
    if (row.mm) {
        getState().updateParams(inOtherUnit(now(), 'mm'));
        expect(['length', 'width', 'depth'].map((key) => now()[key as 'length'])).toEqual([158.75, 90.49, 123.82]);
        expect(shown(row.mm)).toEqual(row.mm);
        check(now(), row as unknown as Row);
    }
});

describe('10201801 in the editor, 31 December 2026', () => {
    const { getState } = useEditorStore, now = () => (getState().design.source as { params: BoxParams }).params;
    beforeEach(() => getState().loadDesign({ ...getState().design, material: 'white-350g', source: { kind: 'parametric', params: { ...box([50, 50, 70, 0.5], 'white-350g', {}), measuredEditorStock: undefined, flapSizes: undefined } } } as Design));
    const type = (key: 'length' | 'width' | 'depth', value: number) => {
        const stock = getState().design.material;
        getState().updateParams(typeSize(now(), key, Math.max(value, shownDimensionMin(now(), key, stock)), stock));
    };
    const shown = () => {
        const stock = getState().design.material as string;
        return { ...now(), measuredEditorStock: stock } as BoxParams;
    };

    it('draws the sizes typed as Inner and Outer', () => {
        const mode = (sizeMode: SizeMode) => getState().updateParams({ sizeMode });
        const stock = (id: string, thickness: number) => getState().setMaterial(id as Design['material'], thickness);
        const is = (sheet: number[], cut: number, crease: number, edge: number) => check(shown(), { typed: {}, sheet, cut, crease, edge }, 0.05);
        mode('inner'); type('length', 60); type('width', 50); type('depth', 80);
        is([234.9, 183.25], 1123.57, 749.43, 1034.78);
        mode('outer'); stock('corrugated-f', 1.2); type('length', 200); type('width', 150); type('depth', 200);
        is([718.4, 474.1], 3202.8, 2142.54, 2973.81);
        stock('corrugated-b', 3);
        is([716, 468], 3182.14, 2105.32, 2969.44);
        stock('white-350g', 0.5);
        is([722.9, 477.75], 3224.1, 2163.43, 2992.19);
        mode('manufacture');
        is([724.5, 479.25], 3230.5, 2170.23, 2998.53);
    });

    it('keeps every number once one is typed, held to the new size\'s limits from the number it had', () => {
        getState().setFlapSize('tuckRadius', 4);
        const at = (keys: FlapKey[]) => { const f = flapFields(shown()); return keys.map((key) => f[key].value); };
        const same: FlapKey[] = ['glue', 'tuck', 'lock', 'tuckRadius', 'dust', 'dustRadius', 'slotDepth', 'slotWidth', 'tabTopRadius', 'sideTabRadius', 'lockCount'];
        type('length', 100);
        expect(at([...same, 'sideTab', 'dustFoot'])).toEqual([13, 11, 6, 4, 25, 7, 5.5, 10, 4.5, 4, 0, 8, 6]);
        type('depth', 150); type('width', 60);
        expect(at([...same, 'sideTab'])).toEqual([13, 11, 6, 4, 25, 7, 5.5, 10, 4.5, 4, 0, 7]);
        type('length', 240);
        expect(at([...same, 'sideTab', 'dustFoot'])).toEqual([13, 11, 6, 4, 25, 7, 5.5, 10, 4.5, 4, 0, 10, 9]);
        type('width', 100);
        expect(at([...same, 'notchDepth'])).toEqual([13, 11, 6, 4, 25, 7, 5.5, 10, 4.5, 4, 0, 20]);
        // What is shown when the next number is typed is what stays from there: the foot of 9, and the inner corners by the lock typed.
        const set = (key: FlapKey, value: number) => getState().setFlapSize(key, value), inner: FlapKey[] = ['lockCount', 'tongueRadius'];
        set('notchDepth', 29); set('lockCount', 1);
        expect(at(inner)).toEqual([1, 7]);
        set('lockCount', 0); set('lockCount', 2);
        expect(at(inner)).toEqual([2, 6]);
        set('lockCount', 0); type('length', 210); set('lockCount', 9999);
        expect(at(inner)).toEqual([2, 4]);
        set('lockCount', 0); type('length', 145);
        expect(at(['dustFoot'])).toEqual([7.25]);
        set('lockCount', 9999);
        expect(at(['lockCount'])).toEqual([0]);
        type('length', 185); set('lockCount', 9999);
        expect(at(inner)).toEqual([1, 6]);
        set('lockCount', 0); type('length', 255); set('lockCount', 9999);
        expect(at(inner)).toEqual([3, 4]);
    });

    it('keeps a held number through another stock, which only clamps what is shown', () => {
        const at = (...keys: FlapKey[]) => { const f = flapFields(shown()); return keys.map((key) => f[key].value); }, some: FlapKey[] = ['dustRelief', 'dustLidGap', 'dustOffset', 'tuckGap', 'lockOffset', 'slitRadius', 'slotRadius'];
        type('length', 300); type('width', 60); type('depth', 101);
        // Every number of 50 x 50 x 70, as the page had them there.
        getState().updateParams({ flapSizes: { ...read.boxes[0].own, glueAngle: 15, tuck: 11, dustFoot: 9, sideTab: 10 } as BoxParams['flapSizes'] });
        const before = at(...some);
        expect(before).toEqual([0.65, 3.5, 0.5, 0.5, 0.75, 0.5, 1]);
        getState().setMaterial('corrugated-b', 3);
        expect(at(...some)).toEqual([1.75, ...before.slice(1)]);
        getState().setMaterial('white-350g', 0.5);
        expect(at(...some)).toEqual(before);
    });

    it.each([['corrugated-a', 5, 46, 26], ['corrugated-c', 4, 45, 25], ['corrugated-e', 1.5, 42, 22], ['corrugated-n', 1, 41, 21]] as const)('takes the least length and width of %s and keeps them on the stock that follows', (stock, t, least, narrow) => {
        const set = () => { getState().setMaterial('corrugated-a', 5); type('length', 300); type('width', 200); type('depth', 250); getState().setMaterial(stock, t); };
        set(); type('width', 1);
        expect([getState().design.material, now().length, now().width]).toEqual(['white-350g', 300, narrow]);
        set(); type('length', 1);
        expect([getState().design.material, now().length]).toEqual(['corrugated-n', least]);
    });

    it('takes 24 mm for the least width on B-flute, goes to 350g white there and keeps the 24', () => {
        getState().setMaterial('corrugated-b', 3);
        type('length', 2000); type('width', 200); type('depth', 250);
        getState().setMaterial('corrugated-b', 3);
        type('width', 1);
        expect([getState().design.material, now().length, now().width, now().depth]).toEqual(['white-350g', 2000, 24, 250]);
        type('length', 1);
        const { length, width, depth } = shown();
        expect([length, { ...{ width }, ...pacdoraFormSize({ style: 'ampoule-lock-top', length, width: 200, depth }) }.width]).toEqual([40.6, 40.6]);
    });
});
