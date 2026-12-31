import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { generateDieline, resolveFlaps, validateParams } from './index';
import { insertSupportPanels } from './styles/insert-support';

/** Pacdora's inserts / dividers supports 310140 in the size of its file: 7.8976 × 3.9606 × 1.9803 in, 0.5 mm board. */
const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'insert-support', length: 200.6, width: 100.6, depth: 50.3, thickness: 0.5, unit: 'mm', construction: 'folding', flapSizes: { standard: true }, ...over });

const segments = (d: string): [Pt, Pt][] =>
    d
        .split('M')
        .filter((s) => s.trim())
        .flatMap((s) => {
            const n = s.match(/-?[\d.]+/g)!.map(Number);
            const pts = Array.from({ length: n.length / 2 }, (_, i) => ({ x: n[2 * i], y: n[2 * i + 1] }));
            if (s.includes('Z')) pts.push(pts[0]);
            return pts.slice(1).map((b, i) => [pts[i], b] as [Pt, Pt]);
        });
const length = (all: [Pt, Pt][]) => all.reduce((sum, [a, b]) => sum + Math.hypot(b.x - a.x, b.y - a.y), 0);
const near = (p: Pt, all: [Pt, Pt][], within = 0.05) =>
    all.some(([a, b]) => {
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
        return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy) < within;
    });

describe('inserts / dividers supports vs Pacdora 310140', () => {
    it('matches the measured E-flute sheet and support bends at 200.6 × 100.6 × 50.3 mm', () => {
        // Live E-flute/custom-corrugated row: overall height 351.8 - 2t.
        // (345.8 with shelf/riser scores at 116.6/144.6 is the B-flute
        // drawing the archived DXF was misnamed for; see the stocks test.)
        const params = box({ thickness: 1.5 });
        expect(generateDieline(params).overallSize).toEqual({ width: 301.2, height: 348.8 });
        const panels = insertSupportPanels(params);
        expect(panels.find((p) => p.id === 'shelf')?.hinge?.a.y).toBeCloseTo(119.6, 5);
        expect(panels.find((p) => p.id === 'riser')?.hinge?.a.y).toBeCloseTo(147.6, 5);
        expect(panels.find((p) => p.id === 'leg')?.hinge?.a.y).toBeCloseTo(25, 5);
    });

    const result = generateDieline(box());
    const cut = segments(result.cutPath);
    const creases = result.creasePaths.flatMap(segments);

    it('has the file sheet, its Details numbers and the length of its cut and creases', () => {
        expect(result.overallSize).toEqual({ width: 301.2, height: 350.8 });
        expect(length(creases)).toBeCloseTo(1515.98, 1);
        expect(Math.abs(length(cut) - 1660.49)).toBeLessThan(0.5);
        expect(validateParams(box())).toEqual([]);
        const f = resolveFlaps(box());
        expect([f.pocketDepth, f.pocketDepthRight, f.relief, f.linerAngle, f.wallRadius, f.tabAngle, f.cornerRadius, f.holeSize, f.slotWidth, f.tab, f.thumbRadius, f.bleed].map((v) => Math.round(v * 1000) / 1000)).toEqual([24.8, 24.8, 0.5, 10, 10, 10, 10, 134, 67, 25, 7.5, 3]);
    });

    it('cuts and creases where the file does', () => {
        const outline = [[59.6692, 0], [241.5308, 0], [241.5308, 149.6], [250.4, 199.9], [292.9365, 207.6358], [301.2, 219.0625], [301.2, 281.3375], [250.9, 300], [242.9878, 342.5365], [231.5612, 350.8], [69.6388, 350.8], [50.3, 300], [8.2635, 292.7642], [0, 219.0625], [50.3, 200.4], [59.6692, 149.6]];
        for (const [x, y] of outline) expect(near({ x, y }, cut), `cut at ${x},${y}`).toBe(true);
        for (const [x, y] of [[108.4, 241.5], [192.8, 258.9], [96, 229.1], [150.6, 209.2], [150.6, 291.2]]) expect(near({ x, y }, cut, 0.1), `cut at ${x},${y}`).toBe(true);
        const lines = [[50.8, 199.9, 250.4, 199.9], [250.9, 200.4, 250.9, 300], [250.4, 300.5, 50.8, 300.5], [50.3, 300, 50.3, 200.4], [59.67, 25, 241.53, 25], [59.67, 124.6, 241.53, 124.6], [59.67, 149.6, 241.53, 149.6], [83.6, 216.7, 143.1, 216.7], [158.1, 216.7, 217.6, 216.7], [83.6, 283.7, 143.1, 283.7], [158.1, 283.7, 217.6, 283.7], [83.6, 283.7, 83.6, 216.7], [217.6, 283.7, 217.6, 216.7]];
        for (const [x1, y1, x2, y2] of lines) {
            for (const s of [0.1, 0.5, 0.9]) expect(near({ x: x1 + (x2 - x1) * s, y: y1 + (y2 - y1) * s }, creases, 0.01), `crease ${x1},${y1} → ${x2},${y2}`).toBe(true);
        }
        expect(near({ x: 150.6, y: 216.7 }, creases, 1), 'no crease across the thumb notch').toBe(false);
    });

    it.each([box(), box({ length: 150, width: 80, depth: 40, thickness: 0.4 }), box({ length: 300, width: 160, depth: 70, thickness: 1.5 })])('folds into a platform with its shelf under the pocket', (params) => {
        const { width: W, depth: H, thickness: t } = params;
        const f = resolveFlaps(params);
        const m = panelMatrices(buildFoldTree(insertSupportPanels(params)), 1);
        const at = (id: string, x: number, y: number) => toWorld({ x, y }).applyMatrix4(m.get(id)!);
        const y0 = 2 * f.tab + (W - 2 * t) + H;
        // The walls reach the table; the shelf is the support tab's height off it, the leg on the table again.
        expect(at('front', H + 30, y0 + W + H).y).toBeCloseTo(-H, 6);
        expect(at('side-left', 0, y0 + W / 2).y).toBeCloseTo(-H, 6);
        expect(at('shelf', H + 30, f.tab + 1).y).toBeCloseTo(-H + f.tab, 6);
        expect(at('leg', H + 30, 0).y).toBeCloseTo(-H, 6);
        expect(at('leg', H + 30, 0).z).toBeLessThan(y0 + W);
        // The pocket's sides hang down no lower than the shelf.
        expect(at('pocket-left', H + (params.length - f.holeSize) / 2 + f.pocketDepth, y0 + W / 2).y).toBeGreaterThanOrEqual(-H + f.tab - 1e-6);
    });

    it('folds without one panel going through another, but the support swinging in past the front wall', () => {
        const clashes = foldClashes(insertSupportPanels(box()), 0.01).filter((c) => !(c.a === 'front' && ['shelf', 'leg'].includes(c.b) && c.progress <= 0.6));
        expect(summariseClashes(clashes)).toEqual([]);
    });
});
