import { describe, expect, it } from 'vitest';
import { generateDieline } from '@/lib/dieline';
import type { BoxParams } from '@/types/design';
import { buttonholeDetails, buttonholeMarks } from './buttonholeMeasurements';

const params: BoxParams = {
    style: 'reverse-tuck', length: 60, width: 45, depth: 120, thickness: 0.5, unit: 'mm', construction: 'folding',
    options: { bottom: 'tuck', bodyLotion: true },
    flapSizes: { glue: 13, glueAngle: 15, tuck: 13, lock: 6, tuckRadius: 7, tuckAngle: 0, tuckGap: 0.5, lockOffset: 0.75, lockNotch: 0.5, lockRadius: 0.5, dust: 29, dustRadius: 7, dustAngle: 13, dustGap: 0.3, dustFoot: 4, dustShoulderWidth: 3, dustShoulderHeight: 3, dustLidTop: 3.5, dustLidFoot: 4.5, dustLidGap: 3.5, dustRelief: 0.65, dustOffset: 0.5, bleed: 3 },
};

describe('Body Lotion Box', () => {
    it('creates the reverse-tuck net with the requested flaps and no window', () => {
        const result = generateDieline(params);
        for (const id of ['glue', 'top-tuck', 'bottom-tuck', 'top-dust-1', 'top-dust-2', 'bottom-dust-1', 'bottom-dust-2'])
            expect(result.panels.some((p) => p.id === id), id).toBe(true);
        expect(result.panels.find((p) => p.id === 'front')?.holes ?? []).toHaveLength(0);
    });
    it('provides every requested measurement and a marker for each expanded group', () => {
        const details = buttonholeDetails(params);
        expect(details.map((d) => [d.label, d.value])).toEqual([['Glue flap', 13], ['Tuck flap and lock', 13], ['Dust flap', 29], ['Bleed', 3]]);
        const result = generateDieline(params);
        for (const group of details.filter((d) => d.children)) {
            const marks = buttonholeMarks(result, params, 'outside', group.key, [group.key]);
            expect(marks).toHaveLength(group.children!.length + 1);
            expect(marks.every((m) => m.line || m.to)).toBe(true);
        }
    });
    it('points CR1 to the left corner of the lower tuck crease', () => {
        const result = generateDieline(params);
        const lower = result.panels.find((p) => p.id === 'bottom-tuck')!;
        const mark = buttonholeMarks(result, params, 'outside', 'tuck', ['tuck']).find((m) => m.key === 'lockRadius')!;
        expect(mark.text).toBe('0.5 mm');
        expect(mark.to?.x).toBeCloseTo(Math.min(lower.hinge!.a.x, lower.hinge!.b.x));
        expect(mark.to?.y).toBeCloseTo(lower.hinge!.a.y);
    });
    it('places OF at the middle of the first dust flap instead of the left relief', () => {
        const result = generateDieline(params);
        const dust = result.panels.find((p) => p.id === 'top-dust-1')!;
        const mark = buttonholeMarks(result, params, 'outside', 'dust', ['dust']).find((m) => m.key === 'dustOffset')!;
        const xs = dust.polygon.map((p) => p.x);
        expect(mark.text).toBe('0.5 mm');
        expect(mark.line!.a.x).toBeCloseTo((Math.min(...xs) + Math.max(...xs)) / 2);
        expect(mark.line!.b.x).toBeCloseTo(mark.line!.a.x);
    });
});
