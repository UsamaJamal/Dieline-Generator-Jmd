import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateSquarePerfume36018008, SQUARE_PERFUME_36018008 } from './styles/square-perfume-36018008';

// Pacdora 36018008: 230x220x60, rigid t2 (0.5-5), 8 pieces,
// inner 221.4x211.4x156, outer 230.3x220.3x160.3. DXF segment-exact
// at default (379 entities, see reference/fixture-36018008.json).
const params = {
    style: 'rigid-lid-base', construction: 'rigid',
    length: 230, width: 220, depth: 60, thickness: 2, unit: 'mm',
    squarePerfume36018008: true,
} as unknown as BoxParams;

it('defaults and thickness range match Pacdora', () => {
    expect(SQUARE_PERFUME_36018008.defaults).toEqual({ length: 230, width: 220, depth: 60, thickness: 2 });
    expect(SQUARE_PERFUME_36018008.thicknessRange).toEqual({ min: 0.5, max: 5 });
    expect(SQUARE_PERFUME_36018008.parts).toHaveLength(8);
});

it('generates a dieline at default', () => {
    const r = generateSquarePerfume36018008(params);
    expect(r).toBeTruthy();
    expect(r.panels.length).toBeGreaterThan(0);
});
