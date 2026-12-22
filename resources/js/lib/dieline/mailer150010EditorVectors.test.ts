import { describe, expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { generateDieline } from './carry-handle-v3';
import { freshEditorProductSource, measuredMailerEditorInputs, measuredMailerEditorSheet } from './mailer150010Proof';
import { standardMailer150010B3Inside, standardMailer150010B3Manufacture, standardMailer150010E15Manufacture, standardMailer150010White50Manufacture } from './mailer150010B3Manufacture';
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';

const base: BoxParams = { style: 'mailer', construction: 'corrugated', unit: 'mm', length: 300, width: 200, depth: 60, thickness: 1.5 };
const route = (params: BoxParams) => freshEditorProductSource(params, 'mailer-box', 'mailer-box');
const proofOptions = { templateId: '150010', unit: 'mm', length: 315, width: 202, depth: 62 };

describe('Active Standard Mailer editor vectors', () => {
    it.each([
        ['white-350g', .5, 'manufacture', standardMailer150010White50Manufacture],
        ['corrugated-e', 1.5, 'manufacture', standardMailer150010E15Manufacture],
        ['corrugated-b', 3, 'manufacture', standardMailer150010B3Manufacture],
        ['corrugated-b', 3, 'inside', standardMailer150010B3Inside],
    ] as const)('uses the matching %s at %s mm in %s while preserving 3D panels', (material, thickness, mode, prove) => {
        const params = { ...base, thickness };
        const selected = { ...params, ...measuredMailerEditorInputs(route(params), material, mode) };
        const ordinary = generateDieline(selected);
        const shown = measuredMailerEditorSheet(route(selected), material, ordinary)!;
        const evidence = prove({ ...proofOptions, sizeMode: mode, material, thickness })!;
        expect(shown.mode).toBe(mode);
        expect(shown.sheet.panels).toBe(ordinary.panels);
        expect(shown.sheet.cutPath).not.toBe(ordinary.cutPath);
        expect(dielineToDxf(shown.sheet)).toBe(dielineToDxf({ ...ordinary, ...evidence }));
        const svg = dielineToSvg(shown.sheet);
        expect(svg).toContain(evidence.cutPath);
        expect(svg).toContain(evidence.creasePaths[0]);
        expect(svg).toContain(evidence.bleedPath);
    });

    it('never injects the archived vectors into a different stock, product, size or saved design', () => {
        const ordinary = generateDieline(base);
        expect(measuredMailerEditorSheet(route(base), 'corrugated-e', ordinary)).toBeUndefined();
        const selected = { ...base, ...measuredMailerEditorInputs(route(base), 'corrugated-e', 'manufacture') };
        const ref = generateDieline(selected);
        expect(measuredMailerEditorSheet(route(selected), 'white-custom', ref)).toBeUndefined();
        expect(measuredMailerEditorSheet({ kind: 'parametric', params: selected }, 'corrugated-e', ref)).toBeUndefined();
        expect(measuredMailerEditorSheet(route({ ...selected, flapSizes: { bleed: 3 } }), 'corrugated-e', ref)).toBeUndefined();
        expect(measuredMailerEditorInputs(route({ ...base, thickness: .33 }), 'kraft-250g', 'manufacture')).toBeUndefined();
    });
});
