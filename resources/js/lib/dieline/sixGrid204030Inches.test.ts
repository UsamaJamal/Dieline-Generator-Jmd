import { describe, expect, it } from 'vitest';
import read from '@/fixtures/dielines/folding-box-6-grid-204030-inches.json';
import { buildOverallDimensionSpecs } from '@/components/editor/dielineAnnotations';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { svgPathToPolylines } from './svgPath';

const length = (paths: string[]) => paths.flatMap((d) => svgPathToPolylines(d, { precise: true, arcSegments: 128 })).reduce((sum, { pts, closed }) =>
    sum + (closed ? [...pts, pts[0]] : pts).slice(1).reduce((n, p, i) => n + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0), 0);

describe('Pacdora 204030 typed in inches', () => {
    it.each(read.rows)('$typed', ({ typed, sheet, labels, print }) => {
        const [l, w, h, t] = typed;
        const params: BoxParams = { style: 'six-grid', length: l, width: w, depth: h, thickness: t, unit: 'in', construction: 'folding', measuredEditorStock: 'corrugated-e' };
        const out = generateDieline(params);
        const points = svgPathToPolylines(out.cutPath, { precise: true }).flatMap(({ pts }) => pts);
        const size = (['x', 'y'] as const).map((k) => Math.max(...points.map((p) => p[k])) - Math.min(...points.map((p) => p[k])));
        expect(Math.abs(size[0] - sheet[0])).toBeLessThan(.02);
        expect(Math.abs(size[1] - sheet[1])).toBeLessThan(.02);
        expect(Math.abs(length([out.cutPath]) - sheet[2])).toBeLessThan(.3);
        expect(Math.abs(length(out.creasePaths) - sheet[3])).toBeLessThan(.06);
        expect(Math.abs(length([out.bleedPath!]) - (print[1] as number))).toBeLessThan(.15);
        const ours = buildOverallDimensionSpecs(out).map((s) => (s.labelMm ?? s.valueMm) / 25.4);
        for (const value of labels.slice(3)) expect(ours.some((o) => Math.abs(o - value) < .0002), `${value} in ${ours}`).toBe(true);
    });
});
