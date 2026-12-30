import { readFileSync } from 'node:fs';
import DxfParser from 'dxf-parser';
import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';
import { editorDxf, type Path } from './editorSvgReference';
import { extractPart, generateDieline, validateParams } from './index';

// Pacdora 36018006, the team's DXF export of the untouched default: 55 × 55 × 27 mm Manufacture,
// 1.5 mm greyboard. The expected geometry is read here from the DXF itself, block by block.
const fixture = 'resources/js/fixtures/dielines/rigid-vslot-frame-36018006-55x55x27-greyboard-1.5mm-reference.dxf';
const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const blocks: Record<string, string> = {
    'base-board': 'BoutiqueboxVSlotCoverBottomGreyboard', base: 'BoutiqueboxVSlotCoverBottomFacepaper',
    'lid-board': 'BoutiqueboxVSlotCoverTopGreyboard', lid: 'BoutiqueboxVSlotCoverTopFacepaper',
    'sleeve-a-board': 'BoutiqueboxVSlotCoverCoamingGreyboardLeft', 'sleeve-a': 'BoutiqueboxVSlotCoverCoamingFacepaperLeft',
    'sleeve-b-board': 'BoutiqueboxVSlotCoverCoamingGreyboardRight', 'sleeve-b': 'BoutiqueboxVSlotCoverCoamingFacepaperRight',
};
const sizes: Record<string, [number, number]> = {
    'base-board': [109, 109], base: [144.3, 144.3], 'lid-board': [109, 109], lid: [144.3, 144.3],
    'sleeve-a-board': [101.8, 51.3], 'sleeve-a': [141.6, 73.3], 'sleeve-b-board': [101.8, 51.3], 'sleeve-b': [101.3, 73.3],
};
const params: BoxParams = {
    style: 'rigid-vslot-frame', length: 55, width: 55, depth: 27, thickness: 1.5, unit: 'mm', construction: 'rigid',
    rigid: { boardThickness: 1.5, turnIn: 15 },
};
type Entity = { type: string; layer: string; vertices?: { x: number; y: number }[]; center?: { x: number; y: number }; radius?: number; startAngle?: number; endAngle?: number };
const dxf = new DxfParser().parseSync(readFileSync(fixture, 'utf8'))!;

/** One DXF block as a single-part reference drawing (DXF y is up; the helper expects y down). */
function reference(block: string) {
    const entities = dxf.blocks[block].entities as Entity[];
    const layer = (name: string): Path[] => entities.filter((e) => e.layer === name).map((e) => {
        if (e.type === 'LINE') return { points: e.vertices!.map((v) => ({ x: v.x, y: -v.y })), closed: false };
        if (e.type !== 'ARC') throw new Error('Unexpected entity ' + e.type);
        let sweep = e.endAngle! - e.startAngle!;
        while (sweep < 0) sweep += 2 * Math.PI;
        const steps = Math.max(8, Math.ceil(sweep * Math.sqrt(e.radius! / (8 * 0.0005))));
        return {
            points: Array.from({ length: steps + 1 }, (_, i) => {
                const a = e.startAngle! + (sweep * i) / steps;
                return { x: e.center!.x + e.radius! * Math.cos(a), y: -(e.center!.y + e.radius! * Math.sin(a)) };
            }),
            closed: false,
        };
    });
    const folds = layer('folds').map(({ points: [a, b] }) => [a.x, a.y, b.x, b.y]);
    return { text: editorDxf(layer('cuts'), folds, layer('bleeds'), 0), cuts: layer('cuts').length, folds: folds.length, bleeds: layer('bleeds').length };
}

it('reads eight blocks in millimetres from the Pacdora export', () => {
    expect(dxf.header.$INSUNITS).toBe(4);
    for (const block of Object.values(blocks)) expect(dxf.blocks[block].entities.length).toBeGreaterThan(10);
});

const sheet = generateDieline(params);

it('lays out the eight sheets with a part for each', () => {
    expect(validateParams(params)).toEqual([]);
    expect(sheet.parts).toEqual(Object.keys(blocks));
    expect(sheet.combinedSheet).toBe(true);
    expect(sheet.sheetLabels).toHaveLength(8);
    expect(sheet.chipboard?.map((c) => [c.part, c.width, c.height])).toEqual([
        ['base-board', 109, 109], ['lid-board', 109, 109], ['sleeve-a-board', 101.8, 51.3], ['sleeve-b-board', 101.8, 51.3],
    ]);
    expect(dielineToSvg(sheet)).toContain('<svg');
});

for (const [part, block] of Object.entries(blocks)) {
    it(part + ' matches its DXF block in cut, crease and bleed', () => {
        const ref = reference(block);
        const piece = extractPart(sheet, part);
        const result = compareDielineDxf(ref.text, dielineToDxf(piece), 0.02);
        expect(result.referenceOverallMm.width).toBeCloseTo(sizes[part][0], 3);
        expect(result.referenceOverallMm.height).toBeCloseTo(sizes[part][1], 3);
        expect(result.candidateOverallMm.width).toBeCloseTo(sizes[part][0], 3);
        expect(result.candidateOverallMm.height).toBeCloseTo(sizes[part][1], 3);
        expect(piece.creasePaths).toHaveLength(ref.folds);
        expect(result.layers.cut.status).toBe('sampled match');
        expect(result.layers.crease.status).toBe('sampled match');
        // Greyboards are cut only: the export has no bleed for them on either side.
        if (part.endsWith('-board')) expect(ref.bleeds).toBe(0);
        else expect(result.layers.bleed.status).toBe('sampled match');
    });
}

it('offers only the measured size until the other sizes are verified', () => {
    for (const edit of [{ length: 80 }, { width: 61.5 }, { depth: 45 }, { thickness: 1, rigid: { boardThickness: 1, turnIn: 15 } }]) {
        expect(validateParams({ ...params, ...edit })).toHaveLength(1);
    }
});
