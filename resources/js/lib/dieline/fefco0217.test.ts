import { describe, expect, it } from 'vitest';
import { flapMarks } from '../../components/editor/flapAnnotations';
import type { BoxParams } from '../../types/design';
import { buildFoldTree, panelMatrices, styleOrientation } from '../three/foldTree';
import { bounds, flapFields, generateDieline, isStyleSupported } from './index';
import { dielineToDxf } from '../export/dxf';
import DxfParser from 'dxf-parser';
import { readFileSync } from 'node:fs';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { boxStock } from '../three/boxStock';
import { thicknessRange } from '../three/materials';
import { pickerMaterialGroups } from '../../components/editor/pickerMaterialGroups';
import { fefco0217SizeModes } from './size';
import { dielineToSvg } from '../export/svg';
import { buildOverallDimensionSpecs, pickBasicDimensions } from '../../components/editor/dielineAnnotations';
import { buildPrintPdf } from '../export/pdf';

const params: BoxParams = { style: 'fefco-0217', length: 300, width: 150, depth: 180, thickness: 1.5, unit: 'mm', construction: 'folding', options: { bottom: 'snap-lock' } };

// Phase 3 re-check 2026-12-25 (Chrome, Pacdora 112310 default): E-flute
// t=1.5 with custom-thickness range label (1.1~2mm), Manufacture
// 302 x 152 x 182, design arrows 952 x 439 mm -- matches the recorded
// preset. Custom-corrugated range/max, t=0.8/1.1 and E t=2 cut/crease,
// inner/outer across thicknesses and flap min/max were NOT re-verified
// that day (shared-Chrome contention; Free plan locks flap parameters).

describe('FEFCO 0217 variation', () => {
    it('generates the handle panels, snap-lock flaps and green measurements', () => {
        expect(isStyleSupported(params.style)).toBe(true);
        const result = generateDieline(params);
        const dxf = new DxfParser().parseSync(dielineToDxf(result));
        expect(dxf?.entities.some((entity) => entity.layer === 'BLEED' && entity.type === 'LINE')).toBe(true);
        expect(result.panels.map((p) => p.id)).toEqual(expect.arrayContaining(['handle-back', 'handle-front', 'top-gable-1', 'top-gable-2', 'bottom-front-tab']));
        expect(flapFields(params).fefcoHandle.value).toBe(75.5);
        expect(flapMarks(result, params, 'outside', null).map((m) => m.key)).toEqual(expect.arrayContaining(['fefcoGlue', 'fefcoSnap', 'fefcoHandle', 'fefcoSlot', 'fefcoOffset', 'bleed']));
        const bleed = flapMarks(result, params, 'outside', null).find((m) => m.key === 'bleed')!;
        expect(bleed.to!.x).toBeCloseTo(bounds(result.panels.map((p) => p.polygon)).maxX + 5, 3);
        const tree = buildFoldTree(result.panels);
        expect(panelMatrices(tree, 1).size).toBeGreaterThan(0);
        expect(styleOrientation('fefco-0217').angleTo(styleOrientation('gable'))).toBeCloseTo(0, 6);
    });
});

it('matches the supplied 112310 E-flute DXF at the recorded manufacture settings', { timeout: 60000 }, () => {
    const measured: BoxParams = { ...params, length:302, width:152, depth:182, construction:'corrugated', measuredPaperPreset:true, measuredEditorStock:'corrugated-e' };
    const source = readFileSync('resources/js/fixtures/dielines/fefco-112310-302x152x182-e-1.5mm-reference.dxf', 'utf8');
    const comparison = compareDielineDxf(source, dielineToDxf(generateDieline(measured)), .02);
    const layers = comparison.layers as Record<string, { status: string }>;
    for (const layer of ['cut','crease','bleed'] as const) expect(layers[layer].status, layer).toBe('sampled match');
    expect(comparison.referenceOverallMm).toEqual({ width:952, height:439 });
    const tree = buildFoldTree(generateDieline(measured).panels);
    for (const progress of [0, .5, 1]) expect([...panelMatrices(tree, progress).values()].every(m => m.elements.every(Number.isFinite))).toBe(true);
    expect(generateDieline({ ...measured, length:303 }).cutPath).not.toEqual(generateDieline(measured).cutPath);
});

