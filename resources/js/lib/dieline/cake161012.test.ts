import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { generateDieline, validateParams } from './index';
import { boxStock, paperRange } from '../three/boxStock';
import { cake161012Details } from './styles/cake161012';
import { thicknessRange } from '../three/materials';
import { svgPathToPolylines } from './svgPath';
import standard from './reference/cake161012-500-scores.json';
import custom from './reference/cake161012-302-scores.json';

const input: BoxParams = { style: 'roll-lid-base', unit: 'mm', construction: 'folding',
    length: 102, width: 101, depth: 25, thickness: 0.5 };
const preset = editorCatalogueMeasurement(input, 'square-gift-cake-161012')!;
describe('Square gift cake 161012', () => {
    it('selects light kraft and applies the same tools as custom paper of equal caliper', () => {
        const p = { ...preset.params, thickness: 0.14 };
        expect(boxStock(p, 'kraft-120g')).toBe('on');
        expect(paperRange(p, 'white-custom')).toEqual([0.1, 0.5]);
        expect(generateDieline(p, 'kraft-120g').cutPath).toBe(generateDieline(p, 'white-custom').cutPath);
        expect(validateParams(p, 'white-350g')).not.toEqual([]);
        expect(validateParams({ ...p, thickness: 0.51 }, 'white-custom')).not.toEqual([]);
    });
    it('resolves only the cake preset and stock ranges', () => {
        expect(preset.material).toBe('white-350g');
        expect(preset.params.cake161012).toBe(true);
        expect(isManufactureTemplate(preset.params)).toBe(true);
        expect(editorCatalogueMeasurement(input, 'other')?.params.cake161012).toBeFalsy();
        expect(thicknessRange(preset.params, preset.material)).toEqual({ min: 0.5, max: 0.5, fixed: true });
        for (const stock of ['white-custom', 'kraft-custom', 'art-custom'])
            expect(thicknessRange(preset.params, stock)).toEqual({ min: 0.1, max: 0.5, fixed: false });
    });
    it('keeps two independent blanks with the measured locks and spacing', () => {
        const r = generateDieline(preset.params, preset.material);
        expect(r.panels).toHaveLength(34);
        expect(r.parts).toEqual(['tray', 'lid']);
        expect(r.bleed).toBe(3);
        expect(r.sizes?.inner).toEqual({ length: 99.4, width: 99.4, depth: 24.4 });
        expect(r.sizes?.outer).toEqual({ length: 102.4, width: 101.4, depth: 25.4 });
        expect(cake161012Details(101, 25)).toEqual({ W1: 34, TW1: 35, lidHeight: 19, trayFold: 10, lidFold: 15, spacing: 20 });
    });
    for (const [thickness, scores] of [[0.5, standard], [0.302, custom]] as const) {
        it('matches every physical score at ' + thickness, () => {
            const r = generateDieline({ ...preset.params, thickness });
            const key = (a: number, b: number, c: number, d: number) => [[a, b], [c, d]].sort().join('/');
            const actual = svgPathToPolylines(r.creasePaths.join(' ')).map(({ pts: [a, b] }) => key(a.x, a.y, b.x, b.y));
            expect(actual).toHaveLength(32);
            expect(actual.sort()).toEqual(scores.map(([, a, b, c, d]) => key(+a, +b, +c, +d)).sort());
        });
    }
    for (const thickness of [0.1, 0.14, 0.17, 0.18, 0.27, 0.302, 0.42, 0.5]) {
        it('redraws both blanks at ' + thickness, () => {
            const r = generateDieline({ ...preset.params, thickness }, 'white-custom');
            expect(r.overallSize.width).toBeCloseTo(455 - 4 * thickness, 6);
            expect(r.overallSize.height).toBeCloseTo(221 - 2 * thickness, 6);
            const sum = svgPathToPolylines(r.creasePaths.join(' ')).reduce((s, { pts: [a,b] }) =>
                s + Math.hypot(a.x - b.x, a.y - b.y), 0);
            expect(sum).toBeCloseTo(2672 - 56 * thickness, 5);
        });
    }
});
