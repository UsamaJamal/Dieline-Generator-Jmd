import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import { dielineToDxf } from '../export/dxf';
import { foldClashes, summariseClashes } from '../three/foldCollisions';
import { hasCorrugatedCore, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial, isManufactureTemplate } from './catalogueMeasurements';
import { sampleSvg, editorDxf, maxGap } from './editorSvgReference';
import { buildAssembly, DRAWER_STEPS } from '../three/assembly';
import { pieceWorldBounds } from '../three/cameraFraming';
import { signedArea } from './geometry';
import { sheetBoxes } from './result';
import { extractPart, generateDieline, newBoxParams } from './index';
import rows from './reference/gift-sleeve-128022-editor.json';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const row = rows['128022'];
const slug = 'gift-sleeve-box';
const seed = added[slug] as BoxParams;
const initial = catalogueMeasurement(seed, slug)!;
const fresh = newBoxParams(initial.params);
const stock = 'white-350g';
registerMaterials(snapshot.materials.map(m => ({
    ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0,
})) as RegisteredMaterial[]);
const choices = pickerMaterialGroups(fresh).flatMap(group => group.items).filter(item => !item.disabled);
const sheet = generateDieline(drawingForMaterial(fresh, stock));
const cuts = sampleSvg(row.cut);
const bleeds = sampleSvg(row.bleed);
const parts = ['drawer', 'sleeve'] as const;

it('128022 only selects the captured White 350 profile on the fresh 200.6 × 110.6 × 51 mm preset', { timeout: 60_000 }, () => {
    expect(row.slug).toBe(slug);
    expect(row.input).toEqual([fresh.length, fresh.width, fresh.depth, fresh.thickness]);
    expect(row.material).toBe(stock);
    expect(initial.material).toBe(stock);
    expect(choices).toHaveLength(20);
    expect(catalogueMeasurement(seed, 'unrelated')).toBeUndefined();
    expect(catalogueMeasurement({ ...seed, depth: 60 }, slug)).toBeUndefined();
    expect(drawingForMaterial(seed, stock)).toEqual(seed);
    for (const variant of [seed, { ...fresh, length: 300 }, { ...fresh, thickness: 1.6 }, { ...fresh, flapSizes: { bleed: 6 } }]) {
        const saved = { ...variant, measuredPaperPreset: undefined };
        expect(generateDieline(drawingForMaterial(variant, stock))).toEqual(generateDieline(saved));
    }
    const manual = { ...fresh, thickness: .473 };
    expect(generateDieline(drawingForMaterial(manual, 'white-custom'))).toEqual(generateDieline({ ...seed, thickness: .473 }));
    const inch: BoxParams = { ...fresh, unit: 'in', length: 7.8976, width: 4.3543, depth: 2.0079, thickness: .0197 };
    expect(generateDieline(drawingForMaterial(inch, stock))).toEqual(sheet);
});

it('128022 switches to E-flute and restores the White 350 slots, caliper and fold sequence', () => {
    const store = useEditorStore.getState();
    store.loadDesign({ ...store.design, material: stock, source: { kind: 'parametric', params: fresh } });
    for (const name of ['corrugated-e', stock]) {
        const choice = choices.find(item => item.value === name)!;
        store.setMaterial(name, catalogueCaliper(fresh, name, choice.thicknessMm)!);
        const { source, material } = useEditorStore.getState().design;
        if (source.kind !== 'parametric') throw new Error('Expected a parametric box');
        expect(material).toBe(name);
        expect(source.params.construction).toBe('folding');
        expect(source.params.thickness).toBe(name === stock ? .5 : 1.5);
        expect(isManufactureTemplate(source.params, material)).toBe(true);
        expect(hasCorrugatedCore(material, source.params.construction)).toBe(name !== stock);
        const result = generateDieline(drawingForMaterial(source.params, material));
        if (name === stock) expect(result).toEqual(sheet);
        else {
            expect(result.cutPath).not.toBe(sheet.cutPath);
            expect(result.panels).not.toEqual(sheet.panels);
            expect(result.dxfBleed).toBe(true);
        }
    }
});

it('128022 reproduces the sleeve, glue flap, four hooked ears, gusset slits and all 34 printable faces', () => {
    const pieces = sheetBoxes(sheet);
    expect(pieces.map(p => p.part)).toEqual(parts);
    for (const [i, part] of pieces.entries()) {
        expect(part.width).toBeCloseTo(row.parts[i][0], 5);
        expect(part.height).toBeCloseTo(row.parts[i][1], 5);
    }
    expect(pieces[1].x - pieces[0].width).toBeCloseTo(20, 5);
    expect(pieces[1].y).toBeCloseTo(72, 5);
    expect(cuts.filter(c => c.closed)).toHaveLength(2);
    expect(cuts.filter(c => !c.closed)).toHaveLength(8);
    const ids = [
        'base', 'wall-left', 'rim-left', 'inner-left', 'tab-left', 'wall-right', 'rim-right', 'inner-right', 'tab-right',
        'rim-back', 'inner-back', 'tab-back', 'ear-back-left', 'ear-back-right',
        'rim-front', 'inner-front', 'tab-front', 'ear-front-left', 'ear-front-right',
        'sleeve-top', 'sleeve-back', 'sleeve-front', 'sleeve-bottom', 'sleeve-glue',
        'wall-back', 'gusset-back-left', 'gusset-left-back', 'gusset-back-right', 'gusset-right-back',
        'wall-front', 'gusset-front-left', 'gusset-left-front', 'gusset-front-right', 'gusset-right-front',
    ];
    expect(ids).toHaveLength(row.faces.length);
    expect(sheet.panels).toHaveLength(ids.length);
    for (const [i, id] of ids.entries()) {
        const poly = sheet.panels.find(p => p.id === id)!.polygon;
        const outline = sampleSvg(row.faces[i])[0].points;
        expect(Math.max(maxGap(outline, poly), maxGap(poly, outline)), id).toBeLessThan(.01);
    }
    // The SVG also contains a one-nanometre mark in the centre of the
    // unbroken top face. Keep it in the fixture, separate from fold lines.
    const [x, y, u, v] = row.centerMarker;
    expect(row.centerMarker).toEqual([575.15, 180.8, 575.150001, 180.8]);
    expect(Math.hypot(u - x, v - y)).toBeCloseTo(.000001, 9);
    const top = sampleSvg(row.faces[19])[0].points;
    expect((top[0].x + top[2].x) / 2).toBeCloseTo(x, 6);
    expect((top[0].y + top[2].y) / 2).toBeCloseTo(y, 6);
    expect(row.scores).toHaveLength(36);
    expect(sheet.creasePaths).toHaveLength(32); // Four collinear overlaps are merged.
});

