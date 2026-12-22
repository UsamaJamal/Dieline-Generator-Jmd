import { it, expect } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { bounds } from './geometry';

const base: BoxParams = { style: 'cord-gable', length: 70, width: 50, depth: 60,
    unit: 'mm', construction: 'folding', thickness: .5, flapSizes: { standard: true } };

// 112047 Manufacture SVG, 21 Dec 2026. Caliper, sheet width, gable y,
// tongue right x, bottom score start x, wall score end y.
it.each([
    [.2, 252.5, 23, 179.9, 13.4, 113.3],
    [.26, 252.5, 23, 179.87, 13.4, 113.3],
    [.27, 252.5, 23, 179.865, 13.4, 113.3],
    [.32, 252.5, 23, 179.84, 13.4, 113.3],
    [.33, 252.5, 23, 179.835, 13.4, 113.3],
    [.35, 252.5, 23, 179.825, 13.4, 113.3],
    [.42, 252.5, 23.5, 179.79, 13.4, 113.3],
    [.46, 252.5, 23.5, 179.77, 13.4, 113.3],
    [.5, 252.5, 23.5, 179.75, 13.4, 113.3],
    [.55, 252.5, 23.5, 179.5, 13.4, 113.3],
    [1, 252, 24.5, 179.5, 13.4, 113.3],
    [1.2, 252, 25, 179.5, 13.4, 113.3],
    [1.5, 252, 25.5, 179.5, 13.714143, 113.2],
    [3, 252, 28.5, 179, 14.519868, 112.8],
])('112047 checks fixed Manufacture grade at %s mm', (thickness, width, peak, tongue, start, end) => {
    const d = generateDieline({ ...base, thickness });
    const face = (id: string) => d.panels.find(p => p.id === id)!;
    expect(d.overallSize).toEqual({ width, height: 152.5 });
    expect(face('side-2-wing-a').hinge!.b).toEqual({ x: 228, y: peak });
    expect(face('bottom-back').hinge!.a.x).toBeCloseTo(start, 3);
    expect(face('side-2').hinge!.b.y).toBe(end);
    expect(bounds([face('bottom-front-tab').polygon]).maxX).toBe(tongue);
    expect(d.bleed).toBe(thickness >= 1 ? 5 : 3);
    expect(d.panels.flatMap(p => p.holes ?? [])).toHaveLength(4);
    const tree = buildFoldTree(d.panels);
    for (const u of [0, .5, 1]) {
        const matrices = panelMatrices(tree,u);
        expect(matrices.size).toBe(d.panels.length);
        for (const matrix of matrices.values()) expect(matrix.elements.every(Number.isFinite)).toBe(true);
    }
});
