import { afterAll, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import type { BoxParams } from '@/types/design';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import luxury from './reference/rigid-366010-180-editor.json';
import telescope from './reference/rigid-366010-200-editor.json';
import catalogue from '@/fixtures/dielines/catalogue-local-20261221.json';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import { buildAssembly } from '../three/assembly';
import { doubleDoorSizes } from './styles/rigid-double-door';
import { magneticGiftSizes } from './styles/rigid-magnetic-gift';
import { shoulderSizes } from './styles/rigid-shoulder';
import { dielineToDxf } from '../export/dxf';
import { catalogueMeasurement } from './catalogueMeasurements';
import { generateDieline, extractPart, withBoard } from './index';
import { editorDxf, sampleSvg } from './editorSvgReference';
import full from './reference/rigid-362081-editor.json';
import gift from './reference/rigid-36101102-editor.json';
import open from './reference/rigid-362080-editor.json';
import perfume from './reference/rigid-36001004-editor.json';
import shoulder from './reference/rigid-360180-editor.json';

const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);
const products: Record<string, unknown> = { ...earlier, ...catalogue.products, ...added };
type Layer = { status: string; referenceToCandidate?: { maxMm: number }; candidateToReference?: { maxMm: number } };
type Sheet = { cut: string; folds: string; bleed: string };
const families: { template: string; slug: string; input: number[]; refs: Record<string, Record<string, Sheet>> }[] = [
    { template: '366010', slug: 'rigid-lid-base', input: [200, 150, 60], refs: telescope },
    { template: '366010', slug: 'luxury-box-with-lid', input: [180, 100, 40], refs: luxury },
    { template: '36101102', slug: 'magnetic-gift-box', input: [302, 215, 76], refs: gift },
    { template: '362081', slug: 'double-door-rigid-gift-box', input: [123, 103, 41.5], refs: full },
    { template: '362080', slug: 'double-door-luxury-box', input: [123, 103, 41.5], refs: open },
    { template: '362080', slug: 'double-door-open-luxury-box', input: [123, 103, 41.5], refs: open },
    { template: '36001004', slug: 'square-double-opening-perfume-box', input: [230, 220, 60], refs: perfume },
    { template: '360180', slug: 'rigid-shoulder', input: [184, 134, 77], refs: shoulder },
];

