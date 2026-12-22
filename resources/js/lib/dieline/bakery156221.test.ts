import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { bounds } from './geometry';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { bakeryProfile } from './styles/bakery156221';

const base: BoxParams = {
    construction: 'folding', style: 'hinged-lid-tray', options: { window: true }, unit: 'mm',
    length: 200, width: 150, depth: 51, thickness: .5, flapSizes: { standard: true },
};

// Live Pacdora Manufacture 156221. Width, height and selected red score
// landmarks in sheet coordinates, from each rendered blue cut path.
it.each([
    [.20, 409.8, 751.2, 350.3, 149.5, 551, 577, 726.7, 54.2],
    [.26, 409.3, 750.6, 350.09, 149.35, 550.68, 576.68, 726.27, 54.06],
    [.27, 409.3, 750.525, 350.055, 149.325, 550.635, 576.635, 726.215, 54.07],
    [.32, 409.4, 750, 349.88, 149.2, 550.36, 576.36, 725.84, 54.22],
    [.33, 409.4, 749.925, 349.845, 149.175, 550.315, 576.315, 725.785, 54.23],
    [.35, 409.4, 749.3, 349.3, 148.65, 549.75, 575.75, 725.2, 54.25],
    [.42, 409.5, 748.73, 349.16, 148.58, 549.49, 575.49, 724.82, 54.42],
    [.46, 409.6, 748.34, 349.08, 148.54, 549.32, 575.32, 724.56, 54.56],
    [.50, 409.6, 748.1, 349, 148.5, 549.2, 575.2, 724.4, 54.6],
    [.55, 409.7, 747.65, 348.9, 148.45, 549, 576, 724.1, 54.75],
])('156221 Manufacture window on %s mm', (thickness, width, height, rear, liner, front, band, platform, side) => {
    const sheet = generateDieline({ ...base, thickness });
    expect(sheet.overallSize).toEqual({ width, height });
    const edge = (id: string) => sheet.panels.find(p => p.id === id)!.hinge!.a;
    expect(edge('back').y).toBe(rear);
    expect(edge('lid-inner').y).toBe(liner);
    expect(edge('front-neck').y).toBe(front);
    expect(edge('front-platform').y).toBe(band);
    expect(edge('front-platform-back').y).toBe(platform);
    expect(edge('left-outer').x).toBe(side);
    const hole = bounds(sheet.panels.find(p => p.id === 'lid')!.holes!);
    expect(hole.width).toBeCloseTo(133, 3);
    expect(hole.height).toBeCloseTo(100, 3);
    if (thickness === .5) {
        expect(sheet.bleedPath).toContain('L-3 338');
        expect(sheet.bleedPath).toContain('L110.148 751.1');
        expect(sheet.bleedPath).toContain('L412.6 338');
    }
    const roots = buildFoldTree(sheet.panels);
    for (const progress of [0, .5, 1]) {
        const matrices = panelMatrices(roots, progress);
        expect(matrices.size).toBe(sheet.panels.length);
        for (const m of matrices.values()) expect(m.elements.every(Number.isFinite)).toBe(true);
    }
});

it('leaves alternate dimensions, custom settings and saved bakery drawings alone', () => {
    for (const patch of [{ width: 151 }, { flapSizes: undefined }, { flapSizes: { standard: true, wing: 30 } }, { thickness: 1.3 }]) {
        expect(bakeryProfile({ ...base, ...patch })).toBeUndefined();
    }
});
