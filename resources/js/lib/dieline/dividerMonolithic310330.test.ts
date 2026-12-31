import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { boxStock } from '../three/boxStock';
import { foldShape } from '../three/foldShape';
import { materialFor } from '../three/materials';
import { catalogueMeasurement } from './catalogueMeasurements';
import { arcPoints, distance, pt } from './geometry';
import { generateDieline, isStyleSupported } from './index';
import reference from './reference/divider-monolithic-310330.json';

type Reading = { length: number; width: number; depth: number; thickness: number; material: string; cut: string[]; folds: number[][]; bleed: string };
type Seg = [Pt, Pt];
const readings = Object.entries(reference.readings as Record<string, Reading>);
const params: BoxParams = { style: 'divider-monolithic', unit: 'mm', construction: 'folding', length: 202, width: 152, depth: 83.5, thickness: 1.5 };

/** SVG path (absolute M, L, A, Q, C, Z) as short straight pieces. */
function segments(path: string): Seg[] {
    const out: Seg[] = [];
    let [at, start] = [pt(0, 0), pt(0, 0)];
    const go = (points: Pt[]) => { for (const p of points) { if (distance(at, p) > 1e-9) out.push([at, p]); at = p; } };
    for (const [, cmd, body] of path.matchAll(/([MLAQCZ])([^MLAQCZ]*)/g)) {
        const n = [...body.matchAll(/-?\d+(?:\.\d+)?(?:e-?\d+)?/g)].map((m) => Number(m[0]));
        if (cmd === 'M') { at = start = pt(n[0], n[1]); n.splice(0, 2); }
        if (cmd === 'M' || cmd === 'L') for (let i = 0; i < n.length; i += 2) go([pt(n[i], n[i + 1])]);
        if (cmd === 'Z') go([start]);
        if (cmd === 'Q') for (let i = 0; i < n.length; i += 4) {
            const p = at;
            go(Array.from({ length: 24 }, (_, k) => {
                const u = (k + 1) / 24;
                return pt((1 - u) ** 2 * p.x + 2 * u * (1 - u) * n[i] + u * u * n[i + 2], (1 - u) ** 2 * p.y + 2 * u * (1 - u) * n[i + 1] + u * u * n[i + 3]);
            }));
        }
        if (cmd === 'A') for (let i = 0; i < n.length; i += 7) {
            const [r, large, sweep, to] = [n[i], n[i + 3], n[i + 4], pt(n[i + 5], n[i + 6])];
            const d = distance(at, to);
            const h = Math.sqrt(Math.max(0, r * r - d * d / 4)) * (large === sweep ? -1 : 1);
            const c = pt((at.x + to.x) / 2 - (h * (to.y - at.y)) / d, (at.y + to.y) / 2 + (h * (to.x - at.x)) / d);
            const a0 = Math.atan2(at.y - c.y, at.x - c.x);
            let a1 = Math.atan2(to.y - c.y, to.x - c.x);
            if (sweep && a1 < a0) a1 += 2 * Math.PI;
            if (!sweep && a1 > a0) a1 -= 2 * Math.PI;
            go(arcPoints(c, r, a0, a1, 64).slice(1));
        }
        if (cmd === 'C') throw new Error('cubic not expected');
    }
    return out;
}

const off = (p: Pt, [a, b]: Seg) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return distance(p, pt(a.x + u * dx, a.y + u * dy));
};
/** The farthest any sampled point of `from` lies off `to`. */
function farthest(from: Seg[], to: Seg[]): number {
    let worst = 0;
    for (const [a, b] of from) {
        const n = Math.max(1, Math.ceil(distance(a, b) / 0.5));
        for (let i = 0; i <= n; i++) {
            const p = pt(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n);
            let best = Infinity;
            for (const s of to) { best = Math.min(best, off(p, s)); if (best < 0.001) break; }
            worst = Math.max(worst, best);
        }
    }
    return worst;
}
const shift = (list: Seg[], d: number): Seg[] => list.map(([a, b]) => [pt(a.x + d, a.y + d), pt(b.x + d, b.y + d)]);

