import { expect, it } from 'vitest';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { catalogueMeasurement } from './catalogueMeasurements';
import { bounds, generateDieline } from './index';
import { autoLock105014 } from './styles/autoLock105014';

// Live Pacdora 105014 at 120.6 × 60.6 × 161.6 mm, Manufacture, 2026-12-21.
// Stock, t, sheet W/H, H and F top, HT1 shoulder, HB left, FT2 bottom,
// rightmost slot X, slot top Y, corner inset (quadratic control).
const readings = [
    ['white-210g', 0.27, 377.9, 285.1, 75.2, 75.47, 14.6, 16.4899, 95.2, 88.435, 14.6, .1],
    ['white-250g', 0.35, 377.9, 285, 75.1, 75.45, 14.5, 16.4899, 95.1, 88.475, 14.5, .1],
    ['white-300g', 0.42, 377.9, 284.85, 74.95, 75.37, 14.35, 16.4899, 94.95, 88.51, 14.35, .2],
    ['white-350g', 0.5, 377.9, 284.75, 74.85, 75.35, 14.25, 16.45826, 94.85, 88.55, 14.25, .2],
    ['white-400g', 0.55, 377.9, 284.95, 75.05, 75.6, 14.45, 16.45826, 94.9, 88.8, 13.4, .4],
    ['kraft-190g', 0.26, 377.9, 285.1, 75.2, 75.46, 14.6, 16.4899, 95.2, 88.43, 14.6, .1],
    ['kraft-250g', 0.33, 377.9, 285, 75.1, 75.43, 14.5, 16.4899, 95.1, 88.465, 14.5, .1],
    ['kraft-350g', 0.46, 377.9, 284.8, 74.9, 75.36, 14.3, 16.45826, 94.9, 88.53, 14.3, .2],
    ['art-200g', 0.2, 377.9, 285.2, 75.3, 75.5, 14.7, 16.4899, 95.3, 88.4, 14.7, .1],
    ['art-350g', 0.32, 377.9, 285, 75.1, 75.42, 14.5, 16.4899, 95.1, 88.46, 14.5, .1],
    ['corrugated-n', 1, 377.4, 284.5, 74.6, 75.6, 14, 16.4, 94.6, 88.8, 12.5, .6],
    ['corrugated-f', 1.2, 377.4, 284.3, 74.4, 75.6, 13.8, 16.3, 94.6, 88.8, 12.1, .7],
    ['corrugated-e', 1.5, 377.4, 284, 74.1, 75.6, 13.5, 16.86603, 93.6, 88.8, 11.5, .9],
    ['corrugated-b', 3, 377.4, 282.5, 72.6, 74.6, 12, 17.73205, 90.6, 89.05, 8.5, 1.6],
] as const;

const input: BoxParams = {
    style: 'reverse-tuck', construction: 'folding', unit: 'mm', options: { bottom: 'auto-lock' },
    length: 120.6, width: 60.6, depth: 161.6, thickness: .4,
};
const fresh = catalogueMeasurement(input, 'auto-lock-bottom-box')!.params;

it.for(readings)('105014 %s Manufacture sheet and lock coordinates', ([stock, t, width, height, back, front, shoulder, gap, root, slotX, slotY, radius]) => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh }, material: 'white-350g' });
    store.setMaterial(stock, t);
    const { source, material } = useEditorStore.getState().design;
    expect(material).toBe(stock);
    if (source.kind !== 'parametric') throw Error('Expected a parametric auto lock');
    expect(source.params).toMatchObject({ ...fresh, thickness: t });
    const sheet = generateDieline(source.params);
    const panel = (id: string) => sheet.panels.find(p => p.id === id)!;
    const box = (id: string) => bounds([panel(id).polygon]);
    expect(sheet.overallSize).toEqual({ width, height });
    expect(box('back').minY).toBeCloseTo(back, 5);
    expect(box('back').height).toBeCloseTo(161.6, 5);
    expect(box('front').minY).toBeCloseTo(front, 5);
    expect(box('front-lock-tab').width).toBeCloseTo(24, 5);
    expect(box('front-lock-tab').height).toBeCloseTo(20, 5);
    expect(box('front-lock-base').maxY).toBeCloseTo(root, 5);
    // The sheet uses a 0.001 mm coordinate grid. HB was read to five decimals.
    expect(Math.abs(panel('bottom-back').hinge!.a.x - gap)).toBeLessThan(.00051);
    const tuck = panel('top-tuck');
    for (const [x, y] of [[16 + t, shoulder], [slotX, slotY + radius], [slotX - radius, slotY], [slotX - radius, 15]]) {
        expect(tuck.polygon.some(q => Math.hypot(q.x - x, q.y - y) < .00051), 'HT1 ' + x + ',' + y).toBe(true);
    }
    expect(tuck.creases?.[0].a.x).toBeCloseTo(slotX - radius, 5);
    expect(tuck.hinge!.b.x).toBeCloseTo(152.6 - slotX + radius, 5);
    expect(sheet.cutPath).not.toMatch(/NaN|Infinity/);
    const tree = buildFoldTree(sheet.panels);
    for (const fold of [0, .5, 1]) {
        const matrices = panelMatrices(tree, fold);
        expect([...matrices.values()].every(m => m.elements.every(Number.isFinite))).toBe(true);
    }
});

it('retains the archived 0.4 mm drawing and excludes custom flaps and older saved profiles', () => {
    expect(generateDieline({ ...fresh, thickness: .4 }).cutPath).toBe(generateDieline(input).cutPath);
    expect(autoLock105014({ ...input, thickness: .5 })).toBeUndefined();
    expect(autoLock105014({ ...fresh, width: 61 })).toBeUndefined();
    expect(autoLock105014({ ...fresh, flapSizes: { tuck: 14 } })).toBeUndefined();
    expect(autoLock105014({ ...fresh, options: { bottom: 'auto-lock', window: true } })).toBeUndefined();
});
