import { expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { MATERIAL_COLORS, clampThickness, materialGroupsFor, registerMaterials, thicknessRange } from './materials';

const box: BoxParams = {
    style: 'fefco-0409', construction: 'corrugated', unit: 'mm',
    length: 305, width: 202, depth: 62, thickness: 1.5,
};
const stockAt = (params: BoxParams, stock: string) => materialGroupsFor(params).flatMap(group => group.items).find(item => item.value === stock);

it('keeps observed fallback N and F defaults scoped to the measured dimensions', () => {
    registerMaterials([]);
    expect(stockAt(box, 'corrugated-n')?.thicknessMm).toBe(1);
    expect(stockAt(box, 'corrugated-f')?.thicknessMm).toBe(1.2);
    expect(stockAt({ ...box, length: 306 }, 'corrugated-n')?.thicknessMm).toBe(MATERIAL_COLORS['corrugated-n'].thicknessMm);
    expect(stockAt({ ...box, length: 306 }, 'corrugated-f')?.thicknessMm).toBe(MATERIAL_COLORS['corrugated-f'].thicknessMm);
});

it('does not override the active material-library F record', () => {
    const previous = { ...MATERIAL_COLORS['corrugated-f'], slug: 'corrugated-f' };
    try {
        registerMaterials([{ ...previous, thicknessMm: 1.1 }]);
        expect(stockAt(box, 'corrugated-f')?.thicknessMm).toBe(1.1);
    } finally {
        registerMaterials([previous]);
        registerMaterials([]);
    }
});

it('caps custom corrugated editing at 7 mm only for the measured tuple', () => {
    const stock = 'corrugated-custom';
    const range = thicknessRange(box, stock);
    expect(range).toEqual({ min: .8, max: 7, fixed: false });
    expect(clampThickness(5.56, range, stock)).toBe(5.56);
    expect(clampThickness(8, range, stock)).toBe(7);
    expect(thicknessRange({ ...box, length: 306 }, stock)).toEqual({ min: .8, max: 8, fixed: false });
});