describe('Inserts/Dividers Monolithic 310330', () => {
    it.each(readings)('cuts, creases and bleeds as Pacdora draws %s, both ways', (_, r) => {
        const d = generateDieline({ ...params, length: r.length, width: r.width, depth: r.depth, thickness: r.thickness, measuredEditorStock: r.material } as BoxParams);
        const pairs: [string, Seg[], Seg[]][] = [
            ['cut', segments(d.cutPath), r.cut.flatMap(segments)],
            ['crease', d.creasePaths.flatMap(segments), r.folds.map(([a, b, c, e]): Seg => [pt(a, b), pt(c, e)])],
            ['bleed', segments(d.bleedPath), shift(segments(r.bleed), -5)],
        ];
        for (const [name, ours, theirs] of pairs) {
            expect(farthest(ours, theirs), `${name}: ours not on Pacdora's`).toBeLessThan(0.03);
            expect(farthest(theirs, ours), `${name}: Pacdora's missing from ours`).toBeLessThan(0.03);
        }
    });

    it('opens from the catalogue at 202 × 152 × 83.5 on E-flute, 750.5 × 311 overall', () => {
        expect(isStyleSupported('divider-monolithic')).toBe(true);
        const preset = catalogueMeasurement(params, 'custom-dimensions-inserts-dividers-monolithic');
        expect(preset?.material).toBe('corrugated-e');
        expect(preset?.params).toMatchObject({ length: 202, width: 152, depth: 83.5, thickness: 1.5 });
        expect(materialFor(params, 'white-350g')).toBe('corrugated-e');
        expect(generateDieline(params).overallSize).toEqual({ width: 750.5, height: 311 });
    });

    it('gives the sheet width Pacdora shows at every caliper, 0.27 to 3', () => {
        const { byThickness } = reference.overallWidths;
        expect(Object.keys(byThickness)).toHaveLength(25);
        for (const [t, width] of Object.entries(byThickness)) {
            const d = generateDieline({ ...params, length: 250, width: 240, depth: 200, thickness: Number(t) });
            expect(d.overallSize.width, `t ${t}`).toBeCloseTo(width, 2);
            expect(d.overallSize.height, `t ${t}`).toBeCloseTo(440 - 2 * Number(t), 2);
        }
    });

    it('keeps the gusset inside the sheet on a box far wider than long', () => {
        const d = generateDieline({ ...params, length: 100, width: 300, depth: 40 });
        // Two boards off the length, of the 1 mm that Pacdora draws an E-flute box this short on (2026-12-30).
        expect(d.overallSize.height).toBe(100 - 20 - 2 + 300);
    });

    it('offers N, F, E, B and custom flute and greys the thicker ones', () => {
        for (const g of ['n', 'f', 'e', 'b', 'custom']) expect(boxStock(params, `corrugated-${g}`)).toBe('on');
        for (const g of ['c', 'be', 'a', 'bb', 'aaa']) expect(boxStock(params, `corrugated-${g}`)).toBe('greyed');
    });

    it('closes with the cover over the base, the sleeve under it and the divider inside', () => {
        const { panels } = generateDieline(params);
        const shape = foldShape(panels, 1);
        const span = (id: string) => {
            const points = panels.find((p) => p.id === id)!.polygon.map((p) => shape.place(id, p).point);
            const of = (k: 'x' | 'y' | 'z') => [Math.min(...points.map((p) => p[k])), Math.max(...points.map((p) => p[k]))];
            return { x: of('x'), y: of('y'), z: of('z') };
        };
        const [base, cover, sleeve, half, top] = ['base', 'cover', 'sleeve', 'half-left', 'top-left'].map(span);
        expect(cover.y[0]).toBeCloseTo(85, 3);
        expect(sleeve.y[1]).toBeCloseTo(base.y[0], 3);
        // The view lowers the sleeve's top by its layer, two boards: one board under the cover.
        const layers = new Map(panels.map((p) => [p.id, p.stackLayer]));
        expect([layers.get('gusset'), layers.get('sleeve'), layers.get('top-left')]).toEqual([1, -2, 2]);
        expect(top.y[0] - 2 * 1.5).toBeCloseTo(cover.y[0] - 1.5, 3);
        expect(half.y[0]).toBeGreaterThan(base.y[0]);
        // The divider's bump stands inside the cover's slot, with room at both ends.
        const placed = (id: string, points: Pt[]) => points.map((p) => shape.place(id, p).point);
        const slot = placed('cover', panels.find((p) => p.id === 'cover')!.holes![0]);
        const nose = placed('half-left', panels.find((p) => p.id === 'half-left')!.polygon).filter((p) => p.y > 87);
        const run = (points: { x: number }[]) => [Math.min(...points.map((p) => p.x)), Math.max(...points.map((p) => p.x))];
        expect(run(nose)[0]).toBeGreaterThan(run(slot)[0]);
        expect(run(nose)[1]).toBeLessThan(run(slot)[1]);
        const middle = (Math.min(...slot.map((p) => p.z)) + Math.max(...slot.map((p) => p.z))) / 2;
        expect(Math.abs(half.z[0] - middle)).toBeLessThan(1);
    });
});
