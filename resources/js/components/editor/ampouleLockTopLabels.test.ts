import { flapGroups, generateDieline } from '@/lib/dieline';
import { svgPathToPolylines } from '@/lib/dieline/svgPath';
import type { BoxParams, Pt } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { flapMarks, type FlapMark } from './flapAnnotations';

type Rect = { x0: number; x1: number; y0: number; y1: number };
/** Whether the piece of line a-b touches the box. */
const touches = (a: Pt, b: Pt, r: Rect) => {
    let [t0, t1] = [0, 1];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    for (const [p, q] of [[-dx, a.x - r.x0], [dx, r.x1 - a.x], [-dy, a.y - r.y0], [dy, r.y1 - a.y]]) {
        if (Math.abs(p) < 1e-12) {
            if (q < 0) return false;
        } else if (p < 0) t0 = Math.max(t0, q / p);
        else t1 = Math.min(t1, q / p);
    }
    return t0 < t1;
};
const SIZES: [number, number, number, number, string, object?][] = [
    [50, 50, 70, 0.5, 'white-350g'],
    [46, 21, 60, 0.5, 'white-350g'],
    [40.6, 20.6, 20.6, 0.5, 'white-350g'],
    [300, 31, 100, 0.5, 'white-350g'],
    [300, 31, 100, 3, 'corrugated-b'],
    [60, 60, 300, 0.5, 'white-350g'],
    [300, 200, 250, 0.5, 'white-350g'],
    [300, 200, 250, 5, 'corrugated-a'],
    // With numbers typed, those of Pacdora's own steps among them.
    [50, 50, 70, 0.5, 'white-350g', { tuck: 25, slotDepth: 20, dust: 49, sideTab: 0 }],
    [300, 100, 100, 0.5, 'white-350g', { lockCount: 3 }],
    [300, 200, 250, 3, 'corrugated-b', { lockCount: 1 }],
    [300, 200, 250, 5, 'corrugated-a', { glue: 197, tuck: 5, slitRadius: 7.5, dustLidGap: 10, baseRadius: 5 }],
];

// Our own rule, not a reading: the numbers start where Pacdora draws them and move only as far as needed to be clear.
describe.each(SIZES)('10201801 flap numbers at %s x %s x %s, %s mm board (%s) %j', (length, width, depth, thickness, stock, typed = {}) => {
    it.each(['mm', 'in'] as const)('lie on no cut, crease or bleed line, and not on each other (%s)', { timeout: 120_000 }, (unit) => {
        const to = (v: number) => (unit === 'mm' ? v : Math.round((v / 25.4) * 1e4) / 1e4);
        const p = { style: 'ampoule-lock-top', construction: 'folding', unit, length: to(length), width: to(width), depth: to(depth), thickness: to(thickness), measuredEditorStock: stock, flapSizes: Object.fromEntries(Object.entries(typed).map(([key, v]) => [key, key === 'lockCount' ? v : to(v as number)])) } as BoxParams;
        const result = generateDieline(p);
        const lines = svgPathToPolylines([result.cutPath, ...result.creasePaths, result.bleedPath ?? ''].join(' '))
            .flatMap(({ pts, closed }) => (closed ? [...pts, pts[0]] : pts).slice(1).map((b, i) => [pts[i], b] as const));
        const box = (m: FlapMark): Rect => {
            const [w, h] = [((m.text.length * 0.58 * 0.708 + 0.54) * m.font!) / 1.2, m.font! * 0.725];
            return { x0: m.at.x - w, x1: m.at.x + w, y0: m.at.y - h, y1: m.at.y + h };
        };
        const wrong: string[] = [];
        for (const focus of [null, ...flapGroups(p).map((g) => g.key)]) {
            const marks = flapMarks(result, p, 'outside', focus);
            marks.forEach((m, i) => {
                const r = box(m);
                if (lines.some(([a, b]) => touches(a, b, r))) wrong.push(`${focus}: ${m.key} on a line`);
                for (const n of marks.slice(i + 1)) {
                    const q = box(n);
                    if (r.x0 < q.x1 && r.x1 > q.x0 && r.y0 < q.y1 && r.y1 > q.y0) wrong.push(`${focus}: ${m.key} on ${n.key}`);
                }
            });
        }
        expect(wrong).toEqual([]);
    });
});
