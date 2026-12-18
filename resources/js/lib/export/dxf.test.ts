import { describe, expect, it } from 'vitest';
import type { DielineResult } from '../../types/design';
import { parseDxfDieline } from '../dieline/upload';
import { dielineToDxf } from './dxf';

describe('dielineToDxf', () => {
    it('preserves hundredths in labels without rounding the cut coordinates', () => {
        const result: DielineResult = {
            panels: [], cutPath: 'M8,8L13.557,8L13.557,14Z', creasePaths: [], bleedPath: '', safePath: '',
            overallSize: { width: 5.56, height: 20 },
        };
        const dxf = dielineToDxf(result);
        expect(dxf).toContain('\n1\n5.56 mm\n');
        expect(dxf).toContain('\n11\n5.5570\n');
    });
    it('writes millimetre DXF with distinct cut and fold layers', () => {
        const result = {
            panels: [],
            cutPath: 'M0,0L100,0L100,50Z',
            creasePaths: ['M50,0L50,50'],
            bleedPath: '',
            safePath: '',
            overallSize: { width: 100, height: 50 },
        } satisfies DielineResult;
        const dxf = dielineToDxf(result);
        expect(dxf).toContain('$INSUNITS\n70\n4');
        expect(dxf).toContain('LAYER\n2\nCUT');
        expect(dxf).toContain('LAYER\n2\nFOLD');
        expect(dxf).toContain('LAYER\n2\nDIMENSIONS');
        // 3 cut edges and 1 fold line on their own layers; measurement lines live on DIMENSIONS.
        expect(dxf.match(/\n8\nCUT\n/g)).toHaveLength(3);
        expect(dxf.match(/\n8\nFOLD\n/g)).toHaveLength(1);
        expect(dxf.endsWith('0\nEOF\n')).toBe(true);
        const roundTrip = parseDxfDieline(dxf, 'round-trip.dxf');
        // DIMENSIONS is annotation: its lines must not come back as cut or fold geometry.
        expect(roundTrip.lines.filter((line) => line.tag === 'cut')).toHaveLength(3);
        expect(roundTrip.lines.filter((line) => line.tag === 'fold')).toHaveLength(1);
        expect(roundTrip.unit).toBe('mm');
    });
});
