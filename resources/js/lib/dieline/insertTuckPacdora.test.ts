import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { generateDieline, validateParams } from './index';
import { insertTuckPanels } from './styles/insert-tuck';

/** Pacdora's tuck end folding insert 310190 in the size of its file: 11.8898 × 7.9528 × 2.0472 in, E-flute. */
const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'insert-tuck', length: 302, width: 202, depth: 52, thickness: 1.5, unit: 'mm', construction: 'folding', ...over });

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
const on = (p: Pt, all: [Pt, Pt][]) =>
    all.some(([a, b]) => {
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
        return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy) < 0.01;
    });

describe('tuck end folding insert vs Pacdora 310190', () => {
    const result = generateDieline(box());
    const cut = segments(result.cutPath);
    const creases = result.creasePaths.flatMap(segments);

    it('has the file sheet and the length of its cut and creases', () => {
        expect(result.overallSize).toEqual({ width: 703, height: 560 });
        expect(length(cut)).toBeCloseTo(2832.16, 2);
        expect(length(creases)).toBeCloseTo(3596, 2);
        expect(validateParams(box())).toEqual([]);
        expect(result.bleedPath.startsWith('M')).toBe(true);
    });

    it('cuts and creases where the file does', () => {
        const outline = [[200.5, 107], [200.5, 52], [252.5, 0], [450.5, 0], [502.5, 52], [502.5, 107], [556, 107], [608, 159], [608, 307.5], [501, 307.5], [501, 361], [703, 361], [703, 560], [0, 560], [0, 361], [202, 361], [202, 307.5], [95, 307.5], [95, 159], [147, 107]];
        outline.forEach((p, i) => {
            const [a, b] = [p, outline[(i + 1) % outline.length]];
            expect(on({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }, cut), `cut ${a} → ${b}`).toBe(true);
        });
        const lines = [[200.5, 52, 502.5, 52], [200.5, 105.5, 502.5, 105.5], [502.5, 107, 502.5, 307.5], [202, 307.5, 501, 307.5], [200.5, 107, 200.5, 307.5], [147, 107, 147, 307.5], [556, 107, 556, 307.5], [202, 359.5, 501, 359.5], [501, 361, 501, 560], [202, 361, 202, 560], [551.5, 361, 551.5, 560], [151.5, 361, 151.5, 560], [603.5, 361, 603.5, 560], [50.5, 361, 50.5, 560], [99.5, 361, 99.5, 560], [652.5, 361, 652.5, 560]];
        for (const [x1, y1, x2, y2] of lines) expect(on({ x: (x1 + x2) / 2, y: (y1 + y2) / 2 }, creases), `crease ${x1},${y1} → ${x2},${y2}`).toBe(true);
    });

    it.each([box(), box({ length: 200, width: 120, depth: 40, thickness: 1.2 }), box({ length: 400, width: 300, depth: 80, thickness: 2 })])('folds round its base: tubes inside the ends, the tuck under it', (params) => {
        const { length: L, width: W, depth: H, thickness: t } = params;
        const m = panelMatrices(buildFoldTree(insertTuckPanels(params)), 1);
        const at = (id: string, x: number, y: number) => toWorld({ x, y }).applyMatrix4(m.get(id)!);
        const X0 = 4 * H - 4 * t;
        const yBase = 3 * H + t + W;
        expect(at('lid', X0 + 10, 2 * H + t + 10).y).toBeCloseTo(H, 6);
        // The front reaches a board under the base, the tuck lies there going in.
        expect(at('front', X0 + 10, H).y).toBeCloseTo(-t, 6);
        expect(at('tuck', X0 + L / 2, 0).y).toBeCloseTo(-t, 6);
        expect(at('tuck', X0 + L / 2, 0).z).toBeLessThan(yBase + W - t);
        // The tube: its top a board under the lid, its foot a board over the base, back by the end.
        expect(at('end-left-top', X0 - (H - t) - H, yBase + 50).y).toBeCloseTo(H - t, 6);
        const foot = at('end-left-foot', 0, yBase + 50);
        expect(foot.y).toBeCloseTo(t, 6);
        expect(-foot.x).toBeCloseTo(X0 + t, 6);
    });

    it('folds without one panel going through another', () => {
        expect(summariseClashes(foldClashes(insertTuckPanels(box()), 0.01))).toEqual([]);
    });
});
