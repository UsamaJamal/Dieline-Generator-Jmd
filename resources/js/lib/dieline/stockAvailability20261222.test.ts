import { expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { registerMaterials, thicknessRange, type RegisteredMaterial } from '../three/materials';
import { catalogueMeasurement } from './catalogueMeasurements';

registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const products = { ...earlier, ...added };
const active = (p: BoxParams) => pickerMaterialGroups(p).flatMap(g => g.items).filter(m => !m.disabled).map(m => m.value).sort();

// Public Manufacture selectors at the catalogue inputs, 22 December 2026.
// An enabled option alone is not a verified knife or bleed measurement.
const paper = [
    'white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom',
    'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom',
];
for (const [slug, id, codes] of [
    ['body-lotion-box', 10001029, 'n f e custom'],
    ['self-lock-tray', 120036, 'n f e b c be custom'],
    ['five-panel-folder', 151011, 'n f e b c be custom'],
    ['octagon-flip-top', 158080, 'n f e b custom'],
    ['display-box', 171002, 'n f e b c be a custom'],
    ['box-insert', 310016, 'n f e b c be custom'],
    ['half-slotted', 201010, 'n f e b custom'],
    ['full-overlap', 200030, 'n f e b c be a bb bc ab ac aa bcb custom'],
    ['shipping-box', 200010, 'n f e b c be a bb bc ab ac aa bcb custom'],
    ['four-corner-tray', 120100, 'n f e b c be custom'],
    ['gift-sleeve-box', 128022, 'n f e b c be custom'],
    ['inserts-dividers', 310260, 'n f e b c be a custom'],
    ['custom-dimensions-tuck-end-folding-inserts', 310190, 'n f e b c be a bb bc ab ac aa bcb bac baa aca aaa custom'],
] as const) {
    it(id + ' offers the observed stock menu at the fresh Manufacture size', () => {
        const seed = products[slug] as BoxParams;
        const p = catalogueMeasurement(seed, slug)!.params;
        expect(active(p)).toEqual([...paper, ...codes.split(' ').map(x => 'corrugated-' + x)].sort());
        if (id === 200010 || id === 200030) {
            expect(thicknessRange(p, 'corrugated-aa')).toEqual({ min: 9, max: 10, fixed: false });
            expect(thicknessRange(p, 'corrugated-bcb')).toEqual({ min: 10, max: 10, fixed: true });
            expect(thicknessRange(p, 'corrugated-custom')?.max).toBe(10);
            expect(active(seed)).not.toContain('corrugated-bcb');
            expect(active({ ...p, depth: 151 })).not.toContain('corrugated-bcb');
        }
        if (id === 158080) {
            expect(active(seed)).toEqual(['corrugated-e']);
            expect(active({ ...p, unit: 'in', length: 9.8425, width: 9.8425, depth: 1.9685 })).toEqual(active(p));
        }
        if (id === 310016) {
            expect(thicknessRange(p, 'corrugated-custom')?.max).toBe(4);
            expect(active(seed)).toContain('corrugated-a');
        }
        if (id === 201010) {
            expect(thicknessRange(p, 'corrugated-custom')?.max).toBe(3);
            expect(active(seed)).toContain('corrugated-c');
            expect(active({ ...p, depth: 151 })).toContain('corrugated-c');
        }
        if ([120100, 151011, 120036].includes(id)) {
            expect(thicknessRange(p, 'corrugated-custom')?.max).toBe(4);
            expect(thicknessRange(p, 'corrugated-be')?.max).toBe(4);
            expect(active(seed)).toContain('corrugated-a');
            expect(active({ ...p, length: 181 })).toContain('corrugated-a');
        }
        if (id === 310190) {
            for (const [i, code] of ['aa', 'bcb', 'bac', 'baa', 'aca', 'aaa'].entries()) {
                expect(thicknessRange(p, 'corrugated-' + code)).toEqual({ min: 9 + i, max: 10 + i, fixed: false });
            }
            expect(active(seed)).not.toContain('corrugated-aaa');
            expect(active({ ...p, length: 303 })).not.toContain('corrugated-aaa');
        }
        if (id === 10001029 || id === 310260) {
            expect(active(seed)).toContain('kraft-120g');
            expect(active({ ...p, length: p.length + 1 })).toContain('kraft-120g');
        }
    });
}
