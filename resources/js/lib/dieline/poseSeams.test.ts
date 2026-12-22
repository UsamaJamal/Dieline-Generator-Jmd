import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import type { BoxParams, Panel } from '@/types/design';
import { generateDieline } from './index';
import { drawingForMaterial } from './catalogueMeasurements';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';

const standard: BoxParams = { unit: 'mm', thickness: .5, construction: 'folding',
    style: 'polygon', length: 120.6, width: 120.6, depth: 161.6, options: { sides: 6 } };

const cases: { id: number; params: BoxParams; targets: string[]; delta: number[] }[] = [
    { id: 105014, params: { ...standard, style: 'reverse-tuck', width: 60.6, autoLock105014: true,
        options: { bottom: 'auto-lock' } }, targets: ['bottom-front-glue-tab', 'bottom-back-glue-tab'], delta: [0, 0, 1.8] },
    { id: 112700, params: standard, targets: ['glue'], delta: [0, 2.015769, 2.015769] },
    { id: 112730, params: { ...standard, style: 'hexagon-tuck-variation', options: undefined,
        length: 60.6, width: 161.6, depth: 60.6 }, targets: ['glue'], delta: [0, 2.836216, 2.836216] },
];

for (const { id, params, targets, delta } of cases) {
    it(id + ' only changes the named White 350 folds, keeping hinges attached and flat shapes identical', () => {
        const marked = { ...params, white350Pose: true };
        const baseline = generateDieline(params);
        const sheet = generateDieline(drawingForMaterial(marked, 'white-350g'));
        const restored = structuredClone(sheet);
        for (const panel of restored.panels) {
            if (!targets.includes(panel.id)) continue;
            if (id === 105014) delete panel.foldLink!.closedBiasDeg;
            else if (id === 112700) panel.foldBiasDeg = .4;
            else delete panel.foldBiasDeg;
        }
        expect(restored).toEqual(baseline);
        expect(generateDieline(drawingForMaterial(marked, 'custom'))).toEqual(baseline);
        for (const change of [{ length: params.length + 1 }, { thickness: .35 }]) {
            expect(generateDieline({ ...marked, ...change })).toEqual(generateDieline({ ...params, ...change }));
        }

        const tree = buildFoldTree(sheet.panels), original = buildFoldTree(baseline.panels);
        for (const [index, progress] of [0, .5, 1].entries()) {
            const matrices = panelMatrices(tree, progress), before = panelMatrices(original, progress);
            for (const panel of sheet.panels) {
                const m = matrices.get(panel.id)!, old = before.get(panel.id)!;
                if (!targets.includes(panel.id)) {
                    expect(m.elements).toEqual(old.elements);
                    continue;
                }
                const normal = new Vector3(0, 1, 0);
                const diff = normal.clone().transformDirection(m).angleTo(normal.transformDirection(old));
                expect(diff * 180 / Math.PI, panel.id + ' at ' + progress).toBeCloseTo(delta[index], 5);
                for (const point of [panel.hinge!.a, panel.hinge!.b]) {
                    const pivot = toWorld(point).applyMatrix4(matrices.get(panel.parentId!)!);
                    expect(toWorld(point).applyMatrix4(m).distanceTo(pivot)).toBeLessThan(1e-7);
                }
            }
        }
    });
}

// Raw hinge planes, before layer offsets and board extrusion.
function seamGap(panels: Panel[]) {
    const closed = panelMatrices(buildFoldTree(panels), 1);
    const wall = panels.find(q => q.id === 'wall-4')!, glue = panels.find(q => q.id === 'glue')!;
    const plane = toWorld(wall.polygon[0]).applyMatrix4(closed.get(wall.id)!);
    const normal = new Vector3(0, 1, 0).transformDirection(closed.get(wall.id)!);
    return Math.max(...glue.polygon.map(p =>
        Math.abs(toWorld(p).applyMatrix4(closed.get(glue.id)!).sub(plane).dot(normal))));
}

it('113010 keeps the seam against the last wall despite the public demo HL orientation', () => {
    const { panels } = generateDieline({ ...standard, options: { sides: 8 } });
    expect(seamGap(panels)).toBeLessThan(.113);
    const demo = panels.map(q => q.id === 'glue' ? { ...q, foldAngle: 89.8, foldBiasDeg: 0 } : q);
    expect(seamGap(demo)).toBeCloseTo(11.274, 3);
});
