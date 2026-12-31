import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import type { BoxParams } from '@/types/design';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { useEditorStore } from '@/store/useEditorStore';
import { dielineToDxf } from '../export/dxf';
import { registerMaterials, type RegisteredMaterial } from '../three/materials';
import { buildAssembly } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { catalogueMeasurement, catalogueCaliper, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { extractPart, generateDieline, newBoxParams, resolveFlaps } from './index';
import { sheetBoxes } from './result';
import { editorDxf, sampleSvg } from './editorSvgReference';
import { checkFoldingEditor, layersFor } from './foldingEditorChecks';
import profiles from './reference/game-160160-editor.json';

const slug = 'board-game-box-with-lid';
const seed = added[slug] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, slug)!.params);
const stock = 'corrugated-e';
const measured = drawingForMaterial(fresh, stock);
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const grades = pickerMaterialGroups(fresh).flatMap(g => g.items).filter(item => !item.disabled);

const tray = [
    'base', 'wall-back', 'inner-back', 'tab-back', 'end-back-left', 'end-back-right',
    'wall-front', 'inner-front', 'tab-front', 'end-front-left', 'end-front-right',
    'side-left', 'side-right', 'inner-left', 'inner-right', 'tab-left', 'tab-right',
    'corner-left-back', 'corner-right-back', 'corner-left-front', 'corner-right-front',
    'shoulder-back', 'shoulder-left', 'shoulder-right', 'shoulder-front',
];

it('160160 preserves the original drawing and limits DXF bleed changes to measured settings', () => {
    expect(catalogueMeasurement(seed, slug)?.material).toBe(stock);
    expect(catalogueMeasurement({ ...seed, depth: 65 }, slug)).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, flapSizes: { partGap: 18 } }, slug)).toBeUndefined();
    expect(isManufactureTemplate(measured, stock)).toBe(true);
    const custom = { ...fresh, thickness: 1.4 };
    // Pacdora enters a custom board's box in manufacture dimensions too.
    expect(isManufactureTemplate(custom, 'corrugated-custom')).toBe(true);
    const sheet = generateDieline(measured);
    expect(sheet).toEqual({ ...generateDieline(seed), dxfBleed: true });
    for (const other of [
        // Another size or thickness follows Pacdora, see customSize.test.ts.
        drawingForMaterial(seed, stock), { ...measured, flapSizes: { partGap: 18 } },
    ]) {
        const legacy = { ...other, measuredPaperPreset: undefined, measuredEditorStock: undefined };
        expect(generateDieline(other)).toEqual(generateDieline(legacy));
    }
    const noMargin = generateDieline({ ...measured, flapSizes: { bleed: 0 } });
    expect(noMargin.panels).toEqual(sheet.panels);
    for (const part of [null, 'base', 'lid']) {
        const piece = extractPart(noMargin, part);
        expect(piece.bleedPath).toBe('');
        expect(dielineToDxf(piece)).not.toContain('\n8\nBLEED\n');
    }
});

function select(material: string) {
    const grade = grades.find(g => g.value === material)!;
    const t = catalogueCaliper(fresh, material, grade.thicknessMm)!;
    useEditorStore.getState().setMaterial(material, t);
    const { design } = useEditorStore.getState();
    expect(design.material).toBe(material);
    if (design.source.kind !== 'parametric') throw new Error('Expected a parametric drawing');
    expect(design.source.params.thickness).toBe(t);
    expect(design.source.params.construction).toBe('folding');
    return drawingForMaterial(design.source.params, material);
}

it('160160 updates both blanks and lid clearance on stock changes and returns to the same E-flute drawing', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const states = [stock, 'white-350g', 'corrugated-b', stock].map(material => {
        const params = select(material);
        const sheet = generateDieline(params);
        expect(sheet.dxfBleed).toBe(true);
        const closed = buildAssembly(params.style, sheet, 1, params.thickness);
        const lid = pieceWorldBounds(closed.find(q => q.key === 'lid')!);
        return { cut: sheet.cutPath, bleed: sheet.bleedPath, lid: lid.max.x - lid.min.x, sizes: sheetBoxes(sheet) };
    });
    for (const i of [0, 1, 2]) {
        expect(states[i].cut).not.toBe(states[i + 1].cut);
        expect(states[i].bleed).not.toBe(states[i + 1].bleed);
        expect(states[i].lid).not.toBe(states[i + 1].lid);
        for (const j of [0, 1]) expect(states[i].sizes[j].width).not.toBe(states[i + 1].sizes[j].width);
    }
    expect(states[3]).toEqual(states[0]);
});

it('160160 matches the two E-flute editor blanks, individually and combined', { timeout: 60_000 }, () => {
    const row = profiles[stock];
    expect(grades).toHaveLength(21);
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, source: { kind: 'parametric', params: fresh } });
    const params = select(stock);
    expect(isManufactureTemplate(params, stock)).toBe(true);
    const input = [params.length, params.width, params.depth, params.thickness];
    expect(input).toEqual([361, 261, 52, 1.5]);
    expect(resolveFlaps(params)).toMatchObject({
        partGap: 20, lidDepth: 55, lidTab: 15, lidCornerFlap: 56, lidEndFlap: 52, bleed: 5,
    });
    const sheet = generateDieline(params);
    expect(sheet.bleed).toBe(row.bleedMm);
    const [base, lid] = sheetBoxes(sheet);
    expect(base).toEqual({ part: 'base', x: 0, y: 13, width: 606, height: 506 });
    expect(lid).toEqual({ part: 'lid', x: 626, y: 0, width: 632, height: 532 });
    expect([params.length, params.depth, params.width, base.height, lid.height, base.width, lid.width]).toEqual(row.labels);
    // The editor's last line is a one-nanometre point in the scrap gap.
    // Retain the raw line and prove it belongs to neither cut blank.
    expect(row.scores).toHaveLength(49);
    expect(row.scores[48]).toEqual([622.5, 135.5, 622.5, 135.500001]);
    expect(row.scores[48][0]).toBeGreaterThan(base.x + base.width);
    expect(row.scores[48][2]).toBeLessThan(lid.x);
    const scores = row.scores.slice(0, 48);
    const cuts = sampleSvg(row.cut), margins = sampleSvg(row.bleed);
    for (const [i, box] of [base, lid].entries()) {
        const subset = scores.slice(i * 24, i * 24 + 24);
        const part = extractPart(sheet, box.part!);
        expect(part.creasePaths).toHaveLength(24);
        layersFor(editorDxf([cuts[i]], subset, [margins[i]], row.bleedMm), dielineToDxf(part), box.width, box.height);
    }
    const faceOrder = [...tray, ...tray.map(id => 'lid-' + id)];
    const maxErrorMm = checkFoldingEditor(sheet, { ...row, scores }, faceOrder, 2);
    const proof = {
        ['160160/' + slug + '/' + stock]: {
            input, mode: 'Manufacture', bleed: row.bleedMm, source: 'editor-svg', test: 'game160160Editor.test.ts', maxErrorMm,
        },
    };
    if (process.env.GAME160160_REPORT) writeFileSync(process.env.GAME160160_REPORT, JSON.stringify(proof, null, 2) + '\n');
});
