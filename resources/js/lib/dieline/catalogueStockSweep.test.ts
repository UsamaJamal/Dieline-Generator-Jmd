import { describe, expect, it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { generateDieline, newBoxParams } from './carry-handle-v3';
import { isStyleSupported } from './index';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { freshOpenTrayFactoryParams, measuredOpenTrayEditorSheet } from './openTrayEditorSheet';
import { withFreshManufactureProduct } from './measuredManufactureCases';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { withBoard } from './boxKind';
import { greyboards, thicknessRange, clampThickness, registerMaterials, type RegisteredMaterial } from '../three/materials';
import { buildFoldTree, panelMatrices } from '../three/foldTree';
import { useEditorStore } from '@/store/useEditorStore';
import type { BoxParams } from '@/types/design';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';

const original = { ...snapshot.products, ...earlier };

// Local active library and fresh-product settings, 21 Dec 2026. These checks
// exercise stock switching and finite fold transforms, not external parity.
describe('Named stocks on pending routes', () => {
    it.for([
        { name: 'original', products: original, count: 50, report: 'DIELINE_STOCK_REPORT' },
        { name: 'additional', products: added, count: 38, report: 'DIELINE_ADDED_REPORT' },
    ])('$name products generate the 2D sheet and fold transforms at open, half and closed', { timeout: 900000 }, ({ products, count, report }) => {
        registerMaterials(snapshot.materials.map(m => ({ ...m, label: m.slug, outside: '#ffffff', inside: '#ffffff', roughness: .8, bumpScale: 0 })) as RegisteredMaterial[]);
        const failures: string[] = [];
        const rows = [];
        const unsupported: string[] = [];
        for (const [slug, product] of Object.entries(products)) {
            const input = product as BoxParams;
            // The catalogue also lists coming-soon products. Never count them
            // as generated or silently skip a newly missing generator.
            if (!isStyleSupported(input.style)) {
                unsupported.push(slug);
                continue;
            }
            const p = newBoxParams(catalogueMeasurement(input, slug)?.params ?? freshOpenTrayFactoryParams(input, slug, slug, true) ?? input);
            const source = withFreshManufactureProduct({kind: 'parametric', params: p}, slug, {id: 1, slug}, true);
            const store = useEditorStore.getState();
            // The insert opens in E-flute, but after a switch its stock menu only
            // permits N, F or custom corrugated. Exercise the original preset first.
            const insert = slug === 'custom-dimensions-inserts-dividers-one-piece';
            store.loadDesign({ ...store.design, source, ...(insert ? { material: 'corrugated-e' } : {}) });
            const rigid = p.construction === 'rigid';
            const items = pickerMaterialGroups(p).flatMap(g => g.items);
            const choices = items.filter(i => !i.disabled);
            const initial = insert ? items.find(i => i.value === 'corrugated-e' && i.disabled) : undefined;
            if (initial) choices.unshift(initial);
            if (rigid) choices.push(...greyboards());
            if (!choices.length) failures.push(slug + ' has no selectable stocks');
            for (const item of choices) {
                const stock = item.value;
                const core = rigid && stock.startsWith('greyboard-');
                // The Dec 21 Snap Lock reference uses a manual 0.5 mm art sample.
                // snapTrayShipping.test.ts separately checks the fresh 0.2 mm default.
                const manualArt = slug === 'snap-lock-bottom-box' && stock === 'art-custom';
                const t = manualArt ? 0.5 : item === initial ? 1.5 : core ? item.thicknessMm! : rigid ? p.thickness :
                    catalogueCaliper(p, stock, item.thicknessMm) ?? clampThickness(p.thickness, thicknessRange(p, stock), stock);
                try {
                    if (core) store.updateParams(withBoard(p, t));
                    else if (item !== initial) store.setMaterial(stock, rigid ? undefined : t);
                    const { source: changed, material } = useEditorStore.getState().design;
                    // 151010 uses the 7 mm AB reference at the stock Manufacture size.
                    // The library's general-purpose AB row starts at 8 mm.
                    const actualT = slug === 'fefco-0409-gift' && stock === 'corrugated-ab'
                        && p.length === 305 && p.width === 202 && p.depth === 62 && !p.flapSizes ? 7 : t;
                    if (changed.kind !== 'parametric' || (!core && material !== stock) || Math.abs(changed.params.thickness - actualT) > .0001
                        || changed.params.construction !== p.construction) throw Error('stock selection');
                    const drawing = drawingForMaterial(changed.params, material);
                    const raw = generateDieline(drawing);
                    const sheet = measuredOpenTrayEditorSheet(changed, stock, raw, slug, false) ?? raw;
                    const { width, height } = sheet.overallSize;
                    if (![width, height].every(x => Number.isFinite(x) && x > 0) || !sheet.cutPath || /NaN|Infinity/.test([sheet.cutPath, ...sheet.creasePaths].join(' '))) throw Error('invalid sheet');
                    if (!raw.panels.length) throw Error('empty panel set');
                    const tree = buildFoldTree(raw.panels);
                    for (const fold of [0, .5, 1]) {
                        const matrices = panelMatrices(tree, fold);
                        if (!matrices.size || [...matrices.values()].some(m => !m.elements.every(Number.isFinite))) throw Error('invalid fold');
                    }
                    rows.push({ slug, stock, t: actualT, length:p.length, width:p.width, depth:p.depth, sheetWidth:width, sheetHeight:height, panels:raw.panels.length, scores:sheet.creasePaths.length });
                } catch (err) {
                    failures.push(slug + ' ' + stock + ' ' + String(err));
                }
            }
        }
        const output = process.env[report];
        if (output) writeFileSync(output, JSON.stringify({rows, failures, unsupported}, null, 2));
        expect(failures).toEqual([]);
        expect(unsupported).toEqual([]);
        expect(new Set(rows.map(r => r.slug)).size + unsupported.length).toBe(count);

        // Only documented readings at identical stock, input and caliper count.
        // Reference data uses plain numeric fields and slugs, with no embedded commas.
        const refs = readFileSync('docs/pacdora-sheets-2026-12-21.csv', 'utf8').trim().split(/\r?\n/).slice(1);
        const catalogue = new Map<string, string>();
        for (const list of ['pacdora-catalogue', 'pacdora-catalogue-added']) {
            const lines = readFileSync('docs/' + list + '-2026-12-21.csv', 'utf8').trim().split(/\r?\n/).slice(1);
            for (const line of lines) {
                const [slug, id] = line.split(',', 2);
                catalogue.set(slug, id);
            }
        }
        const checked = new Set<string>();
        const known = new Set([...Object.keys(original), ...Object.keys(added)]);
        for (const line of refs) expect(known.has(line.split(',')[1]), line).toBe(true);
        const relevant = refs.filter(line => Object.hasOwn(products, line.split(',')[1]));
        for (const line of relevant) {
            const [id, slug, stock, w, h, , length, width, depth, caliper] = line.split(',');
            const key = [id, slug, stock].join('/');
            expect(catalogue.get(slug), key).toBe(id);
            const row = rows.find(r => r.slug === slug && r.stock === stock);
            if (!row) throw Error('Missing stock ' + key);
            expect(checked.has(key), key).toBe(false);
            checked.add(key);
            expect(row.t, key).toBeCloseTo(Number(caliper), 6);
            expect(row.length, key).toBeCloseTo(Number(length), 6);
            // The catalogue uses zero for a dimension omitted by the template.
            if (Number(width)) expect(row.width, key).toBeCloseTo(Number(width), 6);
            if (Number(depth)) expect(row.depth, key).toBeCloseTo(Number(depth), 6);
            // The least precise source is a sheet label displayed to 0.01 mm.
            expect(Math.abs(row.sheetWidth - Number(w)), key).toBeLessThanOrEqual(.00500001);
            expect(Math.abs(row.sheetHeight - Number(h)), key).toBeLessThanOrEqual(.00500001);
        }
        expect(checked.size).toBe(relevant.length);
    });
});
