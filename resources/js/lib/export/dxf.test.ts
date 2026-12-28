import { describe, expect, it } from 'vitest';
import type { BoxParams, DielineResult } from '../../types/design';
import { generateDieline } from '../dieline';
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

    it('carries the Drawer bleed and per-piece names/sizes (128020)', () => {
        const drawer: BoxParams = { style: 'drawer', length: 341.6, width: 241.6, depth: 61, thickness: 0.5, unit: 'mm', construction: 'folding', drawer128020: true };
        const result = generateDieline(drawer);
        expect(result.dxfBleed).toBe(true);
        const dxf = dielineToDxf(result);
        expect(dxf).toContain('LAYER\n2\nBLEED');
        expect(dxf.match(/\n8\nBLEED\n/g)?.length).toBeGreaterThan(0);
        // Pacdora arrows at white 350 g (live 2026-12-28); the old
        // 343.6 x 637.7 / 641.5 x 541.5 labels were pre-calibration.
        expect(dxf).toContain('\n1\nSleeve 342.5 x 640.2 mm\n');
        expect(dxf).toContain('\n1\nDrawer tray 648.6 x 548.6 mm\n');
        expect(dxf).not.toContain('343.6 x 637.7');
        // Default stock is white 210 g t0.27 (Pacdora fresh-open,
        // Abdullah screenshot 2026-12-28): sleeve/tray arrows below.
        // Pacdora DXF sheet at 210 g is unmeasured; labels only here.
        const dxf210 = dielineToDxf(generateDieline({ ...drawer, thickness: 0.27 }));
        expect(dxf210).toContain('\n1\nSleeve 342.11 x 639.97 mm\n');
        expect(dxf210).toContain('\n1\nDrawer tray 649.06 x 549.06 mm\n');
        // Overall DXF dimension labels = local combined design size
        // (342.11 + 10 gap + 649.06 = 1001.17 x 767.2 at t0.27;
        // 1001.1 x 767.2 at white 350 g t0.5). Pacdora DXF sheet size
        // is unmeasured (FREE 8-file measure pending) — this locks the
        // local labels only, not a Pacdora sheet claim.
        expect(dxf210).toContain('\n1\n1001.17 mm\n');
        expect(dxf210).toContain('\n1\n767.2 mm\n');
        expect(dxf).toContain('\n1\n1001.1 mm\n');
        expect(dxf).toContain('\n1\n767.2 mm\n');
        // Mode + caliper label, as SVG/AI/PDF carry: the entered size is
        // reinterpreted per mode and geometry moves with thickness, and
        // the filename is mode/thickness-blind. Dims off drops it with
        // the whole DIMENSIONS layer.
        expect(dielineToDxf(result, drawer)).toContain('\n1\nManufacture L 341.6 x W 241.6 x H 61 mm T 0.5 mm\n');
        expect(dielineToDxf(generateDieline({ ...drawer, drawer128020SizeMode: 'inside' }), { ...drawer, drawer128020SizeMode: 'inside' }))
            .toContain('\n1\nInside L 341.6 x W 241.6 x H 61 mm T 0.5 mm\n');
        expect(dielineToDxf(generateDieline({ ...drawer, drawer128020SizeMode: 'outer' }), { ...drawer, drawer128020SizeMode: 'outer' }))
            .toContain('\n1\nOuter L 341.6 x W 241.6 x H 61 mm T 0.5 mm\n');
        for (const [stock, t, sleeve, tray, overall] of [
            ['corrugated-e', 1.5, 'Sleeve 344.1 x 645.7 mm', 'Drawer tray 646.6 x 546.6 mm', '1000.7 mm'],
            ['corrugated-b', 3, 'Sleeve 346.6 x 662.2 mm', 'Drawer tray 643.6 x 543.6 mm', '1000.2 mm'],
        ] as const) {
            const p = { ...drawer, thickness: t, measuredEditorStock: stock };
            const dxfStock = dielineToDxf(generateDieline(p), p);
            expect(dxfStock, stock).toContain(`\n1\n${sleeve}\n`);
            expect(dxfStock, stock).toContain(`\n1\n${tray}\n`);
            expect(dxfStock, stock).toContain(`\n1\n${overall}\n`);
            expect(dxfStock, stock).toContain(`T ${t} mm`);
            expect(dxfStock, stock).toContain('LAYER\n2\nBLEED');
            const off = dielineToDxf(generateDieline(p), p, { dimensions: false });
            expect(off, stock).not.toContain('DIMENSIONS');
            expect(off, stock).not.toContain('Manufacture L');
            expect(off, stock).toContain('LAYER\n2\nBLEED');
        }
        expect(dxf210).toContain('$ACADVER\n1\nAC1009');
        expect(dxf210).toContain('$INSUNITS\n70\n4');
    });

    it('writes 0300 as AC1024 cuts/bleeds/folds, and keeps Flip Top pieces and bleed', () => {
        const preset0300: BoxParams = { style: 'fefco-0300', length: 302, width: 204, depth: 61, thickness: 1.5, unit: 'mm', construction: 'corrugated', measuredPaperPreset: true };
        const dxf0300 = dielineToDxf(generateDieline(preset0300), preset0300);
        expect(dxf0300).toContain('$ACADVER\n1\nAC1024');
        expect(dxf0300).toContain('LAYER\n2\ncuts');
        expect(dxf0300).toContain('LAYER\n2\nbleeds');
        expect(dxf0300).toContain('LAYER\n2\nfolds');
        expect(dxf0300).not.toContain('Base 424');

        // No rigidLocalPreview and no measured core profile: dxfBleed is
        // unset, but the six-piece sheet's bleed must not drop out.
        const flip: BoxParams = {
            style: 'rigid-magnetic', length: 180, width: 100, depth: 40.15, thickness: 2,
            unit: 'mm', construction: 'rigid', rigidCoreProfile: 361011,
            rigid: { boardThickness: 2, turnIn: 30, magnet: true },
        };
        const flipResult = generateDieline(flip);
        expect(flipResult.dxfBleed).toBeFalsy();
        const flipDxf = dielineToDxf(flipResult, flip);
        // Loose pieces: no invented combined-sheet overall size in the DXF
        // (SVG/AI hide those arrows too); per-piece labels below stay.
        expect(flipDxf).not.toContain('\n983.6 mm\n');
        expect(flipDxf).not.toContain('\n716.2 mm\n');
        // Params-null caller path (ExportMenu params is nullable) must not
        // bring the invented overall size back for the six-piece sheet.
        const flipDxfNoParams = dielineToDxf(flipResult);
        expect(flipDxfNoParams).not.toContain('\n983.6 mm\n');
        expect(flipDxfNoParams).not.toContain('\n716.2 mm\n');
        expect(flipDxfNoParams).toContain('LAYER\n2\nBLEED');
        expect(flipDxf).toContain('LAYER\n2\nBLEED');
        expect(flipDxf.match(/\n8\nBLEED\n/g)?.length).toBeGreaterThan(0);
        for (const name of ['Interior - Hard board', 'Interior - Outside wrapping', 'Interior - Inside wrapping', 'Cover - Hard board', 'Cover - Outside wrapping', 'Cover - Inside wrapping']) {
            expect(flipDxf).toContain(`\n1\n${name} `);
        }
    });
});
