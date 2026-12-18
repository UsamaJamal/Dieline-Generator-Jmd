import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { generateDieline, validateParams } from './index';
import { insertDividerPanels } from './styles/insert-divider';

/** Pacdora's one-piece insert / divider 311050 in the size of its file: 2.0472 × 1.2598 × 1.6142 in, E-flute. */
const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'insert-divider', length: 52, width: 32, depth: 41, thickness: 1.5, unit: 'mm', construction: 'folding', ...over });

describe('one-piece insert / divider vs Pacdora 311050', () => {
    const result = generateDieline(box());

    it('has the file sheet, cut, creases and bleed', () => {
        expect(result.overallSize).toEqual({ width: 136, height: 114 });
        // The outline and the W × W hole in the middle.
        expect(result.cutPath).toBe('M84 73 L52 73 L52 41 L84 41 Z M136 114 L136 0 L0 0 L0 114 Z');
        const creases = result.creasePaths.map((d) => d.match(/[\d.]+/g)!.map(Number)).map(([x1, y1, x2, y2]) => [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)].join(' '));
        expect(creases.sort()).toEqual(['0 41 52 41', '0 73 52 73', '52 0 52 41', '52 73 52 114', '84 0 84 41', '84 41 136 41', '84 73 136 73', '84 73 84 114'].sort());
        // 5 mm round the outside, the hole left printed over.
        expect(result.bleedPath).toBe('M141 -5 L141 119 L-5 119 L-5 -5 Z');
    });

    it('is sized crease to crease', () => {
        expect(result.sizes?.knife).toEqual({ length: 52, width: 32, depth: 41 });
        expect(validateParams(box())).toEqual([]);
    });

    it.each([box(), box({ length: 120, width: 60, depth: 50 }), box({ length: 30, width: 80, depth: 100, thickness: 0.5 })])('closes its ring of panels: the lower top meets the upper far wall', (params) => {
        const panels = insertDividerPanels(params);
        const m = panelMatrices(buildFoldTree(panels), 1);
        const top = panels.find((p) => p.id === 'top')!.creases![0];
        for (const q of [top.a, top.b]) {
            const a = toWorld(q).applyMatrix4(m.get('top')!);
            const b = toWorld(q).applyMatrix4(m.get('upper-wall-2')!);
            expect(a.distanceTo(b)).toBeLessThan(1e-6);
        }
        // The two cells side by side, one above the floor and one below it.
        const up = toWorld({ x: 0, y: 0 }).applyMatrix4(m.get('upper-wall')!);
        const down = toWorld({ x: 0, y: 2 * params.depth + params.width }).applyMatrix4(m.get('lower-wall')!);
        expect(up.y).toBeCloseTo(params.depth, 6);
        expect(down.y).toBeCloseTo(-params.depth, 6);
    });

    it('folds without one panel going through another', () => {
        for (const params of [box(), box({ length: 120, width: 60, depth: 50, thickness: 5 })]) {
            expect(summariseClashes(foldClashes(insertDividerPanels(params), 0.01))).toEqual([]);
        }
    });
});