it('selects the measured profile for the new catalogue entry without changing saved designs', () => {
    const defaults: BoxParams = { ...params, length:302, width:152, depth:182, construction:'corrugated', options:undefined };
    const selected = catalogueMeasurement(defaults, 'fefco-0217-carrying-handle')!;
    expect(selected.material).toBe('corrugated-e');
    expect(isManufactureTemplate(selected.params, selected.material)).toBe(true);
    expect(drawingForMaterial(selected.params, selected.material).measuredEditorStock).toBe('corrugated-e');
    expect(generateDieline(drawingForMaterial(selected.params, selected.material)).overallSize).toEqual({ width:952, height:439 });
    expect(defaults.measuredPaperPreset).toBeUndefined();
});

it('does not reuse the recorded drawing after a size or stock edit', { timeout: 60000 }, () => {
    const measured: BoxParams = { ...params, length:302, width:152, depth:182, construction:'corrugated', measuredPaperPreset:true, measuredEditorStock:'corrugated-e' };
    const original = generateDieline(measured).cutPath;
    for (const edited of [
        { ...measured, length:303.5 }, { ...measured, width:154 }, { ...measured, depth:185 },
        { ...measured, measuredEditorStock:'corrugated-b', thickness:3 },
        { ...measured, flapSizes:{ fefcoGlue:35 } },
    ]) expect(generateDieline(edited).cutPath).not.toBe(original);
});

it('lists supported single-wall flutes and disables multiwall flutes', () => {
    expect(boxStock(params, 'kraft-120g')).toBe('greyed');
    // Live Pacdora recheck 2026-12-28: B/C/BE/A are selectable after the
    // material picker settles; multiwall grades remain disabled.
    for (const grade of ['bb', 'bc', 'ab', 'ac', 'aa', 'bcb', 'bac', 'baa', 'aca', 'aaa'])
        expect(boxStock(params, `corrugated-${grade}`), grade).toBe('greyed');
    for (const grade of ['n', 'f', 'e', 'b', 'c', 'be', 'a', 'custom'])
        expect(boxStock(params, `corrugated-${grade}`), grade).toBe('on');
    expect(boxStock(params, 'kraft-120g')).toBe('greyed');
    for (const stock of ['white-210g', 'white-400g', 'white-custom', 'kraft-190g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom'])
        expect(boxStock(params, stock), stock).toBe('on');
    expect(thicknessRange(params, 'corrugated-e')).toEqual({ min: 1.1, max: 2, fixed: false });
    expect(thicknessRange(params, 'corrugated-custom')).toEqual({ min: .8, max: 5, fixed: false });
    // All 11 changeable-thickness ranges recorded on Pacdora 112310.
    const ranges: [string, number, number][] = [
        ['white-custom', .2, .8], ['kraft-custom', .2, .8], ['art-custom', .2, .5],
        ['corrugated-n', .8, 1], ['corrugated-f', 1, 1.2], ['corrugated-e', 1.1, 2],
        ['corrugated-b', 2.5, 3], ['corrugated-c', 3.5, 4], ['corrugated-be', 4, 5],
        ['corrugated-a', 4.5, 5], ['corrugated-custom', .8, 5],
    ];
    for (const [stock, min, max] of ranges)
        expect(thicknessRange(params, stock), stock).toEqual({ min, max, fixed: false });
    // Custom selections start at the recorded calipers, not a clamped carry-over.
    const measured: BoxParams = { ...params, length: 302, width: 152, depth: 182, construction: 'corrugated', measuredPaperPreset: true };
    expect(catalogueCaliper(measured, 'white-custom')).toBe(.5);
    expect(catalogueCaliper(measured, 'kraft-custom')).toBe(.5);
    expect(catalogueCaliper(measured, 'art-custom')).toBe(.2);
    expect(catalogueCaliper(measured, 'corrugated-custom')).toBe(1.5);
    const options = pickerMaterialGroups(params).flatMap(group => group.items);
    for (const grade of ['bb', 'bc', 'ab', 'ac', 'aa', 'bcb', 'bac', 'baa', 'aca', 'aaa'])
        expect(options.find(option => option.value === `corrugated-${grade}`)?.disabled, grade).toBe(true);
    for (const grade of ['n', 'f', 'e', 'b', 'c', 'be', 'a', 'custom'])
        expect(options.find(option => option.value === `corrugated-${grade}`)?.disabled, grade).toBe(false);
    expect(options.find(option => option.value === 'kraft-120g')?.disabled).toBe(true);
});