for (const { template, slug, input, refs } of families) {
    const seed = products[slug] as BoxParams;
    const params = catalogueMeasurement(seed, slug)?.params ?? seed;
    const cores: Record<string, unknown> = {};
    it(template + ' ' + slug + ' limits the measurements to the original setup', () => {
        const edited = { ...params, ...withBoard(params, 3), length: params.length + 10 };
        const legacy = { ...edited, rigidCoreProfile: undefined };
        expect(generateDieline(edited).cutPath).toEqual(generateDieline(legacy).cutPath);
        const old = { ...seed, ...withBoard(seed, 3) };
        expect(old.rigidCoreProfile).toBeUndefined();
        if (template === '36101102') {
            expect(old.depth).toBe(seed.depth);
            expect(withBoard(params, 3, 'inside')).not.toHaveProperty('depth');
        }
    });
    for (const [core, sheets] of Object.entries(refs)) {
        it(template + ' ' + slug + ' per-piece greyboard overlays at ' + core + ' mm', { timeout: 60000 }, () => {
            const p = { ...params, ...withBoard(params, Number(core), 'manufacture') };
            expect(params.rigidCoreProfile).toBe(Number(template));
            const size = template === '36101102' ? magneticGiftSizes(p).tray
                : template === '360180' ? shoulderSizes(p).base
                : p.style === 'rigid-lid-base' ? { ...p, height: p.depth } : doubleDoorSizes(p).tray;
            expect([size.length, size.width, size.height]).toEqual(input);
            const box = generateDieline(p);
            expect(box.parts?.slice().sort()).toEqual(Object.keys(sheets).sort());
            const parts: Record<string, unknown> = {};
            for (const [part, ref] of Object.entries(sheets)) {
                const sheet = extractPart(box, part);
                const cuts = sampleSvg(ref.cut);
                const folds = ref.folds ? ref.folds.split(' ').map(s => s.split(',').map(Number)) : [];
                const margins = ref.bleed ? sampleSvg(ref.bleed) : [];
                expect(margins.length).toBe(part.endsWith('-board') ? 0 : 1);
                const pair = compareDielineDxf(editorDxf(cuts, folds, margins, 3), dielineToDxf(sheet), .02);
                const layers = pair.layers as Record<string, Layer>;
                const errors: Record<string, number | null> = {};
                for (const name of ['cut', 'crease', 'bleed']) {
                    const absent = (name === 'crease' && ['liner', 'bottom-board'].includes(part)) || (name === 'bleed' && part.endsWith('-board'));
                    const layer = layers[name];
                    expect(layer.status, part + ' ' + name + ' ' + JSON.stringify(layer)).toBe(absent ? 'absent in both; not checked' : 'sampled match');
                    errors[name] = absent ? null : Math.ceil(1e6 * Math.max(layer.referenceToCandidate?.maxMm ?? Infinity, layer.candidateToReference?.maxMm ?? Infinity)) / 1e6;
                }
                const { width, height } = pair.referenceOverallMm;
                expect(sheet.overallSize.width, part).toBeCloseTo(width, 3);
                expect(sheet.overallSize.height, part).toBeCloseTo(height, 3);
                parts[part] = { width, height, errors };
            }
            cores[core] = parts;
        });

        it(template + ' ' + slug + ' preserves the tray and closure motion at ' + core + ' mm', () => {
            const t = Number(core);
            const p = { ...params, ...withBoard(params, t, 'manufacture') };
            const box = generateDieline(p);
            const states = [0, .5, 1].map(progress => buildAssembly(p.style, box, progress, t));
            const trays = states.map(items => items.find(item => item.key === 'base')!);
            expect(trays.every(piece => piece.skin === 'outside')).toBe(true);
            expect(trays[0].position).toEqual(trays[1].position);
            expect(trays[1].position).toEqual(trays[2].position);
            const lids = states.map(items => items.find(item => item.key === 'lid')!);
            const angles = (id: string) => lids.map(piece => piece.result.panels.find(panel => panel.id === id)!.foldAngle);
            if (p.style === 'rigid-lid-base' || p.style === 'rigid-shoulder') {
                const [raised, half, shut] = lids.map(lid => lid.position[1]);
                expect(raised).toBeGreaterThan(half);
                expect(half).toBeGreaterThan(shut);
            } else if (template === '36101102') {
                const [raised, half, shut] = angles('lid-top');
                expect(raised).toBeLessThan(half);
                expect(half).toBeLessThan(shut);
                expect(shut).toBe(90);
                expect(angles('lid-flap')[2]).toBe(90);
            } else {
                for (const side of ['left', 'right']) {
                    const strip = angles('lid-strip-' + side);
                    const wall = angles('lid-side-' + side);
                    for (let i = 0; i < 3; i++) expect(strip[i] + wall[i]).toBeCloseTo(45 * i);
                }
                expect(lids.map(lid => !!lid.seam)).toEqual([false, false, true]);
            }
        });
    }
    afterAll(() => {
        if (process.env.CORE_REPORT && Object.keys(cores).length === 4) {
            const report = { template, slug, mode: 'Manufacture', input, bleed: 3, source: 'editor-svg', test: 'rigidCoreSvgOverlay.test.ts', cores };
            writeFileSync(process.env.CORE_REPORT + '/core' + template + (template === '366010' || slug === 'double-door-luxury-box' ? '-' + slug : '') + '.json', JSON.stringify(report, null, 2) + '\n');
        }
    });
}
