import { expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateDieline } from './index';
import readings from './reference/range/110081.json';
import { checkRange } from './rangeCheck';

checkRange('Pacdora 110081', readings);

it.each(readings.rows.map((r) => [r.size.join(' × '), r] as const))('110081 at %s mm: the heart and the slot stand where Pacdora has them', (_, row) => {
    const [length, width, depth] = row.size;
    const { panels } = generateDieline({ ...readings.params, length, width, depth } as BoxParams);
    const crease = panels.find((p) => p.id === 'heart-1')!.hinge!;
    const slot = panels.find((p) => p.id === 'lid')!.holes![0];
    const [xs, ys] = [slot.map((p) => p.x), slot.map((p) => p.y)];
    const drawn = [crease.a.x, Math.min(crease.a.y, crease.b.y), Math.abs(crease.b.y - crease.a.y), Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
    [row.heart[0], row.heart[1], row.heart[3], ...row.slot].forEach((v, i) => expect.soft(Math.abs(drawn[i] - v), ['heart x', 'heart y', 'heart length', 'slot x', 'slot y', 'slot width', 'slot length'][i]).toBeLessThan(0.02));
});