it('changes the default dieline when selecting each supported material and retains manufacture sizing', { timeout: 120000 }, () => {
    const defaults: BoxParams = { ...params, length:302, width:152, depth:182, construction:'corrugated', measuredPaperPreset:true };
    // [stock, default thickness, overall width, overall height, recorded
    // crease length from that stock's recorded drawing].
    const cases: [string, number, number, number, number][] = [
        ['white-210g', .27, 952.5, 440, 3202.75], ['white-250g', .35, 952.5, 440, 3202.56],
        ['white-300g', .42, 952.5, 440, 3202.39], ['white-350g', .5, 952.5, 440, 3199.48],
        ['white-400g', .55, 952.5, 440, 3199.36], ['white-custom', .5, 952.5, 440, 3199.48],
        ['kraft-190g', .26, 952.5, 440, 3202.77], ['kraft-250g', .33, 952.5, 440, 3202.61],
        ['kraft-350g', .46, 952.5, 440, 3202.29], ['kraft-custom', .5, 952.5, 440, 3199.48],
        ['art-200g', .2, 952.5, 440, 3202.92], ['art-350g', .32, 952.5, 440, 3202.63],
        ['art-custom', .2, 952.5, 440, 3202.92],
        ['corrugated-n', 1, 952, 439, 3197.27], ['corrugated-f', 1.2, 952, 439, 3196.80],
        ['corrugated-e', 1.5, 952, 439, 3190.78], ['corrugated-custom', 1.5, 952, 439, 3190.78],
        ['corrugated-b', 3, 952, 437, 3179.66],
        ['corrugated-c', 4, 952, 436, 3173.15],
        ['corrugated-be', 4, 952, 436, 3173.15],
        ['corrugated-a', 5, 951, 435, 3163.67],
    ];
    for (const [stock, thickness, width, height, crease] of cases) {
        const drawing = drawingForMaterial({ ...defaults, thickness }, stock);
        expect(isManufactureTemplate(drawing, stock), stock).toBe(true);
        const result = generateDieline(drawing);
        expect(result.overallSize, stock).toEqual({ width, height });
        const creaseLength = result.creasePaths.reduce((sum, path) => {
            const [x, y, u, v] = path.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
            return sum + Math.hypot(u - x, v - y);
        }, 0);
        expect(creaseLength, stock).toBeCloseTo(crease, 1);
    }
    const e = generateDieline(drawingForMaterial({ ...defaults, thickness:1.5 }, 'corrugated-e'));
    const n = generateDieline(drawingForMaterial({ ...defaults, thickness:1 }, 'corrugated-n'));
    expect(n.cutPath).not.toEqual(e.cutPath);
    expect(n.creasePaths).not.toEqual(e.creasePaths);
    const paper = generateDieline(drawingForMaterial({ ...defaults, thickness:.5 }, 'white-350g'));
    expect(paper.cutPath).not.toEqual(e.cutPath);
    expect(paper.creasePaths).not.toEqual(e.creasePaths);
});

