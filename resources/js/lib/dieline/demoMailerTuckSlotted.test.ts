import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import type { BoxParams, DielineResult } from '@/types/design';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import demo from '@/fixtures/dielines/demo-fold-mailer-tuck-slotted-20261221.json';
import { generateDieline } from './index';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { freshEditorProductSource, measuredMailerEditorInputs, measuredMailerEditorSheet } from './mailer150010Proof';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { bounds } from './geometry';

const fresh = (slug: 'half-slotted' | 'gift-tuck-end-box') => {
    const selected = catalogueMeasurement(added[slug] as BoxParams, slug)!;
    return drawingForMaterial(selected.params, selected.material);
};
const hsc = { ...fresh('half-slotted'), length: 434, width: 214, depth: 274 };
const gift = { ...fresh('gift-tuck-end-box'), length: 120.6, width: 60.6, depth: 161.6, flapSizes: { standard: true, glue: 16, tuck: 15 } };

function checkPose(id: keyof typeof demo, result: DielineResult) {
    const reference = demo[id];
    expect(result.overallSize).toEqual({ width: reference.sheet[0], height: reference.sheet[1] });
    expect(result.panels.map(p => p.id).sort()).toEqual(Object.keys(reference.faces).sort());
    const roots = buildFoldTree(result.panels);
    expect(roots).toHaveLength(1);
    for (const progress of [0, 0.5, 1]) {
        const matrices = panelMatrices(roots, progress);
        for (const [name, ref] of Object.entries(reference.faces)) {
            const matrix = matrices.get(name)!;
            expect(matrix.elements.every(Number.isFinite)).toBe(true);
            if (progress === 1) {
                const n = new Vector3(0, 1, 0).transformDirection(matrix);
                expect(n.angleTo(new Vector3().fromArray(ref.normal)) * 180 / Math.PI, ref.mesh).toBeLessThan(.8);
            }
        }
    }
}

it('150010 E-flute keeps the measured Manufacture sheet and 18 moving panel directions', () => {
    const params: BoxParams = { style: 'mailer', construction: 'corrugated', unit: 'mm', length: 315, width: 202, depth: 62, thickness: 1.5 };
    const source = freshEditorProductSource(params, 'mailer-box', 'mailer-box');
    const stock = 'corrugated-e';
    Object.assign(params, measuredMailerEditorInputs(source, stock, 'manufacture'));
    const measured = measuredMailerEditorSheet(source, stock, generateDieline(params));
    expect(measured?.mode).toBe('manufacture');
    checkPose('150010', measured!.sheet);
});

it('201010 B-flute at the public sample size has 107 mm long-wall flaps and 109 mm side flaps', () => {
    const result = generateDieline(hsc);
    checkPose('201010', result);
    const flap = (id: string) => bounds([result.panels.find(p => p.id === id)!.polygon]);
    expect(flap('bottom-front')).toMatchObject({ width: 431, height: 107, minX: 694.5 });
    expect(flap('bottom-side-1')).toMatchObject({ width: 214, height: 109, minY: 272 });
    expect(result.creasePaths).toHaveLength(8);
    expect(result.panels.some(p => p.id.startsWith('top-'))).toBe(false);
});

it('102610 White 350 uses the measured wall widths and four 89.8° dust flaps', () => {
    const result = generateDieline(gift);
    checkPose('102610', result);
    const face = (id: string) => bounds([result.panels.find(p => p.id === id)!.polygon]);
    expect(face('front')).toMatchObject({ minX: 197.2, minY: 74.35 });
    expect(face('side-2').width).toBeCloseTo(60.1, 4);
    expect(face('top-dust-1').height).toBeCloseTo(38, 4);
    expect(result.creasePaths).toHaveLength(12);
    for (const p of [gift, fresh('gift-tuck-end-box')]) {
        const dust = generateDieline(p).panels.filter(q => q.id.includes('-dust-'));
        expect(dust.map(q => q.foldAngle)).toEqual([89.8,89.8,89.8,89.8]);
    }
});

it('preserves saved geometry and manual settings, including at equal custom thickness', () => {
    const plainGift = { ...gift, giftTuck102610: undefined };
    const plainHsc = { ...hsc, halfSlotted201010: undefined };
    expect(generateDieline(drawingForMaterial(hsc, 'corrugated-custom'))).toEqual(generateDieline(plainHsc));
    expect(generateDieline(drawingForMaterial(gift, 'white-custom'))).toEqual(generateDieline(plainGift));
    const changed = { ...gift, flapSizes: { ...gift.flapSizes, glue: 18 } };
    expect(generateDieline(changed)).toEqual(generateDieline({ ...changed, giftTuck102610: undefined }));
    const initial = fresh('gift-tuck-end-box');
    expect(generateDieline(initial).cutPath).toEqual(generateDieline({ ...initial, giftTuck102610: undefined }).cutPath);
    const legacyCarton = added['half-slotted'] as BoxParams;
    expect(generateDieline(drawingForMaterial(legacyCarton, 'corrugated-b'))).toEqual(generateDieline(legacyCarton));
    const current = generateDieline(fresh('half-slotted'));
    expect(current.overallSize).toEqual({ width: 1044, height: 251 });
    expect(current.dxfBleed).toBe(true);
    expect(current.bleed).toBe(5);
});
