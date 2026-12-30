import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateSnapCover362110Dieline, clampDims362110, SNAP_COVER_362110 } from './styles/snap-cover-362110';

// Pacdora 362110: 113.5x113.5x258.5, rigid t2 (0.5-3 at default),
// 8 pieces, inner 109.5x109.5x254.5, outer 113.8x113.8x258.8,
// limits L>=41 W>=31 H>=41. DXF segment-exact at default
// (see reference/pacdora-362110.fixture.json).
const params = {
    style: 'rigid-tube', construction: 'rigid',
    length: 113.5, width: 113.5, depth: 258.5, thickness: 2, unit: 'mm',
    snapCover362110: true,
} as unknown as BoxParams;

it('defaults, limits and clamps match Pacdora', () => {
    expect(SNAP_COVER_362110.defaults).toEqual({ length: 113.5, width: 113.5, depth: 258.5, thickness: 2 });
    expect(clampDims362110(10, 10, 10)).toEqual({ length: 41, width: 31, depth: 41 });
});

it('generates a dieline at default', () => {
    const r = generateSnapCover362110Dieline(params);
    expect(r).toBeTruthy();
    expect(r.panels.length).toBeGreaterThan(0);
});
