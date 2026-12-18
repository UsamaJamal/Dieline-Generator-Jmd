import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { flapMarks } from '../../components/editor/flapAnnotations';
import { fefco0331CreasePairs, fefco0331LidSlots, visibleFefco0331Crease, visibleFefco0331LidSlots } from '../../components/editor/fefco0331Preview';
import { Path } from 'fabric';
import { telescopeSlits, visibleTelescopeSlits } from '../../components/editor/telescopeSlitPreview';
import { buildAssembly } from '../three/assembly';
import { bounds, flapFields, generateDieline } from './index';

const box: BoxParams = { style: 'fefco-0331', length: 300, width: 200, depth: 60, thickness: 1.5, unit: 'mm', construction: 'folding' };

describe('FEFCO 0331 full telescope container', () => {
    it('creates two different rolled-wall sheets with the reference dimensions and 3D pieces', () => {
        const result = generateDieline(box), fields = flapFields(box);
        expect(result.parts).toEqual(['base', 'lid']);
        expect(fields.telescopeTrayCorner.value).toBe(124.5);
        expect(fields.telescopeLidCorner.value).toBe(127.5);
        expect(fields.telescopeShared.value).toBe(3);
        expect(fields.telescopeLidHeight.value).toBe(61.5);
        expect(fields.telescopeFoldOffset.value).toBe(1.5);
        expect(fields.telescopeSpacing.value).toBe(30);
        expect(fields.bleed.value).toBe(5);
        const base = bounds(result.panels.filter((p) => p.part === 'base').map((p) => p.polygon));
        const lid = bounds(result.panels.filter((p) => p.part === 'lid').map((p) => p.polygon));
        expect(lid.minX - base.maxX).toBeCloseTo(30);
        expect((lid.minY + lid.maxY) / 2).toBeCloseTo((base.minY + base.maxY) / 2);
        expect(base.height).toBeCloseTo(449);
        expect(lid.width).toBeCloseTo(561);
        expect(flapMarks(result, box, 'outside', null)).toHaveLength(7);
        expect(buildAssembly(box.style, result, 1, box.thickness)).toHaveLength(2);
    });
    it('keeps the specified gap in both vertical base and horizontal lid slots', () => {
        const result = generateDieline(box);
        const panel = (id: string) => bounds([result.panels.find((p) => p.id === id)!.polygon]);
        expect(panel('base-back').minX - panel('base-corner-back-left').maxX).toBeCloseTo(1.5);
        expect(panel('lid-left').minY - panel('lid-corner-back-left').maxY).toBeCloseTo(1.5);
        expect(panel('lid-corner-front-right').minY - panel('lid-right').maxY).toBeCloseTo(1.5);
        const adjusted = generateDieline({ ...box, flapSizes: { telescopeFoldOffset: 2 } });
        const b = (id: string) => bounds([adjusted.panels.find((p) => p.id === id)!.polygon]);
        expect(b('lid-left').minY - b('lid-corner-back-left').maxY).toBeCloseTo(2);
        const slots = fefco0331LidSlots(result.panels, result.overallSize.width, false);
        expect(slots).toHaveLength(4);
        const path = new Path(result.cutPath).path;
        const preview = visibleFefco0331LidSlots(path, slots, 0.5, 1.5);
        for (const slot of slots) {
            const edge = slot.wall + Math.sign(slot.edge - slot.wall) * 1.5;
            expect(preview.some((p) => (p[0] === 'M' || p[0] === 'L') && Math.abs(p[2] - edge) < 0.0001 && p[1] >= slot.minX && p[1] <= slot.maxX)).toBe(true);
        }
        const baseSlits = telescopeSlits(result.panels, result.overallSize.width, false).filter((s) => s.top >= 0);
        const narrow = visibleTelescopeSlits(path, baseSlits, 1, 1.5);
        expect(narrow).not.toEqual(visibleTelescopeSlits(path, baseSlits, 1, 3));
    });
    it('keeps the paired roll creases distinct at fit zoom without changing their cut geometry', () => {
        const result = generateDieline(box), pairs = fefco0331CreasePairs(result.panels, result.overallSize.width, false);
        expect(pairs).toHaveLength(4);
        for (const pair of pairs) {
            const first = pair.axis === 'x' ? ['M', pair.first, 10] : ['M', 10, pair.first];
            const second = pair.axis === 'x' ? ['L', pair.second, 10] : ['L', 10, pair.second];
            const path = [first, second] as Path['path'];
            const fit = visibleFefco0331Crease(path, [pair], 0.5);
            const fitGap = Math.abs(pair.axis === 'x' ? Number(fit[1][1]) - Number(fit[0][1]) : Number(fit[1][2]) - Number(fit[0][2]));
            expect(fitGap).toBeCloseTo(6);
            const close = visibleFefco0331Crease(path, [pair], 2);
            const closeGap = Math.abs(pair.axis === 'x' ? Number(close[1][1]) - Number(close[0][1]) : Number(close[1][2]) - Number(close[0][2]));
            expect(closeGap).toBeCloseTo(Math.abs(pair.second - pair.first));
            const rounded = pair.axis === 'x'
                ? ([['M', pair.first + 0.005, 10], ['L', pair.second - 0.005, 10]] as Path['path'])
                : ([['M', 10, pair.first + 0.005], ['L', 10, pair.second - 0.005]] as Path['path']);
            const matched = visibleFefco0331Crease(rounded, [pair], 2);
            const matchedGap = Math.abs(pair.axis === 'x' ? Number(matched[1][1]) - Number(matched[0][1]) : Number(matched[1][2]) - Number(matched[0][2]));
            expect(matchedGap).toBeCloseTo(Math.abs(pair.second - pair.first));
        }
    });
    it('stops crease lines at slot openings instead of drawing through the cut', () => {
        const commands = [['M', 10, 20], ['L', 50, 20]] as Path['path'];
        const gaps = [
            { x: 10, y: 20, width: 1.5, maxWidth: 10, minVisiblePx: 1.5 },
            { x: 50, y: 20, width: 1.5, maxWidth: 10, minVisiblePx: 1.5 },
        ];
        const trimmed = visibleFefco0331Crease(commands, [], 1, gaps);
        expect(trimmed[0][1]).toBeCloseTo(10.75);
        expect(trimmed[1][1]).toBeCloseTo(49.25);
    });
});
