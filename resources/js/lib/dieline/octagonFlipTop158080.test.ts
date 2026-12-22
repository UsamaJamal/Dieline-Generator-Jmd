import type { BoxParams } from '@/types/design';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { dielineToDxf } from '../export/dxf';
import { foldClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { area, generateDieline, InvalidParamsError, newBoxParams } from './index';
import { svgPathToPolylines } from './svgPath';

const params: BoxParams = {
    style: 'octagon-flip-top', length: 250, width: 250, depth: 50, thickness: 1.5, unit: 'mm', construction: 'corrugated',
};
const file = 'octagon-flip-top-158080-e-1.5mm-reference.dxf';

it('compares the three exported layers to the independently sampled 158080 PDF', { timeout: 30000 }, () => {
    const preset = catalogueMeasurement({ ...params, construction: 'folding' }, 'octagon-flip-top')!;
    expect(preset.material).toBe('corrugated-e');
    expect(preset.params).toEqual({ ...params, measuredPaperPreset: true });
    const fresh = drawingForMaterial(newBoxParams(preset.params), preset.material);
    expect(isManufactureTemplate(fresh, preset.material)).toBe(true);
    const sheet = generateDieline(fresh);
    const report = compareDielineDxf(readFileSync('resources/js/fixtures/dielines/' + file, 'utf8'), dielineToDxf(sheet), 0.02);
    if (process.env.DIELINE_LAYER_LOG) console.log(file, JSON.stringify(report));
    expect(report.layers).toMatchObject({
        cut: { status: 'sampled match' },
        crease: { status: 'sampled match' },
        bleed: { status: 'sampled match' },
    });
    expect(sheet.bleed).toBe(5);
    const without = generateDieline({ ...fresh, flapSizes: { bleed: 0 } });
    expect(without.bleedPath).toBe('');
    expect(dielineToDxf(without)).not.toContain('\n8\nBLEED\n');
});

it('limits 158080 to its measured stock and dimensions in either unit', () => {
    const inches = generateDieline({ ...params, unit: 'in', length: 9.8425, width: 9.8425, depth: 1.9685, thickness: .0591 });
    expect(inches.cutPath).toEqual(generateDieline(params).cutPath);
    for (const changed of [
        { length: 260 }, { width: 245 }, { depth: 53 }, { thickness: 1.6 }, { measuredEditorStock: 'corrugated-f' },
        { options: { window: true } }, { flapSizes: { bleed: 3 } }, { flapSizes: { lockLength: 10 } },
    ]) expect(() => generateDieline({ ...params, ...changed })).toThrow(InvalidParamsError);
});

it('retains the eight open wing cuts, thumb slit, four closed slots and split score runs', () => {
    const sheet = generateDieline(params);
    expect(sheet.overallSize).toEqual({ width: 645.414214, height: 347 });
    const cuts = svgPathToPolylines(sheet.cutPath);
    expect(cuts).toHaveLength(14);
    expect(cuts[0].closed).toBe(true);
    expect(cuts.slice(1, 10).every(c => !c.closed)).toBe(true);
    expect(cuts.slice(10).every(c => c.closed)).toBe(true);
    expect(sheet.creasePaths).toHaveLength(34);
    expect(sheet.panels.filter(p => p.hingeGaps?.length)).toHaveLength(4);
    expect(sheet.panels.find(p => p.id === 'lid-tuck')!.slits).toHaveLength(cuts[9].pts.length - 1);
    const net = area(cuts[0].pts) - cuts.slice(10).reduce((n, c) => n + area(c.pts), 0);
    expect(sheet.panels.reduce((n, p) => n + area(p.polygon), 0)).toBeCloseTo(net, 3);
});

it('folds one connected local net, seats all four tongues and closes the lid over the tucks', { timeout: 30000 }, () => {
    const { panels } = generateDieline(params);
    expect(panels).toHaveLength(29);
    const tree = buildFoldTree(panels);
    expect(tree).toHaveLength(1);
    const closed = panelMatrices(tree, 1);
    expect(closed.size).toBe(29);
    const heights = (id: string) => panels.find(p => p.id === id)!.polygon.map(p => toWorld(p).applyMatrix4(closed.get(id)!).y);
    for (const y of heights('lid')) expect(y).toBeCloseTo(50.5, 5);
    for (const id of ['lid-near', 'lid-far', 'lid-tuck']) expect(Math.min(...heights(id))).toBeCloseTo(3.5, 1);
    for (let i = 0; i < 4; i++) {
        const tip = Math.min(...heights('diagonal-' + i + '-lock'));
        expect(tip).toBeGreaterThan(-1.6);
        expect(tip).toBeLessThan(-1.5);
    }
    expect(foldClashes(panels, .01, { planeTol: .025, insideMargin: .1 })).toEqual([]);
});
