import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import originals from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import type { BoxParams } from '@/types/design';
import { generateDieline, newBoxParams } from '../dieline';
import { catalogueMeasurement, drawingForMaterial } from '../dieline/catalogueMeasurements';
import { buildAssembly } from './assembly';
import { foldShape, foldedBounds } from './foldShape';
import { coincidentPanels, panelLayers } from './layers';

function drawing(slug: 'sleeve' | 'pillow-box') {
    const seed = originals[slug] as BoxParams;
    const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
    const params = drawingForMaterial(fresh, 'white-250g');
    expect(generateDieline(seed).previewTemplate).toBeUndefined();
    return generateDieline(params);
}

it('240012 holds both notches at the upper opening and keeps the glue inside', { timeout: 30000 }, () => {
    const sheet = drawing('sleeve');
    expect(sheet.previewTemplate).toBe(240012);
    for (const p of [0, .5, 1]) {
        const [piece] = buildAssembly('sleeve', sheet, p, .35);
        const shape = foldShape(sheet.panels, p);
        const size = foldedBounds(sheet.panels, p, piece.orientation).getSize(new Vector3());
        expect(size.y).toBeCloseTo(105, 5);
        if (p === 0) expect(size.x).toBeCloseTo(157, 5);
        if (p === 1) {
            expect(size.x).toBeCloseTo(55, 5);
            expect(size.z).toBeCloseTo(20, 5);
        }
        for (const id of ['top', 'bottom']) {
            const face = sheet.panels.find(q => q.id === id)!;
            const heights = face.polygon.map(q => shape.place(id, q).point.applyQuaternion(piece.orientation).y);
            expect(Math.max(...heights) - heights[0]).toBeCloseTo(0, 5);
            expect(Math.max(...heights) - heights[46]).toBeCloseTo(8, 5);
        }
    }
    const layers = panelLayers(sheet.panels);
    expect(layers.get('glue')).toBe(1);
    for (const t of [.2, .26, .27, .32, .33, .35, .42, .46, .5]) {
        const offsets = new Map([...layers].map(([key, n]) => [key, n * t]));
        expect(coincidentPanels(sheet.panels, 1, offsets)).toEqual([]);
    }
});

it('187000 folds the notched flaps underneath the front pair without detaching a curved score', { timeout: 30000 }, () => {
    const sheet = drawing('pillow-box');
    expect(sheet.previewTemplate).toBe(187000);
    const ends = sheet.panels.filter(q => q.hingePath);
    expect(ends.length).toBe(8);
    for (const f of [0, .5, .8, .9, 1]) {
        const [piece] = buildAssembly('pillow', sheet, f, .35);
        const size = foldedBounds(sheet.panels, f, piece.orientation).getSize(new Vector3());
        expect(size.x).toBeGreaterThan(159.99);
        if (f === 0) expect(size.z).toBeCloseTo(218, 3);
        if (f === 1) {
            expect(size.y).toBeCloseTo(40, 3);
            expect(size.x).toBeCloseTo(160, 3);
        }
        const model = foldShape(sheet.panels, f);
        for (const flap of ends) {
            expect(flap.stackLayer ?? 0).toBe(flap.id.startsWith('back') ? 1 : 0);
            for (const q of flap.hingePath!) {
                const distance = model.place(flap.id, q).point.distanceTo(model.place(flap.parentId!, q).point);
                expect(distance, flap.id + ' at ' + f).toBeLessThan(.02);
            }
        }
    }
});
