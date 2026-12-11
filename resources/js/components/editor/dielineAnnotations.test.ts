import { describe, expect, it } from 'vitest';
import { generateDieline } from '../../lib/dieline';
import type { BoxParams, BoxStyle } from '../../types/design';
import { buildOverallDimensionSpecs, formatDimension, pickBasicDimensions } from './dielineAnnotations';

describe('dielineAnnotations', () => {
    it('shows entered rigid drawer dimensions on the board fold lines', () => {
        const result = generateDieline({
            style: 'rigid-drawer',
            length: 220,
            width: 100,
            depth: 70,
            thickness: 2,
            unit: 'mm',
            construction: 'rigid',
            rigid: { boardThickness: 2, turnIn: 16, lidClearance: 1.5 },
        });
        const specs = pickBasicDimensions(result, 'outside');
        expect(specs.map((spec) => Math.round(spec.valueMm))).toEqual([220, 100, 70]);
    });
    it('formats dimensions cleanly in mm and inches', () => {
        expect(formatDimension(220, 'mm')).toBe('220 mm');
        expect(formatDimension(120, 'in')).toBe('4.7244 in');
    });

    it('picks representative L, W, D arrows on tuck boxes without duplicate horizontal widths', () => {
        const result = generateDieline({
            style: 'reverse-tuck',
            length: 120,
            width: 60,
            depth: 160,
            thickness: 0.4,
            unit: 'mm',
            construction: 'folding',
        });

        const specs = pickBasicDimensions(result, 'outside');
        expect(specs).toHaveLength(3);
        const horiz = specs.filter((s) => s.orientation === 'horizontal').map((s) => Math.round(s.valueMm));
        const vert = specs.filter((s) => s.orientation === 'vertical').map((s) => Math.round(s.valueMm));
        expect(horiz).toEqual([120, 60]);
        expect(vert).toEqual([160]);
    });

    it('labels an octagon box with its side and height only', () => {
        const result = generateDieline({
            style: 'polygon',
            length: 42,
            width: 42,
            depth: 80,
            thickness: 0.4,
            unit: 'mm',
            construction: 'folding',
            options: { sides: 8 },
        });

        for (const side of ['outside', 'inside'] as const) {
            const specs = pickBasicDimensions(result, side);
            expect(specs.map((s) => [s.orientation, Math.round(s.valueMm * 10) / 10])).toEqual([
                ['horizontal', 42],
                ['vertical', 80],
            ]);
        }
    });

    it('labels the Open Tray as Pacdora does, not with its narrower front wall', () => {
        const params: BoxParams = { style: 'tray', length: 12.0472, width: 7.9134, depth: 2.0276, thickness: 0.0315, unit: 'in', construction: 'folding' };
        const result = generateDieline(params);
        for (const side of ['outside', 'inside'] as const) {
            expect(pickBasicDimensions(result, side, params).map((d) => formatDimension(d.valueMm, 'in'))).toEqual(['12.0472 in', '7.9134 in', '2.0276 in']);
        }
        // Pacdora writes 32.0866 × 11.9685 in.
        const [width, height] = buildOverallDimensionSpecs(result).map((d) => d.valueMm / 25.4);
        expect(width).toBeCloseTo(32.0866, 3);
        expect(height).toBeCloseTo(11.9685, 3);
    });

    const labelled: BoxStyle[] = ['tray', 'four-corner-tray', 'lid-base', 'drawer', 'carry-handle', 'flip-top', 'insert', 'shopping-bag', 'five-panel-folder', 'self-lock-tray', 'burger', 'hinged-lid-tray', 'sleeve', 'seal-end', 'reverse-tuck'];
    it.each(labelled)('labels the length, width and height of a %s box once each', (style) => {
        const params: BoxParams = { style, length: 210, width: 130, depth: 60, thickness: 0.4, unit: 'mm', construction: 'folding' };
        const sizes = pickBasicDimensions(generateDieline(params), 'outside', params).map((d) => Math.round(d.valueMm * 10) / 10);
        expect(sizes.sort((x, y) => y - x)).toEqual([210, 130, 60]);
    });

    it('builds overall width and height dimension specs with witness lines', () => {
        const result = generateDieline({
            style: 'mailer',
            length: 220,
            width: 160,
            depth: 70,
            thickness: 1.5,
            unit: 'mm',
            construction: 'corrugated',
        });

        const overall = buildOverallDimensionSpecs(result);
        expect(overall).toHaveLength(2);
        expect(overall[0].valueMm).toBe(result.overallSize.width);
        expect(overall[1].valueMm).toBe(result.overallSize.height);
        expect(overall[0].witness).toHaveLength(2);
        expect(overall[1].witness).toHaveLength(2);
    });
});
