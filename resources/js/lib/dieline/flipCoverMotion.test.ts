import { expect, it } from 'vitest';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline, newBoxParams } from './index';
import editor from './reference/flip-covers-151070-editor.json';

// 151070. Paired drawing inputs are the same as flipCoversSvgOverlay.test.ts.
// This is a local mid-surface check only. With the default 0.5 mm plane
// tolerance and 1% slider steps, a thin flap can skip across the entire rim.
const slug = 'custom-dimensions-flip-top-flip-covers';
const preset = newBoxParams(catalogueMeasurement(snapshot.products[slug] as BoxParams, slug)!.params);
const tolerance = { planeTol: .025, insideMargin: .1 };

for (const [stock, row] of Object.entries(editor)) {
    it('151070 ' + stock + ' seats the tuck inside the rim without piercing either dust flap', { timeout: 30000 }, () => {
        const params = drawingForMaterial({ ...preset, thickness: row.t }, stock);
        expect([params.length, params.width, params.depth, params.flipCoverSequence151070]).toEqual([302, 205.5, 52, true]);
        const { panels } = generateDieline(params);
        const tree = buildFoldTree(panels);
        const original = buildFoldTree(panels.map(panel => ({ ...panel, foldBiasCurve: undefined })));
        for (const progress of [0, .25, .5, .75, .95, 1]) {
            expect(panelMatrices(tree, progress)).toEqual(panelMatrices(original, progress));
        }
        expect(summariseClashes(foldClashes(panels, .002, tolerance))).toEqual([]);
    });
}

it('keeps the measured insertion correction off drawings without the catalogue sequence marker', () => {
    const saved = drawingForMaterial({ ...preset, thickness: .2, flipCoverSequence151070: undefined }, 'art-200g');
    const { panels } = generateDieline(saved);
    expect(panels.every(p => p.foldBiasCurve === undefined)).toBe(true);
    expect(panels.find(p => p.id === 'tuck')?.foldFollow).toBe('tuck');
    expect(panels.find(p => p.id === 'front')?.foldStage).toEqual([.26, .5]);
});

it('lets short front wings turn in before the front wall on the generic 120 × 80 × 40 drawing', () => {
    const { panels } = generateDieline({
        style: 'flip-cover-151070', construction: 'folding', unit: 'mm', length: 120, width: 80, depth: 40, thickness: .4,
    });
    expect(panels.every(p => !p.foldBiasCurve)).toBe(true);
    expect(summariseClashes(foldClashes(panels, .002, tolerance))).toEqual([]);
});
