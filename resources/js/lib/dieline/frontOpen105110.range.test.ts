import { expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline } from './index';
import readings from './reference/range/105110.json';
import { checkRange } from './rangeCheck';

checkRange('Pacdora 105110', readings);

it.each(readings.rows.map((r) => [r.size.join(' × '), r] as const))('105110 at %s mm: the lid leans as on Pacdora', (_, row) => {
    const [length, width, depth] = row.size;
    const { panels } = generateDieline({ ...readings.params, length, width, depth } as BoxParams);
    const [lid, tuck] = ['top-lid', 'top-tuck'].map((id) => panels.find((p) => p.id === id)!.hinge!);
    const drawn = (['x', 'y'] as const).map((k) => Math.min(tuck.a[k], tuck.b[k]) - Math.min(lid.a[k], lid.b[k]));
    drawn.forEach((v, i) => expect.soft(Math.abs(v - row.tuck[i]), `tuck crease ${'xy'[i]}`).toBeLessThan(0.02));
});
