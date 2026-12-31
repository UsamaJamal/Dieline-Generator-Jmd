import { describe, expect, it } from 'vitest';
import { inOtherUnit } from '@/components/editor/UnitSwitch';
import read from '@/fixtures/dielines/gusseted-polygonal-tube-181230-inches.json';
import type { BoxParams, Pt } from '@/types/design';
import { flapFields } from './flaps';
import { MM_PER_INCH, sizeToMm } from './geometry';
import { dimensionLimits, formDimensionMax, formDimensionMin, generateDieline } from './index';
import { gussetedPolygonTubeOwnFlaps } from './styles/gussetedPolygonTube181230Profile';
import { svgPathToPolylines } from './svgPath';

/** Pacdora 181230 with its unit switch on inches (the fixture says how it was read). All expected numbers are the page's. */
type Row = { typed: number[]; stock: string; mm?: number[]; shown?: number[]; dust?: number; dustMm?: number; dustShown?: number; sheet: number[]; print: (number | null)[]; field?: string; asked?: number };
const runs = (paths: string[]) => paths.flatMap((d) => svgPathToPolylines(d, { precise: true, arcSegments: 128 })).map(({ pts, closed }): Pt[] => (closed ? [...pts, pts[0]] : pts));
const length = (paths: string[]) => runs(paths).reduce((sum, pts) => sum + pts.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0), 0);
const extent = (path: string) => (['x', 'y'] as const).map((k) => { const v = runs([path]).flat().map((p) => p[k]); return Math.max(...v) - Math.min(...v); });
const near = (ours: number, theirs: number, within: number, what: string) => expect(Math.abs(ours - theirs), `${what}: ${ours} for ${theirs}`).toBeLessThanOrEqual(within);
const box = (l: number, h: number, stock: string, unit: 'mm' | 'in', dust?: number): BoxParams => ({
    style: 'gusseted-polygon-tube', unit, construction: 'folding', length: l, width: l, depth: h, thickness: (stock === 'corrugated-n' ? 1 : 0.5) / (unit === 'in' ? MM_PER_INCH : 1),
    measuredEditorStock: stock, ...(dust && { flapSizes: { dust } }),
});

function asRead(p: BoxParams, { sheet, print, shown }: Row) {
    const out = generateDieline(p), size = extent(out.cutPath), edge = extent(out.bleedPath);
    size.forEach((v, i) => near(v, sheet[i], 0.02, `sheet ${i}`));
    // The page's sum has the outline twice.
    near(2 * length([out.cutPath]), sheet[2], 0.1, 'cut twice');
    near(length(out.creasePaths), sheet[3], 0.05, 'crease');
    print.slice(0, 2).forEach((v, i) => v !== null && near(edge[i], v, 0.02, `print edge ${i}`));
    near(length([out.bleedPath]), print[2]!, 0.05, 'print edge');
    if (shown) [p.length, p.depth].forEach((v, i) => near(sizeToMm(v, p) / MM_PER_INCH, shown[i], 0.00006, `side ${i}`));
}

describe('Pacdora 181230 in inches', () => {
    it.each((read.rows as Row[]).map((row) => [`${row.typed.join(' x ')} on ${row.stock}${row.dust ? `, dust flap ${row.dust}` : ''}`, row] as const))('%s', (_name, row) => {
        const [l, h] = row.mm ? row.mm.map((v) => v / MM_PER_INCH) : row.typed;
        const p = box(l, h, row.stock, 'in', row.dust);
        asRead(p, row);
        if (!row.dustMm) return;
        expect(gussetedPolygonTubeOwnFlaps(p).dust).toBeCloseTo(row.dustMm, 9);
        // Back in mm the page's field says the same and its drawing stays.
        const mm = { ...p, ...inOtherUnit(p, 'mm') };
        expect(mm.flapSizes?.dust).toBe(row.dustMm);
        expect(flapFields(mm).dust.value).toBe(row.dustMm);
        expect(flapFields(p).dust.value).toBe(row.dustShown);
        asRead(mm, row);
    });
    it('keeps the number of sides a count and the angles degrees, where the page turns them into inches', () => {
        const own = (unit: 'mm' | 'in') => gussetedPolygonTubeOwnFlaps({ ...(unit === 'in' ? box(5.125, 7.875, 'corrugated-n', unit) : box(130.17, 200.02, 'corrugated-n', unit)), flapSizes: { polygonSides: 6, glueAngle: 10 } });
        expect(own('in')).toMatchObject({ sides: 6, glueAngle: 10, lidGlueAngle: 15 });
        expect(own('in')).toEqual(own('mm'));
    });
    it.each((read.limits as Row[]).map((row) => [`${row.asked} typed for the ${row.field}`, row] as const))('%s', (_name, row) => {
        const p = box(row.typed[0], row.typed[1], row.stock, 'mm'), key = row.field as 'length' | 'depth';
        expect(p[key]).toBe(row.asked! > 100 ? (formDimensionMax(p, key) ?? dimensionLimits(p, key).max) : formDimensionMin(p, key));
        asRead(p, row);
    });
});