it('uses the recorded drawing at a recorded caliper after a thickness edit', { timeout: 120000 }, () => {
    const defaults: BoxParams = { ...params, length:302, width:152, depth:182, construction:'corrugated', measuredPaperPreset:true };
    // Recorded geometry is thickness-only (same-caliper readings are identical
    // across stocks), so these thickness edits reuse that caliper's drawing
    // instead of the generic fallback (953 mm wide, handle 76.5 mm).
    const cases: [string, number, string, number, number, number][] = [
        ['corrugated-f', 1, 'corrugated-n', 1, 952, 439],
        ['corrugated-e', 1.2, 'corrugated-f', 1.2, 952, 439],
        ['corrugated-custom', 3, 'corrugated-b', 3, 952, 437],
        ['corrugated-custom', 5, 'corrugated-a', 5, 951, 435],
        ['white-custom', .2, 'art-custom', .2, 952.5, 440],
        ['art-custom', .5, 'white-custom', .5, 952.5, 440],
    ];
    for (const [stock, thickness, recordedStock, recordedThickness, width, height] of cases) {
        const edited = generateDieline(drawingForMaterial({ ...defaults, thickness }, stock));
        const recorded = generateDieline(drawingForMaterial({ ...defaults, thickness: recordedThickness }, recordedStock));
        expect(edited.overallSize, stock).toEqual({ width, height });
        expect(edited.cutPath, stock).toBe(recorded.cutPath);
        expect(edited.creasePaths, stock).toEqual(recorded.creasePaths);
    }
    // The E-flute 2 mm upper limit now has its own exported DXF drawing.
    expect(generateDieline(drawingForMaterial({ ...defaults, thickness:2 }, 'corrugated-e')).overallSize)
        .toEqual({ width:952, height:438 });
});

it('matches Pacdora cut, fold and bleed at E-flute 2 mm', { timeout: 60000 }, () => {
    const measured: BoxParams = { ...params, length:302, width:152, depth:182, thickness:2,
        construction:'corrugated', measuredPaperPreset:true, measuredEditorStock:'corrugated-e' };
    const source = readFileSync('resources/js/fixtures/dielines/fefco-112310-302x152x182-e-2mm-reference.dxf', 'utf8');
    const result = generateDieline(measured);
    const comparison = compareDielineDxf(source, dielineToDxf(result), .02);
    for (const layer of ['cut', 'crease', 'bleed'] as const)
        expect((comparison.layers as Record<string, { status: string }>)[layer].status, layer).toBe('sampled match');
    expect(result.overallSize).toEqual({ width:952, height:438 });
    expect(fefco0217SizeModes(measured)).toEqual({
        manufacture: { length:302, width:152, depth:182 },
        inner: { length:300, width:150, depth:180 },
        outer: { length:304, width:154, depth:186 },
    });
});

it('matches two Pacdora DXFs at the custom 320 × 180 × 200 mm size', { timeout: 120000 }, () => {
    for (const [thickness, height, file] of [
        [1.5, 495.5, 'fefco-112310-320x180x200-e-1.5mm-reference.dxf'],
        [2, 495, 'fefco-112310-320x180x200-e-2mm-reference.dxf'],
    ] as const) {
        const sample: BoxParams = { ...params, length:320, width:180, depth:200, thickness,
            construction:'corrugated', measuredPaperPreset:true, measuredEditorStock:'corrugated-e' };
        const source = readFileSync(`resources/js/fixtures/dielines/${file}`, 'utf8');
        const result = generateDieline(sample);
        const comparison = compareDielineDxf(source, dielineToDxf(result), .02);
        for (const layer of ['cut', 'crease', 'bleed'] as const)
            expect((comparison.layers as Record<string, { status: string }>)[layer].status, `${thickness} mm ${layer}`).toBe('sampled match');
        expect(result.overallSize).toEqual({ width:1044, height });
    }
});

it('keeps manufacture sizing and custom material defaults after a size edit', () => {
    const edited: BoxParams = { ...params, length:320, width:180, depth:200,
        construction:'corrugated', measuredPaperPreset:true, measuredEditorStock:'corrugated-e' };
    expect(isManufactureTemplate(edited, 'corrugated-e')).toBe(true);
    for (const [stock, thickness] of [
        ['white-custom', .5], ['kraft-custom', .5],
        ['art-custom', .2], ['corrugated-custom', 1.5],
    ] as const) expect(catalogueCaliper(edited, stock), stock).toBe(thickness);
});

