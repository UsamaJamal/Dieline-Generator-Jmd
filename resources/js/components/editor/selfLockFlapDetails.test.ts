import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { selfLockDetails, selfLockMarks, selfLockSubdetails } from './trayFlapMeasurements';
import { generateDieline } from '@/lib/dieline';

const params: BoxParams = { style: 'self-lock-tray', length: 300, width: 200, depth: 60, thickness: 1, unit: 'mm', construction: 'folding' };
describe('self-locking tray details', () => {
    it('shows the reference values and changes dimension-dependent values with the tray', () => {
        expect(selfLockDetails(params).map((d) => d.value)).toEqual([3, 2, 57.75, 59, 1.5, 1, 61.5, 64, 5]);
        expect(selfLockDetails({ ...params, depth: 70 })[2].value).toBe(67.75);
        expect(selfLockDetails({ ...params, unit: 'in', length: 300 / 25.4, width: 200 / 25.4, depth: 60 / 25.4, thickness: 1 / 25.4 })[2].value).toBeCloseTo(57.75 / 25.4, 4);
    });
    it('shows the reference lock and inner-wall subdetails', () => {
        const details = selfLockSubdetails(params);
        expect(details.trayLongLocks?.map((d) => d.value)).toEqual([7, 42, 86, 3.5]);
        expect(details.trayShortLocks?.map((d) => d.value)).toEqual([40, 38, 80, 3.5]);
        expect(details.trayInner?.map((d) => d.value)).toEqual([61.5]);
        expect(selfLockSubdetails({ ...params, length: 350 }).trayLongLocks?.map((d) => d.value)).toEqual([7, 49, 100, 3.5]);
        const marks = selfLockMarks(generateDieline(params), params, 'outside', 'traySW1');
        expect(marks[0].text).toBe('42');
    });
    it('shows every expanded group value on the dieline and mirrors its geometry', () => {
        const result = generateDieline(params);
        const groups = ['trayLongLocks', 'trayShortLocks', 'trayInner'] as const;
        const outside = selfLockMarks(result, params, 'outside', 'trayLongLocks', [...groups]);
        const inside = selfLockMarks(result, params, 'inside', 'trayLongLocks', [...groups]);
        expect(outside.map((m) => m.text)).toEqual(['7', '42', '86', '3.5', '40', '38', '80', '3.5', '57.75', '61.5']);
        expect(outside.every((mark) => !!mark.line || !!mark.to)).toBe(true);
        expect(inside[0].at.x).toBeCloseTo(result.overallSize.width - outside[0].at.x);
        expect(selfLockMarks(result, params, 'outside', 'trayLongLocks', ['trayLongLocks'])).toHaveLength(4);
    });
    it('measures flap and offsets at the matching panel boundaries', () => {
        const result = generateDieline(params);
        for (const side of ['outside', 'inside'] as const) {
            for (const [key, distance] of [['trayFold', 1.5], ['traySecond', 1], ['trayFlap', 61.5], ['trayClosure', 64]] as const) {
                const mark = selfLockMarks(result, params, side, key)[0];
                expect(mark.line, key).toBeDefined();
                expect(Math.hypot(mark.line!.b.x - mark.line!.a.x, mark.line!.b.y - mark.line!.a.y), key).toBeCloseTo(distance);
            }
        }
    });
    it('highlights only the selected detail on either side', () => {
        const result = generateDieline(params);
        for (const side of ['inside', 'outside'] as const) {
            const marks = selfLockMarks(result, params, side, 'traySide');
            expect(marks).toHaveLength(1);
            expect(marks[0].text).toBe('59');
            expect(marks[0].key).toBe('traySide');
            expect(marks[0].line).toBeDefined();
            expect(marks[0].line!.b.x - marks[0].line!.a.x).toBeCloseTo(59);
            expect(marks[0].line!.a.y).toBe(marks[0].line!.b.y);
            expect(marks[0].at.y).toBeGreaterThan(marks[0].line!.a.y);
        }
    });
});

