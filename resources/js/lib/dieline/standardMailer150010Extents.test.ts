import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { bounds } from './geometry';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const inside: BoxParams = { style: 'mailer', construction: 'corrugated', length: 315, width: 202, depth: 62, thickness: 3, unit: 'mm' };
const manufacture = (t: number): BoxParams => {
    const inset = clamp(3 * t, 2.5, 9) + clamp(.4 * t, .3, 1.5);
    const caliper = clamp(1.35 * t, t, 4);
    return { ...inside, thickness: t, length: 315 - 2 * (inset + 1.65 * t), width: 202 - caliper, depth: 62 - caliper };
};

describe('Standard Mailer 150010 physical dimensions against saved evidence', () => {
    it.each([[.5, 566, 590], [1.5, 576, 590], [3, 585, 590], [.33, 566, 589.83]])('manufacture board %s mm', (t, width, height) => {
        const sheet = generateDieline(manufacture(t));
        expect(sheet.sizes?.knife).toEqual({ length: 315, width: 202, depth: 62 });
        expect(sheet.overallSize).toEqual({ width, height });
        expect(bounds(sheet.panels.map(p => p.polygon))).toMatchObject({ width, height });
        expect(sheet.panels.length).toBeGreaterThan(10);
    });
    it('does not substitute B Inside for the separate B Manufacture drawing', () => {
        const sheet = generateDieline(inside);
        expect(sheet.sizes?.knife).toEqual({ length: 343, width: 206, depth: 66 });
        expect(sheet.overallSize).toEqual({ width: 629, height: 610 });
        expect(bounds(sheet.panels.map(p => p.polygon))).toMatchObject({ width: 629, height: 610 });
    });
    it('keeps prior geometry with custom flaps and excludes unrelated dimensions', () => {
        const custom = generateDieline({ ...manufacture(1.5), flapSizes: { bleed: 3 } });
        expect(custom.overallSize).toEqual({ width: 577.5, height: 591.5 });
        expect(custom.bleed).toBe(3);
        const other = generateDieline({ ...manufacture(1.5), width: manufacture(1.5).width + 1 });
        expect(other.sizes?.knife.width).toBe(203);
        expect(other.overallSize).not.toEqual({ width: 576, height: 590 });
    });
});
