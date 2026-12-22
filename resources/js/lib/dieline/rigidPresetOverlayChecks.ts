import { expect } from 'vitest';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { editorDxf, sampleSvg } from './editorSvgReference';
import { extractPart, generateDieline } from './index';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
type Layer = { status: string; referenceToCandidate?: { maxMm: number }; candidateToReference?: { maxMm: number } };
type Sheet = { cut: string; folds: string; bleed: string };

/** Independent SVG sampling and per-layer DXF comparison from the same cut origin. */
export function compareRigidSheets(params: BoxParams, sheets: Record<string, Sheet>) {
    const result = generateDieline(params);
    expect(result.parts).toEqual(Object.keys(sheets));
    expect(result.bleed).toBe(3);
    const parts: Record<string, unknown> = {};
    for (const [part, source] of Object.entries(sheets)) {
        const drawing = extractPart(result, part);
        const cuts = sampleSvg(source.cut);
        const folds = source.folds ? source.folds.split(' ').map(s => s.split(',').map(Number)) : [];
        const margins = source.bleed ? sampleSvg(source.bleed) : [];
        expect(margins.length).toBe(part.endsWith('-board') ? 0 : 1);
        const reference = editorDxf(cuts, folds, margins, 3);
        const comparison = compareDielineDxf(reference, dielineToDxf(drawing), .02);
        const layers = comparison.layers as Record<string, Layer>;
        const errors: Record<string, number | null> = {};
        for (const name of ['cut', 'crease', 'bleed']) {
            const absent = (name === 'crease' && part === 'liner') || (name === 'bleed' && part.endsWith('-board'));
            const layer = layers[name];
            expect(layer.status, part + ' ' + name + ' ' + JSON.stringify(layer)).toBe(absent ? 'absent in both; not checked' : 'sampled match');
            errors[name] = absent ? null : Math.ceil(1e6 * Math.max(layer.referenceToCandidate!.maxMm, layer.candidateToReference!.maxMm)) / 1e6;
        }
        const { width, height } = comparison.referenceOverallMm;
        expect(drawing.overallSize.width, part).toBeCloseTo(width, 3);
        expect(drawing.overallSize.height, part).toBeCloseTo(height, 3);
        parts[part] = { width, height, errors };
    }
    return parts;
}
