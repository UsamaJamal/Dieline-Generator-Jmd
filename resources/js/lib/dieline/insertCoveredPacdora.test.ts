import { describe, expect, it } from 'vitest';
import type { BoxParams, Pt } from '../../types/design';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { generateDieline, validateParams } from './index';
import { insertCoveredPanels } from './styles/insert-covered';

/** Pacdora's full-covered insert / divider 310270 in the size of its file: 11.8898 × 7.9528 × 2.4409 in, E-flute. */
const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'insert-covered', length: 302, width: 202, depth: 62, thickness: 1.5, unit: 'mm', construction: 'folding', ...over });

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

describe('full-covered insert / divider vs Pacdora 310270', () => {
    const result = generateDieline(box());
    const cut = segments(result.cutPath);
    const creases = result.creasePaths.flatMap(segments);

    it('has the file sheet and the length of its cut and creases', () => {
        expect(result.overallSize).toEqual({ width: 542.5, height: 528 });
        expect(length(cut)).toBeCloseTo(3325.49, 2);
        expect(length(creases)).toBeCloseTo(3846, 2);
        expect(validateParams(box())).toEqual([]);
        expect(result.sizes?.knife).toEqual({ length: 302, width: 202, depth: 62 });
    });

    it('cuts and creases where the file does', () => {
        // The outline's corners round the left half (the right is its mirror), the tabs and the slots.
        const outline = [[0, 528], [0, 428.5], [116.25, 428.5], [120.25, 427], [120.25, 365], [116.25, 363.5], [35, 363.5], [35, 324], [31.25, 322.5], [31.25, 285.5], [35, 284], [35, 244], [31.25, 242.5], [31.25, 205.5], [35, 204], [35, 164.5], [116.25, 164.5], [120.25, 163], [120.25, 101], [116.25, 99.5], [0, 99.5], [0, 0]];
        const slots = [[85.25, 468], [89.25, 468], [89.25, 508], [85.25, 508], [453.25, 20], [457.25, 20], [457.25, 60], [453.25, 60]];
        for (const [x, y] of [...outline, ...outline.map(([x, y]) => [542.5 - x, y]), ...slots]) expect(on({ x, y }, cut), `cut at ${x}, ${y}`).toBe(true);
        for (const x of [29.5, 85.25, 116.25, 120.25]) expect(on({ x, y: 10 }, creases), `crease at ${x}`).toBe(true);
        for (const x of [86.75, 116.25, 120.25]) expect(on({ x, y: 300 }, creases), `crease at ${x}`).toBe(true);
        for (const y of [101, 163, 365, 427]) expect(on({ x: 271, y }, creases), `crease at y ${y}`).toBe(true);
        // No crease along a slot.
        expect(on({ x: 85.25, y: 40 }, creases)).toBe(false);
        expect(result.bleedPath.startsWith('M547.5 -5 ')).toBe(true);
    });

    it.each([box(), box({ length: 200, width: 120, depth: 40, thickness: 1.2 }), box({ length: 400, width: 300, depth: 100, thickness: 2 })])('folds into a covered block with tubes at the ends', (params) => {
        const { width: W, depth: H, thickness: t } = params;
        const panels = insertCoveredPanels(params);
        const m = panelMatrices(buildFoldTree(panels), 1);
        const at = (id: string, x: number, y: number) => toWorld({ x, y }).applyMatrix4(m.get(id)!);
        const G = 2 * H - 2.5 * t;
        // The covers lie on top and meet in the middle.
        expect(at('cover-1', G, 0).y).toBeCloseTo(H, 6);
        expect(at('cover-1', G, 0).z).toBeCloseTo(at('cover-2', G, 2 * (W / 2 + H) + W).z, 6);
        // The tube's foot rests a board and a half over the base, a board in from the end.
        const foot = at('cover-1-left-foot', 0, 0);
        expect(foot.y).toBeCloseTo(1.5 * t, 6);
        expect(-foot.x).toBeCloseTo(G + t, 6);
        // The end wall stands a board inside the tube's inner wall, its tabs up through the slots.
        const tip = at('end-left-wall', G - 4 - (H / 2 - t) - (H - 8 - 1.5 * t) - 2.5 * t, W / 2 + H + 50);
        expect(tip.y).toBeCloseTo(H - 4 + t, 6);
        expect(-tip.x).toBeCloseTo(G + H / 2 - t, 6);
    });

    it('folds without one panel going through another, but for the end pieces going in last', () => {
        // On Pacdora too the end pieces swing up and in through the closed tube over the slider's last fifth.
        const clashes = foldClashes(insertCoveredPanels(box()), 0.01).filter((c) => !(/^end-/.test(c.a) || /^end-/.test(c.b)) || c.progress < 0.8);
        expect(summariseClashes(clashes)).toEqual([]);
    });
});