it('128022 keeps the gussets clear of the floor and only slides the sleeve over the folded tray', { timeout: 60_000 }, () => {
    const assembly = (p: number) => buildAssembly(fresh.style, sheet, p, .5);
    const flat = assembly(0);
    const [tray, sleeve] = flat.map(pieceWorldBounds);
    expect(tray.min.x - sleeve.max.x).toBeCloseTo(20, 5);
    for (const axis of [0, 1, 2]) expect(flat[0].position[axis]).toBeCloseTo(flat[1].position[axis], 5);
    for (const piece of flat) {
        const panels = piece.result.panels;
        const area = (ps: typeof panels) => ps.reduce((a, p) => a + Math.abs(signedArea(p.polygon)), 0);
        expect(area(panels)).toBeCloseTo(area(sheet.panels.filter(p => p.part === piece.key)), 5);
        expect(summariseClashes(foldClashes(panels, .002, { planeTol: .01, insideMargin: .025 }))).toEqual([]);
    }
    let previous = -Infinity;
    for (let i = 0; i <= 100; i++) {
        const p = DRAWER_STEPS.slide[0] + (1 - DRAWER_STEPS.slide[0]) * i / 100;
        const moving = assembly(p);
        expect(moving.map(piece => piece.fold)).toEqual([1, 1]);
        const [inside, outside] = moving.map(pieceWorldBounds);
        expect(outside.min.x).toBeGreaterThan(previous);
        previous = outside.min.x;
        if (!i) expect(outside.max.x).toBeLessThan(inside.min.x);
        for (const axis of ['x', 'y', 'z'] as const) {
            if (axis === 'x' && i < 100) continue;
            expect(inside.min[axis] - outside.min[axis]).toBeGreaterThan(.5);
            expect(outside.max[axis] - inside.max[axis]).toBeGreaterThan(.5);
        }
    }
});

it('128022 exports drawer and sleeve separately in their own coordinate systems with a 3 mm bleed', () => {
    for (const [i, part] of parts.entries()) {
        const inside = (x: number) => (x > 460) === (part === 'sleeve');
        const source = editorDxf(cuts.filter(c => inside(c.points[0].x)), row.scores.filter(s => inside(s[0])), [bleeds[i]], row.bleedMm);
        const result = compareDielineDxf(source, dielineToDxf(extractPart(sheet, part)), .02);
        for (const size of [result.referenceOverallMm, result.candidateOverallMm]) {
            expect(size.width).toBeCloseTo(row.parts[i][0], 5);
            expect(size.height).toBeCloseTo(row.parts[i][1], 5);
        }
        for (const layer of ['cut', 'crease', 'bleed']) {
            expect(result.layers[layer].status, part + ' ' + layer).toBe('sampled match');
        }
    }
});

it('128022 White 350 DXF matches measured cuts, both sets of scores and the 3 mm bleed', () => {
    expect(sheet.dxfBleed).toBe(true);
    expect(sheet.bleed).toBe(row.bleedMm);
    const source = editorDxf(cuts, row.scores, sampleSvg(row.bleed), row.bleedMm);
    const result = compareDielineDxf(source, dielineToDxf(sheet), .02);
    for (const size of [result.referenceOverallMm, result.candidateOverallMm, sheet.overallSize]) {
        expect(size.width).toBeCloseTo(row.w, 5);
        expect(size.height).toBeCloseTo(row.h, 5);
    }
    const maxErrorMm = Object.fromEntries(['cut', 'crease', 'bleed'].map(key => {
        const layer = result.layers[key];
        expect(layer.status, key + ' ' + JSON.stringify(layer)).toBe('sampled match');
        const max = Math.max(layer.referenceToCandidate.maxMm, layer.candidateToReference.maxMm);
        return [key, Math.ceil(max * 1e6) / 1e6];
    }));
    const report = { ['128022/' + slug + '/' + stock]: {
        input: row.input, mode: 'Manufacture', bleed: row.bleedMm,
        source: 'editor-svg', test: 'giftSleeve128022Editor.test.ts', maxErrorMm,
    } };
    if (process.env.GIFT_SLEEVE_REPORT) writeFileSync(process.env.GIFT_SLEEVE_REPORT, JSON.stringify(report, null, 2) + '\n');
});
