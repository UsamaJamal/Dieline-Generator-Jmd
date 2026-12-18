import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';

const base: BoxParams = { style: 'reverse-tuck', length: 75, width: 75, depth: 60, thickness: 0.5, unit: 'mm', construction: 'folding', options: { bottom: 'snap-lock', buttonholeFaceCream: true } };

describe('Buttonhole Face Cream thumb notch', () => {
    it('cuts a centred 18 mm wide, 9 mm deep semicircle in the front wall', () => {
        const front = generateDieline(base).panels.find((p) => p.id === 'front')!;
        const top = Math.min(...front.polygon.map((p) => p.y));
        const minX = Math.min(...front.polygon.map((p) => p.x));
        const middle = minX + 75 / 2;
        const arc = front.polygon.filter((p) => p.x >= middle - 9.001 && p.x <= middle + 9.001 && p.y < top + 10);
        expect(arc.length).toBeGreaterThan(10);
        expect(Math.min(...arc.map((p) => p.x))).toBeCloseTo(middle - 9);
        expect(Math.max(...arc.map((p) => p.x))).toBeCloseTo(middle + 9);
        expect(Math.max(...arc.map((p) => p.y)) - top).toBeCloseTo(9);
    });
    it('leaves a regular reverse tuck front edge straight', () => {
        const front = generateDieline({ ...base, options: { bottom: 'snap-lock' } }).panels.find((p) => p.id === 'front')!;
        expect(front.polygon).toHaveLength(4);
    });
});
