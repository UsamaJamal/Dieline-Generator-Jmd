import { describe, expect, it } from 'vitest';
import { gableDetails } from '@/components/editor/gableMeasurements';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './index';
import { bounds } from './geometry';
import { pacdoraFormSize } from './size';
import { boxStock } from '../three/boxStock';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';

// Pacdora 112290 away from the recorded 300 x 150 x 180 mm size: the generic
// generator must keep the recorded wall split, flap shapes, slot and bleed
// rules instead of jumping to the plain gable shapes. Expected values are
// the recorded-size rules applied at the changed size; a Pacdora range sweep
// still has to confirm the caps/tiers (see docs/pacdora-reverse-engineering/
// gable-with-window-112290.md).
const base: BoxParams = { style: 'gable', construction: 'folding', length: 300, width: 150, depth: 180,
    thickness: .5, unit: 'mm', options: { window: true, bottom: 'snap-lock' } };

describe('Gable with Window, Pacdora 112290 changed dimensions', () => {
    it('keeps the recorded wall split and overall size when length changes', () => {
        const result = generateDieline({ ...base, length: 301 });
        const p = (id: string) => result.panels.find(panel => panel.id === id)!;
        expect(result.overallSize.width).toBeCloseTo(946.5, 3);
        expect(result.overallSize.height).toBeCloseTo(446.6025, 3);
        expect(bounds([p('glue').polygon]).width).toBeCloseTo(45, 3);
        expect(bounds([p('side-2').polygon]).width).toBeCloseTo(149.5, 3);
        expect(bounds(p('handle-back').holes!)).toMatchObject({ height: 38 });
        expect(bounds([p('bottom-front-tab').polygon]).width).toBeCloseTo(150.5, 3);
        expect(result.bleed).toBe(3);
    });

    it.each([
        [0.55, 944.5, 3, 3],
        [0.6, 944, 3, 3],
        [1, 944, 3, 5],
        [3, 944, 6, 5],
        [4, 944, 8, 5],
        [5, 943, 10, 5],
    ])('follows the recorded board tiers at %s mm', (thickness, width, slot, bleed) => {
        const result = generateDieline({ ...base, length: 310, thickness });
        const gable = result.panels.find(panel => panel.id === 'top-gable-1')!;
        expect(result.overallSize.width).toBeCloseTo(width + 20, 3);
        // Pacdora: thickness steps the overall width only; the height is
        // 446.6025 mm at every recorded stock and must not move with t.
        expect(result.overallSize.height).toBeCloseTo(446.6025, 3);
        expect(bounds(gable.holes!).width).toBeCloseTo(slot, 3);
        expect(result.bleed).toBe(bleed);
    });

    it('applies a bleed edit at changed dimensions', () => {
        const none = generateDieline({ ...base, length: 301, flapSizes: { bleed: 0 } });
        expect(none.bleed).toBe(0);
        expect(none.bleedPath).toBe('');
        expect(generateDieline({ ...base, length: 301, flapSizes: { bleed: 7 } }).bleed).toBe(7);
    });

    it('clamps to Pacdora limits and keeps the window at 240 x 120', () => {
        expect(pacdoraFormSize({ ...base, length: 20, width: 500, depth: 20 }))
            .toEqual({ length: 40, width: 40, depth: 40.6 });
        expect(pacdoraFormSize({ ...base, length: 3000, width: 2500, depth: 3000 }))
            .toEqual({ length: 2000, width: 2000, depth: 2000 });
        const front = generateDieline(base).panels.find(panel => panel.id === 'front')!;
        const win = bounds(front.holes!);
        expect(win.width).toBeCloseTo(240, 3);
        expect(win.height).toBeCloseTo(120, 3);
        expect(win.minX - bounds([front.polygon]).minX).toBeCloseTo(30, 3);
        expect(win.minY - bounds([front.polygon]).minY).toBeCloseTo(30, 3);
    });

    it('offers materials by size, greyed below Custom, no art 157g', () => {
        expect(boxStock(base, 'corrugated-a')).toBe('on');
        expect(boxStock(base, 'corrugated-bb')).toBe('greyed');
        expect(boxStock(base, 'corrugated-aaa')).toBe('greyed');
        expect(boxStock(base, 'art-157g')).toBe('none');
        expect(boxStock({ ...base, length: 41, width: 40 }, 'corrugated-n')).toBe('on');
        expect(boxStock({ ...base, length: 41, width: 40 }, 'corrugated-e')).toBe('greyed');
        const corrugated = pickerMaterialGroups(base).find(g => g.group === 'Corrugated Board')!.items;
        const customAt = corrugated.findIndex(i => i.value === 'corrugated-custom');
        expect(corrugated.slice(customAt + 1).every(i => i.disabled)).toBe(true);
        expect(pickerMaterialGroups(base).flatMap(g => g.items).some(i => i.value === 'art-157g')).toBe(false);
    });

    it('moves Flap Details with dimensions and board', () => {
        const details = gableDetails({ ...base, width: 200, thickness: 3 });
        const value = (key: string) => details.flatMap(d => [d, ...(d.children ?? [])]).find(d => d.key === key)?.value;
        expect(value('gableGlue')).toBe(45);
        expect(value('gableSnap')).toBe(40);
        expect(value('gableHandle')).toBe(100);
        expect(value('gableHX')).toBe(6);
        expect(value('gableBleed')).toBe(5);
    });
});