it('keeps the recorded drawing on a bleed-only change and shows recorded handle heights', { timeout: 60000 }, () => {
    const measured: BoxParams = { ...params, length:302, width:152, depth:182, construction:'corrugated', measuredPaperPreset:true, measuredEditorStock:'corrugated-e' };
    const base = generateDieline(measured);
    const bleed3 = generateDieline({ ...measured, flapSizes:{ bleed:3 } });
    expect(bleed3.cutPath).toBe(base.cutPath);
    expect(bleed3.creasePaths).toEqual(base.creasePaths);
    expect(bleed3.overallSize).toEqual(base.overallSize);
    expect(bleed3.bleed).toBe(3);
    expect(bleed3.bleedPath).not.toBe(base.bleedPath);
    // Recorded 112310 handle-panel heights, not the generic W/2 + 0.5 = 76.5.
    expect(flapFields(measured).fefcoHandle.value).toBe(75.5);
    expect(flapFields({ ...measured, thickness:.5 }).fefcoHandle.value).toBe(76);
    // Live Chrome 2026-12-25: E-flute at its 2 mm top, H1 75.
    expect(flapFields({ ...measured, thickness:2 }).fefcoHandle.value).toBe(75);
    expect(flapFields({ ...measured, thickness:3 }).fefcoHandle.value).toBe(74.5);
    expect(flapFields({ ...measured, thickness:5 }).fefcoHandle.value).toBe(73.5);
});

it('keeps the recorded handle height in the generator after a flap edit leaves the recorded drawing', () => {
    const measured: BoxParams = { ...params, length:302, width:152, depth:182, construction:'corrugated', measuredPaperPreset:true, measuredEditorStock:'corrugated-e' };
    const handleHeight = (p: BoxParams) => bounds([generateDieline(p).panels.find(panel => panel.id === 'handle-back')!.polygon]).height;
    // A glue-flap edit drops the recorded cut/crease; the handle panel must
    // stay at the recorded 75.5 mm (E-flute) / 74.5 mm (B-flute), not 76.5 mm.
    expect(handleHeight({ ...measured, flapSizes:{ fefcoGlue:35 } })).toBeCloseTo(75.5, 6);
    expect(handleHeight({ ...measured, thickness:2, flapSizes:{ fefcoGlue:35 } })).toBeCloseTo(75, 6);
    expect(handleHeight({ ...measured, thickness:3, measuredEditorStock:'corrugated-b', flapSizes:{ fefcoGlue:35 } })).toBeCloseTo(74.5, 6);
});

