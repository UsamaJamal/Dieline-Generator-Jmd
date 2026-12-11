import { expect, it } from 'vitest';
import { generateDieline } from './index';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';

it.each([[115, 115, 85], [103, 107, 73], [180, 140, 100]])('folds Q outside the lid at %s x %s x %s', (length, width, depth) => {
    const result = generateDieline({ style: 'burger', length, width, depth, thickness: 0.4, unit: 'mm', construction: 'folding' });
    const front = result.panels.find((panel) => panel.id === 'front')!;
    const matrices = panelMatrices(buildFoldTree(result.panels), 1);
    const point = toWorld({ x: (front.hinge!.a.x + front.hinge!.b.x) / 2, y: Math.max(...front.polygon.map((p) => p.y)) });
    point.applyMatrix4(matrices.get('front')!).applyMatrix4(matrices.get('lid-front')!.clone().invert());
    expect(point.y).toBeLessThan(-0.4);
});
