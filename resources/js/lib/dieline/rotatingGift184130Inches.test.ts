import { describe, expect, it } from 'vitest';
import { inOtherUnit } from '@/components/editor/UnitSwitch';
import read from '@/fixtures/dielines/rotating-magnetic-gift-box-184130-inches.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams, Design, Pt } from '@/types/design';
import { fromMm, MM_PER_INCH, sizeToMm } from './geometry';
import { formDimensionMax, formDimensionMin, generateDieline } from './index';
import { manufactureSize, shownSize } from './sizeMode';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 184130 with its unit switch on inches (the fixture says how it was read). All expected numbers are the page's. */
type Row = {
    typed: number[]; stock: string; mm?: number[]; board?: number; boardMm?: number; sizeMode?: 'inner'; bleed?: number; shown?: (number | null)[]; shownMm?: number[];
    manufacture?: number[]; inner?: number[]; outer?: number[]; sheet: number[]; print: (number | null)[]; field?: string; asked?: number;
};
const runs = (paths: string[]) => paths.flatMap((d) => svgPathToPolylines(d, { precise: true, arcSegments: 128 })).map(({ pts, closed }): Pt[] => (closed ? [...pts, pts[0]] : pts));
const length = (paths: string[]) => runs(paths).reduce((sum, pts) => sum + pts.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0), 0);
const extent = (path: string) => (['x', 'y'] as const).map((k) => { const v = runs([path]).flat().map((p) => p[k]); return Math.max(...v) - Math.min(...v); });
const near = (ours: number, theirs: number, within: number, what: string) => expect(Math.abs(ours - theirs), `${what}: ${ours} for ${theirs}`).toBeLessThanOrEqual(within);
const three = (s: { length: number; width: number; depth: number }) => [s.length, s.width, s.depth];

function asRead(p: BoxParams, { sheet, print, shown, shownMm, inner, outer, manufacture }: Row) {
    const out = generateDieline(p), size = extent(out.cutPath), edge = extent(out.bleedPath);
    size.forEach((v, i) => near(v, sheet[i], 0.02, `sheet ${i}`));
    // The browser measures a round about three parts in ten thousand long.
    near(length([out.cutPath]), sheet[2], 0.15, 'cut');
    near(length(out.creasePaths), sheet[3], 0.05, 'crease');
    print.slice(0, 2).forEach((v, i) => v !== null && near(edge[i], v, 0.03, `print edge ${i}`));
    near(length([out.bleedPath]), print[2]!, 0.15, 'print edge');
    const sides = three(shownSize(p)).map((v) => sizeToMm(v, p));
    shown?.forEach((v, i) => v !== null && near(sides[i] / MM_PER_INCH, v, 0.00006, `side ${i}`));
    shownMm?.forEach((v, i) => near(sides[i], v, 0.0051, `side ${i}`));
    for (const [name, ours, theirs] of [['inner', out.sizes!.inner!, inner], ['outer', out.sizes!.outer!, outer], ['manufacture', out.sizes!.knife!, manufacture]] as const) {
        if (theirs) three(ours).forEach((v, i) => near(v / MM_PER_INCH, theirs[i], 0.00006, `${name} ${i}`));
    }
}
const typed = (row: Row): BoxParams => {
    const [length, width, depth] = row.mm ? row.mm.map((v) => v / MM_PER_INCH) : row.typed, size = { length, width, depth };
    const base: BoxParams = {
        style: 'rotating-gift', unit: 'in', construction: 'folding', ...size, thickness: row.board ?? (row.boardMm ?? 0.5) / MM_PER_INCH, measuredEditorStock: row.stock,
        ...(row.sizeMode && { sizeMode: row.sizeMode }), ...(row.bleed && { flapSizes: { bleed: row.bleed / MM_PER_INCH } }),
    };
    return { ...base, ...manufactureSize(base, size) };
};
const store = useEditorStore.getState, now = () => (store().design.source as { params: BoxParams }).params;
const open = (params: BoxParams, material: string) => store().loadDesign({ ...store().design, material, source: { kind: 'parametric', params } } as Design);

describe('Pacdora 184130 in inches', () => {
    it.each((read.rows as Row[]).map((row) => [`${row.typed.join(' x ')} on ${row.stock} ${row.board ? `${row.board} in` : `${row.boardMm ?? 0.5} mm`}${row.sizeMode ? ', inner' : ''}`, row] as const))('%s', (_name, row) => asRead(typed(row), row));

    it('goes back to the same limits', () => {
        open({ ...typed({ ...(read.rows[3] as Row), boardMm: 3 }), measuredEditorStock: undefined }, 'corrugated-b');
        for (const row of read.limits as Row[]) {
            // What the size field does with a number out of its range (components/editor/BoxSettings.tsx).
            const side = row.field as 'length' | 'width' | 'depth', least = fromMm(formDimensionMin(now(), side), 'in'), most = fromMm(formDimensionMax(now(), side)!, 'in');
            store().updateParams({ [side]: Math.max(least, Math.min(most, row.asked!)) });
            expect(store().design.material, `${row.field} ${row.asked}`).toBe(row.stock);
            near(three(now()).map((v) => sizeToMm(v, now()))[['length', 'width', 'depth'].indexOf(row.field!)], row.typed[['length', 'width', 'depth'].indexOf(row.field!)], 0.0051, row.field!);
            asRead({ ...now(), measuredEditorStock: store().design.material }, row);
        }
    });

    it('stays as drawn when the unit goes back to mm', () => {
        const [row] = read.backToMm as Row[];
        open({ ...typed(row), measuredEditorStock: undefined }, row.stock);
        store().updateParams(inOtherUnit(now(), 'mm'));
        expect(now().unit).toBe('mm');
        asRead({ ...now(), measuredEditorStock: row.stock }, row);
    });
});