it('shows the recorded K1, Offset and N-flute reference flap values', () => {
    const measured: BoxParams = { ...params, length:302, width:152, depth:182, construction:'corrugated', measuredPaperPreset:true, measuredEditorStock:'corrugated-e' };
    // Pacdora 112310 E-flute: G45 K1 30 H1 75.5 H4 25 Offset1.5 Bleed5.
    const e = flapFields(measured);
    expect(e.fefcoGlue.value).toBe(45);
    expect(e.fefcoSnap.value).toBe(30);
    expect(e.fefcoSlot.value).toBe(25);
    expect(e.fefcoOffset.value).toBe(1.5);
    expect(e.bleed.value).toBe(5);
    expect(e.fefcoK3.value).toBe(29.5);
    expect(e.fefcoBR.value).toBe(1);
    expect(e.fefcoRY.value).toBe(0.7);
    expect(e.fefcoHX.value).toBe(3);
    // Full recorded E-flute flap list: GT15 S1 0 MT0 MR8 MR1 0 H1 75.5
    // HR13 SW90 SD30 SP38 HT30 R1 0.5 R1 HR1 20 (H4 is fefcoSlot above).
    expect(e.fefcoHandle.value).toBe(75.5);
    for (const [key, value] of [['fefcoGT', 15], ['fefcoS1', 0], ['fefcoMT', 0], ['fefcoMR', 8],
        ['fefcoMR1', 0], ['fefcoHR', 13], ['fefcoSW', 90], ['fefcoSD', 30], ['fefcoSP', 38],
        ['fefcoHT', 30], ['fefcoR1', 0.5], ['fefcoR', 1], ['fefcoHR1', 20]] as const)
        expect(e[key].value, key).toBe(value);
    // Recorded crease length at E-flute 1.5 mm is 3190.78 mm. The recorded
    // cut stat (4324.58 mm) is not asserted: the recorded cut geometry
    // itself measures about 4326.76 mm, so Pacdora's counting differs;
    // the geometry is kept verbatim and DXF-sampled above instead.
    const creaseLength = generateDieline(measured).creasePaths.reduce((sum, path) => {
        const [x, y, u, v] = path.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
        return sum + Math.hypot(u - x, v - y);
    }, 0);
    expect(creaseLength).toBeCloseTo(3190.78, 1);
    // Recorded HX slot width widens on the greyed thick calipers (saved
    // designs): B 6, C/BE 8, A 10, matching the generator's slot.
    expect(flapFields({ ...measured, thickness:3, measuredEditorStock:'corrugated-b' }).fefcoHX.value).toBe(6);
    expect(flapFields({ ...measured, thickness:4, measuredEditorStock:'corrugated-c' }).fefcoHX.value).toBe(8);
    expect(flapFields({ ...measured, thickness:5, measuredEditorStock:'corrugated-a' }).fefcoHX.value).toBe(10);
    // N-flute 1 mm: K3 30, BR 0.5, RY 0.3, Offset 1.
    const n = flapFields({ ...measured, thickness:1, measuredEditorStock:'corrugated-n' });
    expect(n.fefcoSnap.value).toBe(30);
    expect(n.fefcoOffset.value).toBe(1);
    expect(n.fefcoK3.value).toBe(30);
    expect(n.fefcoBR.value).toBe(0.5);
    expect(n.fefcoRY.value).toBe(0.3);
    // Recorded drawings: paper and F-flute share K3 30 / BR 0.5, with
    // Offset equal to the board thickness (0.5 / 1.2), not E-flute values.
    const paper = flapFields({ ...measured, thickness:.5, measuredEditorStock:'white-350g' });
    expect(paper.fefcoOffset.value).toBe(0.5);
    expect(paper.fefcoK3.value).toBe(30);
    expect(paper.fefcoBR.value).toBe(0.5);
    expect(paper.fefcoHandle.value).toBe(76);
    const f = flapFields({ ...measured, thickness:1.2, measuredEditorStock:'corrugated-f' });
    expect(f.fefcoOffset.value).toBe(1.2);
    expect(f.fefcoK3.value).toBe(30);
    expect(f.fefcoBR.value).toBe(0.5);
    expect(f.fefcoHandle.value).toBe(75.5);
    // Live Chrome 2026-12-25, E-flute at its 2 mm top (Details, locked):
    // G45 K1 30 H1 75 H4 25 Offset1 Bleed5, canvas HX4 K3 29.5 BR1 RY0.7.
    const e2 = flapFields({ ...measured, thickness:2 });
    expect(e2.fefcoGlue.value).toBe(45);
    expect(e2.fefcoSnap.value).toBe(30);
    expect(e2.fefcoHandle.value).toBe(75);
    expect(e2.fefcoSlot.value).toBe(25);
    expect(e2.fefcoOffset.value).toBe(1);
    expect(e2.bleed.value).toBe(5);
    expect(e2.fefcoHX.value).toBe(4);
    expect(e2.fefcoK3.value).toBe(29.5);
    expect(e2.fefcoBR.value).toBe(1);
    expect(e2.fefcoRY.value).toBe(0.7);
});

it('places the inner dimension arrows on the recorded 302 / 152 / 182 panels per material', { timeout: 60000 }, () => {
    const measured: BoxParams = { ...params, length:302, width:152, depth:182, construction:'corrugated', measuredPaperPreset:true };
    for (const [stock, thickness] of [['white-350g', .5], ['corrugated-n', 1], ['corrugated-f', 1.2], ['corrugated-e', 1.5], ['corrugated-custom', 1.5]] as const) {
        const drawing = drawingForMaterial({ ...measured, thickness }, stock);
        const result = generateDieline(drawing);
        const back = bounds([result.panels.find(panel => panel.id === 'back')!.polygon]);
        const side = bounds([result.panels.find(panel => panel.id === 'side-1')!.polygon]);
        // Manufacture panels the green arrows span: length, width, depth.
        expect(back.width, stock).toBeCloseTo(302, 6);
        expect(back.height, stock).toBeCloseTo(182, 6);
        expect(side.width, stock).toBeCloseTo(152, 6);
        expect(side.minX, stock).toBeCloseTo(back.maxX, 6);
        expect(side.maxY, stock).toBeCloseTo(back.maxY, 6);
    }
});

