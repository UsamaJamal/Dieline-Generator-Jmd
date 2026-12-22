import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import demo from '@/fixtures/dielines/hexagon-112730-pose-20261221.json';
import type { BoxParams } from '@/types/design';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline } from './index';
import { buildFoldTree, panelMatrices } from '../three/foldTree';

// Pacdora 112730, public demo 2026-12-21. Mode unreported. The catalogue
// dimension H is the visible width control of this two-parameter generator.
it('compares the hexagonal tuck variation at the demo dimensions and 0.5 mm depth', () => {
    const slug = 'custom-dimensions-tuck-end-hexagon';
    const preset = catalogueMeasurement(added[slug] as BoxParams, slug)!.params;
    const sheet = generateDieline(drawingForMaterial({ ...preset,
        length: 60.6, width: 161.6, depth: 60.6, thickness: .5 }, 'white-350g'));
    expect(sheet.overallSize).toEqual({ width: 376.1, height: 371.525 });
    const roots = buildFoldTree(sheet.panels);
    expect(roots).toHaveLength(1);
    const closed = panelMatrices(roots, 1);
    expect(closed.size).toBe(19);
    for (const [id, { mesh, normal }] of Object.entries(demo)) {
        const actual = new Vector3(0, 1, 0).transformDirection(closed.get(id)!);
        const difference = actual.angleTo(new Vector3().fromArray(normal)) * 180 / Math.PI;
        expect(difference, mesh).toBeLessThan(mesh === 'HL' ? .00001 : 1);
    }
});