it('gives Pacdora inner/outer size modes and labels exports Manufacture', () => {
    const measured: BoxParams = { ...params, length:302, width:152, depth:182, construction:'corrugated', measuredPaperPreset:true, measuredEditorStock:'corrugated-e' };
    expect(fefco0217SizeModes(measured)).toEqual({
        manufacture: { length:302, width:152, depth:182 },
        inner: { length:300, width:150, depth:180 },
        outer: { length:303, width:153, depth:184.5 },
    });
    const svg = dielineToSvg(generateDieline(measured), { params: measured });
    expect(svg).toContain('Manufacture L 302');
    expect(svg).not.toContain('Inside L 302');
    // SVG overall dimensions and bleed layer at the E-flute design size.
    expect(svg).toContain('952 mm');
    expect(svg).toContain('439 mm');
    expect(svg).toContain('id="Bleed"');
    // DXF carries cut/crease plus the 5 mm bleed on its own layer.
    const dxf = dielineToDxf(generateDieline(measured));
    // The DXF fold layer is FOLD (as in dxf.test and the export menu);
    // CREASE is the SVG/PDF layer name for the same lines.
    for (const layer of ['CUT', 'FOLD', 'BLEED']) expect(dxf).toContain(layer);
});

it('uses the screen-read 112310 size changes when E-flute thickness changes', () => {
    for (const [thickness, inner, outer] of [
        [1.1, [301, 151, 181], [303.2, 153.2, 184.3]],
        [1.5, [300, 150, 180], [303, 153, 184.5]],
        [1.6, [300, 150, 180], [303.4, 153.4, 185.1]],
        [1.8, [300, 150, 180], [303.6, 153.6, 185.4]],
        [2, [300, 150, 180], [304, 154, 186]],
    ] as const) {
        const sizes = fefco0217SizeModes({ length: 302, width: 152, depth: 182, thickness, unit: 'mm' });
        expect(Object.values(sizes.inner), `inner at ${thickness} mm`).toEqual(inner);
        expect(Object.values(sizes.outer), `outer at ${thickness} mm`).toEqual(outer);
    }
});

it('labels manufacture, inner and outer arrows and the overall sheet per size mode', async () => {
    const measured: BoxParams = { ...params, length:302, width:152, depth:182, construction:'corrugated', measuredPaperPreset:true, measuredEditorStock:'corrugated-e' };
    const result = generateDieline(measured);
    // Manufacture arrows span the back (302 across, 182 down) and side-1 (152).
    for (const side of ['outside', 'inside'] as const) {
        expect(pickBasicDimensions(result, side, measured).map((s) => [s.orientation, s.valueMm])).toEqual([
            ['horizontal', 302], ['horizontal', 152], ['vertical', 182],
        ]);
        // Pacdora keeps the entered arrow labels in both modes; the
        // interpreted manufacture size and sheet change separately.
        const inner = pickBasicDimensions(result, side, { ...measured, fefco0217SizeMode: 'inside' });
        expect(inner.map((s) => s.valueMm)).toEqual([302, 152, 182]);
        expect(inner[0].x2 - inner[0].x1).toBeCloseTo(302, 6);
        expect(inner[2].y2 - inner[2].y1).toBeCloseTo(182, 6);
        const outer = pickBasicDimensions(result, side, { ...measured, fefco0217SizeMode: 'outer' });
        expect(outer.map((s) => s.valueMm)).toEqual([302, 152, 182]);
        expect(outer[0].x2 - outer[0].x1).toBeCloseTo(302, 6);
        expect(outer[2].y2 - outer[2].y1).toBeCloseTo(182, 6);
    }
    // Overall arrows read the E-flute design sheet, 952 x 439.
    expect(buildOverallDimensionSpecs(result).map((s) => s.valueMm)).toEqual([952, 439]);
    // The PDF specification sheet builds at that sheet size with bleed.
    const pdf = await buildPrintPdf([{ name: 'FEFCO 0217', result, artwork: null }], { title: 'FEFCO 0217', params: measured });
    expect(pdf.length).toBeGreaterThan(1000);
    expect(new TextDecoder().decode(pdf.slice(0, 4))).toBe('%PDF');
});
