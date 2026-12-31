import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compareDielineDxf } from '../../../../scripts/compare-dieline-dxf.mjs';
import { boxFlapPlaces } from '@/components/editor/boxFlapPlaces';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import { formatSheetStatSize } from '@/components/editor/sheetStatSize';
import type { BoxParams, FlapKey, Pt } from '@/types/design';
import details from '../../fixtures/dielines/tuck-end-box-with-handle-112043-pacdora-details.json';
import info from '../../fixtures/dielines/tuck-end-box-with-handle-112043-pacdora-info.json';
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';
import { boxStock, paperRange } from '../three/boxStock';
import { foldClashes } from '../three/foldCollisions';
import { buildFoldTree, panelMatrices, toWorld } from '../three/foldTree';
import { catalogueCaliper, drawingForMaterial, editorCatalogueMeasurement, isManufactureTemplate } from './catalogueMeasurements';
import { flapGroups, resolveFlaps } from './flaps';
import { bounds } from './geometry';
import { generateDieline, validateParams } from './index';
import reference from './reference/tuck-end-handle-112043.json';
import { generateTuckEndHandle } from './styles/tuck-end-handle';
import { tuckEndHandle112043Details } from './styles/tuckEndHandle112043Profile';
import { tuckEndHandleDrawing } from './styles/tuckEndHandleDrawing';
import { svgPathToPolylines } from './svgPath';

/**
 * Pacdora 112043, tuck end box with handle. Every expected number in this file is Pacdora's: its own DXF exports
 * (fixtures/dielines/tuck-end-box-with-handle-112043-*-reference.dxf, 11 sizes and 16 stocks), what was measured off
 * those files (reference/tuck-end-handle-112043.json) and its Info and Details panels (the two pacdora-*.json files).
 */
const dir = 'resources/js/fixtures/dielines/';
const files = readdirSync(dir).filter((f) => /^tuck-end-box-with-handle-112043-.*-reference\.dxf$/.test(f)).sort();
type Layer = { status: string; referenceToCandidate: { maxMm: number; at: unknown }; candidateToReference: { maxMm: number; at: unknown } };
type Measured = (typeof reference.files)[keyof typeof reference.files];

const tagOf = (file: string) => /112043-(.+)-reference/.exec(file)![1];
const measuredOf = (file: string) => (reference.files as Record<string, Measured>)[tagOf(file)];
/** Our name for the stock in a file's name. */
const slugOf = (stock: string) => (stock === 'n-flute' ? 'corrugated-n' : stock === 'f-flute' ? 'corrugated-f' : stock);
const box = (over: Partial<BoxParams> = {}): BoxParams => ({ style: 'tuck-end-handle', length: 120.6, width: 60.6, depth: 200.6, thickness: 0.5, unit: 'mm', construction: 'folding', ...over });

function paramsOf(file: string): BoxParams {
    const m = /112043-([\d.]+)x([\d.]+)x([\d.]+)-(.+)-([\d.]+)mm-reference/.exec(file)!;
    const params = box({ length: Number(m[1]), width: Number(m[2]), depth: Number(m[3]), thickness: Number(m[5]), measuredEditorStock: slugOf(m[4]) });
    // The bleed is a setting of the export, not of the box: paperboard opens at 3 mm and flute at 5 mm, and six of
    // the paperboard files were exported with it at 5 mm. Each file is drawn with the bleed its own bleed layer has.
    const bleed = measuredOf(file).bleed[2];
    return bleed === (slugOf(m[4]).startsWith('corrugated-') ? 5 : 3) ? params : { ...params, flapSizes: { bleed } };
}

const total = (lines: Pt[][]) => lines.reduce((sum, line) => sum + line.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - line[i].x, p.y - line[i].y), 0), 0);
const lines = (paths: string[]): Pt[][] => paths.flatMap((d) => svgPathToPolylines(d)).map((l) => (l.closed ? [...l.pts, l.pts[0]] : l.pts));

describe('Pacdora 112043: every DXF export, both ways, at 0.02 mm', () => {
    it('has all 26 reference files and a measured entry for each', () => {
        expect(files).toHaveLength(26);
        expect(Object.keys(reference.files).sort()).toEqual(files.map(tagOf).sort());
    });

    it.each(files)('%s', { timeout: 120_000 }, (file) => {
        const result = compareDielineDxf(readFileSync(dir + file, 'utf8'), dielineToDxf(generateDieline(paramsOf(file))), 0.02);
        const layers = result.layers as Record<string, Layer>;
        // 'sampled match' is both ways: no reference line is missing and no line of ours is extra.
        for (const layer of ['cut', 'crease', 'bleed'] as const) expect.soft(layers[layer].status, `${layer} ${JSON.stringify(layers[layer])}`).toBe('sampled match');
        if (process.env.REPORT_112043) {
            const worst = (l: Layer) => Math.max(l.referenceToCandidate.maxMm, l.candidateToReference.maxMm).toFixed(4);
            console.log(`REPORT ${tagOf(file)} | ${worst(layers.cut)} | ${worst(layers.crease)} | ${worst(layers.bleed)}`);
        }
    });

    it('opens with a 3 mm bleed on paperboard and 5 mm on flute; six files were exported at 5 mm', () => {
        const at5 = files.filter((f) => !/(n-flute|f-flute|corrugated-custom)/.test(f) && measuredOf(f).bleed[2] !== 3).map((f) => tagOf(f).split('-')[0]);
        expect(at5).toEqual(['120.6x100.6x200.6', '120.6x60.6x150.6', '133x71x187', '135.6x60.6x200.6', '180.6x60.6x200.6', '70.6x70.6x150.6']);
        for (const f of files) {
            const [, right, bottom, top] = measuredOf(f).bleed;
            expect([right, bottom, top], f).toEqual([bottom, bottom, bottom]);
            expect([3, 5], f).toContain(bottom);
        }
        // Unset, the box takes the board's own: every stock file at the default size.
        for (const f of files.filter((name) => name.includes('112043-120.6x60.6x200.6-'))) {
            const params = paramsOf(f);
            expect(params.flapSizes, f).toBeUndefined();
            expect(generateDieline(params).bleed, f).toBe(measuredOf(f).bleed[2]);
        }
    });
});

describe('Pacdora 112043: flap sizes and positions measured off each DXF', () => {
    it.each(files)('%s', (file) => {
        const want = measuredOf(file);
        const params = paramsOf(file);
        const { L, W, H, board, rules } = tuckEndHandle112043Details(params);
        const d = tuckEndHandleDrawing(L, W, H, board, rules);
        const near = (got: number | number[], expected: number | number[], what: string) => {
            const [a, b] = [[got].flat(), [expected].flat()];
            expect.soft(a.length, what).toBe(b.length);
            a.forEach((v, i) => expect.soft(Math.abs(v - b[i]), `${what}[${i}]: ours ${v}, Pacdora ${b[i]}`).toBeLessThan(0.002));
        };
        const [x1, x2, x3, x4, x5] = d.x;
        const sheet = generateDieline(params);
        const part = (id: string) => bounds([sheet.panels.find((p) => p.id === id)!.polygon]);

        // The sheet, the four walls and their creases.
        near([d.width, d.height], want.sheet, 'sheet');
        near([sheet.overallSize.width, sheet.overallSize.height], want.sheet, 'overall size');
        near([x1, x2, x3, x4], want.x, 'wall creases');
        near([x2 - x1, x3 - x2, x4 - x3, x5 - x4], want.walls, 'wall widths');
        near(d.y.bottomCrease - d.y.roofCrease, want.height, 'wall height');
        near(d.height - d.y.bottomCrease, want.bottomCrease, 'bottom crease');
        expect.soft(sheet.creasePaths, 'creases').toHaveLength(want.creases);

        // Glue flap and the roof's glue tab.
        near(x1 - part('glue').minX, want.glue, 'glue flap width');
        const glue = d.scores.glue;
        near([d.y.bottomCrease - Math.max(glue[1], glue[3]), Math.min(glue[1], glue[3]) - d.y.roofCrease], want.glueFold, 'glue crease ends');
        near(x1 - part('roof-tab').minX, want.roofTab, 'roof glue tab width');

        // Gable top: roofs, ridge, tuck flap, gussets.
        near(part('roof-1').height, want.roof, 'roof height');
        near(d.y.roofTop - d.y.tuckCrease, want.ridge, 'ridge');
        near(part('tuck').height, want.tuck, 'tuck height');
        near(rules.tuckR, want.tuckRadius, 'tuck corner radius');
        near(d.y.roofCrease - part('gusset-2').minY, want.notch, 'gusset notch height');
        const wing = part('gusset-2-left'), wing4 = [part('gusset-4-left'), part('gusset-4-right')];
        near(wing.width, want.reach, 'gusset crease reach');
        near(wing4.map((b) => b.width), want.reach4, 'gusset 4 crease reach');

        // Handle slots: roof 1, roof 3 and the tuck.
        const holes = (id: string) => sheet.panels.find((p) => p.id === id)!.holes!.map((h) => bounds([h]));
        const [slot1, slot3, slotTuck] = [holes('roof-1')[0], holes('roof-3')[0], holes('tuck')[0]];
        const slot = (b: ReturnType<typeof bounds>, panel: number, left: number) => [panel, b.minX - left, b.width, d.y.roofCrease - b.maxY, b.height, rules.slotR];
        near([slot(slot1, 1, x1), slot(slot3, 3, x3), slot(slotTuck, 3, x3)].flat(), want.slots.flat(), 'handle slots');

        // Thumb tab and its slit.
        const thumb = part('thumb');
        near([thumb.width / 2, thumb.minY], want.thumb, 'thumb tab');
        near(thumb.minY, want.thumbFold, 'thumb crease');
        const slit = sheet.panels.find((p) => p.id === 'roof-1')!.slits!;
        near([slit[0].a, ...slit.map((s) => s.b)].flatMap((p) => [p.x - x1, d.y.roofCrease - p.y]), want.slit.flat(), 'thumb slit');

        // Bottom: relief, the four flaps and their creases.
        near([board.relief.r, board.relief.r - board.relief.h], want.relief, 'relief');
        near(['bottom-1', 'bottom-2', 'bottom-3', 'bottom-4'].map((id) => part(id).maxY - d.y.bottomCrease), want.bottomDepth, 'bottom flap depths');
        const crease = (id: 'bottom-1' | 'bottom-2' | 'bottom-3' | 'bottom-4') => [Math.min(d.scores[id][0], d.scores[id][2]), Math.max(d.scores[id][0], d.scores[id][2])];
        near([crease('bottom-1'), crease('bottom-2'), crease('bottom-3'), crease('bottom-4')].flat(), want.bottomCreases.flat(), 'bottom creases');
        near(rules.lockR, want.bottomRadius, 'bottom corner radius');

        // Bleed: past the roof tab at the left, the sheet's edge elsewhere.
        const print = bounds(lines([sheet.bleedPath]));
        near([-print.minX, print.maxX - d.width, print.maxY - d.height, -print.minY], want.bleed, 'bleed');

        // Lengths of the two layers, as the lines and arcs of Pacdora's file add up.
        expect.soft(Math.abs(total(lines([sheet.cutPath])) - want.cutLength), 'cut length').toBeLessThan(0.05);
        expect.soft(Math.abs(total(lines(sheet.creasePaths)) - want.creaseLength), 'crease length').toBeLessThan(0.01);
    });
});

describe('Pacdora 112043: Info panel and material menu at the default size', () => {
    const stocks = Object.entries(info.stocks).map(([name, row]) => [slugOf(name), row] as const);

    it.each(stocks)('%s: thickness, design area, inside, outside, crease and cut length', (slug, row) => {
        expect(boxStock(box(), slug), 'on in the menu').toBe('on');
        // As the editor does it: the stock's own thickness, then the drawing for that stock.
        const library = ({ 'white-210g': 0.27, 'white-250g': 0.35, 'white-300g': 0.42, 'white-350g': 0.5, 'white-400g': 0.55, 'kraft-190g': 0.26, 'kraft-250g': 0.33, 'kraft-350g': 0.46, 'art-200g': 0.2, 'art-350g': 0.32, 'corrugated-n': 0.8, 'corrugated-f': 0.9 } as Record<string, number>)[slug];
        const thickness = catalogueCaliper(box(), slug, library);
        expect(thickness, 'thickness').toBe(row.t);
        const r = generateDieline(drawingForMaterial(box({ thickness: thickness! }), slug));
        // The label under the sheet, to the last digit.
        expect(formatSheetStatSize('tuck-end-box-with-handle', r.overallSize), 'design area').toBe(`${row.designArea[0]} × ${row.designArea[1]}`);
        expect([r.sizes!.inner!.length, r.sizes!.inner!.width, r.sizes!.inner!.depth], 'inside').toEqual(row.inner);
        expect([r.sizes!.outer!.length, r.sizes!.outer!.width, r.sizes!.outer!.depth], 'outside').toEqual(row.outer);
        expect([r.sizes!.knife!.length, r.sizes!.knife!.width, r.sizes!.knife!.depth], 'manufacture').toEqual(info.input);
        expect(Math.abs(total(lines(r.creasePaths)) - row.creaseLength), 'crease length').toBeLessThan(0.01);
        // Pacdora's figure is 0.87 to 0.89 mm less than the cut lines of its own DXF add up to, on all 16 stocks.
        const more = total(lines([r.cutPath])) - row.cutLength;
        expect(more, 'cut length').toBeGreaterThan(0.84);
        expect(more, 'cut length').toBeLessThan(0.92);
    });

    it('greys out what Pacdora greys out, and shows nothing it does not have', () => {
        expect(info.disabled).toEqual(['120g kraft paperboard(0.14mm)', 'E-flute', 'B-flute', 'C-flute', 'BE-flute', 'A-flute', 'BB-flute', 'BC-flute', 'AB-flute', 'AC-flute', 'AA-flute', 'BCB-flute', 'BAC-flute', 'BAA-flute', 'ACA-flute', 'AAA-flute']);
        for (const slug of ['kraft-120g', 'corrugated-e', 'corrugated-b', 'corrugated-c', 'corrugated-be', 'corrugated-a']) expect(boxStock(box(), slug), slug).toBe('greyed');
        // The double and triple wall grades are greyed on Pacdora; our menu leaves them out. Either way they cannot be picked.
        for (const slug of ['bb', 'bc', 'ab', 'ac', 'aa', 'bcb', 'bac', 'baa', 'aca', 'aaa']) expect(boxStock(box(), `corrugated-${slug}`), slug).toBe('none');
        const on = ['white-210g', 'white-250g', 'white-300g', 'white-350g', 'white-400g', 'white-custom', 'kraft-190g', 'kraft-250g', 'kraft-350g', 'kraft-custom', 'art-200g', 'art-350g', 'art-custom', 'corrugated-n', 'corrugated-f', 'corrugated-custom'];
        expect(stocks.map(([slug]) => slug).sort()).toEqual([...on].sort());
    });

    it('lets the custom white board run from 0.2 to 0.8 mm, opens on 350 g white, and is sized by Manufacture', () => {
        expect(paperRange(box(), 'white-custom')).toEqual(info.customThicknessRange['white-custom']);
        expect(editorCatalogueMeasurement(box(), 'tuck-end-box-with-handle')?.material).toBe('white-350g');
        expect(info.mode).toBe('manufacture');
        expect(isManufactureTemplate(box())).toBe(true);
    });
});

describe('Pacdora 112043: Details panel at the default size', () => {
    it('shows its groups, codes and numbers, each one out of the drawing', () => {
        const mm = resolveFlaps(box());
        const ours = flapGroups(box()).map((g) => ({ name: g.label, value: mm[g.size], fields: g.more.map((f) => ({ code: f.code, value: mm[f.key] })) }));
        const theirs = details.groups.map((g) => ({ name: g.name, value: g.value, fields: (g.fields ?? []).map((f) => ({ code: f.code, value: f.value })) }));
        expect(ours).toEqual(theirs);
    });

    it('gives every number a place on the sheet', () => {
        const result = generateDieline(box());
        const places = boxFlapPlaces(result, box(), 4, () => 3);
        for (const group of flapGroups(box())) for (const key of [group.size, ...group.more.map((f) => f.key)]) {
            // S1 and MR1 are not drawn on Pacdora's canvas either.
            if (key === 'lockCount' || key === 'tongueRadius') continue;
            const place = places[key]?.();
            expect(place, key).toBeTruthy();
            expect(JSON.stringify(place), key).not.toMatch(/NaN|null/);
        }
    });

    it('sets each number at its own flap, where Pacdora draws it, and no label over another', () => {
        // Pacdora shows the six group values together, or one opened group on its own (screenshots, 23 December 2026).
        const result = generateDieline(box());
        const font = Math.max(6, Math.max(result.overallSize.width, result.overallSize.height) * 0.029);
        const words: Partial<Record<FlapKey, string>> = { glueAngle: '15°', autoAngle: '15°', tuckAngle: '5°', sideTabRadius: 'R 4 mm', baseRadius: 'R 0.5 mm', tuckRadius: 'R 13 mm', handleRadius: 'R 5.5 mm', handleWidth: '72.5 mm', handleTop: '33.5 mm', sideTab: '15.8 mm', baseRaise: '0.3 mm', ridge: '1 mm', bleed: '3 mm' };
        const half = (key: FlapKey) => ((words[key] ?? '16 mm').length * 0.58 * font) / 2 + 0.45 * font;
        const places = boxFlapPlaces(result, box(), font, half);
        const label = (key: FlapKey) => {
            const place = places[key]!()!;
            // A small label: its text as drawn is up to 1.18 times its measured width (flapMarkObjects).
            const [w, h] = [(half(key) * 2 - 0.9 * font) * 0.6 * 1.18 + 0.9 * font * 0.6, font * 0.6 * 1.45];
            expect(place.font, key).toBeCloseTo(font * 0.6, 9);
            return { key, place, left: place.at.x - w / 2, right: place.at.x + w / 2, top: place.at.y - h / 2, bottom: place.at.y + h / 2 };
        };
        const shown = [flapGroups(box()).map((g) => g.size), ...flapGroups(box()).map((g) => [g.size, ...g.more.map((f) => f.key)].filter((key) => key !== 'lockCount' && key !== 'tongueRadius'))];
        for (const keys of shown) {
            const labels = keys.map(label);
            for (const a of labels) for (const b of labels) {
                if (a.key >= b.key) continue;
                const apart = a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
                expect(apart, `${a.key} over ${b.key}`).toBe(true);
            }
        }
        const part = (id: string) => result.panels.find((q) => q.id === id)!;
        const [roof, tuck, thumb] = ['roof-1', 'tuck', 'thumb'].map((id) => bounds([part(id).polygon]));
        const grip = bounds([part('roof-1').holes![0]]);
        const slot = part('tuck').holes!.map((hole) => bounds([hole])).reduce((w, hole) => (hole.maxX - hole.minX > w.maxX - w.minX ? hole : w));
        const line = (key: FlapKey) => places[key]!()!.line!;
        // The roof's height: an arrow between the handle slot and the right crease, the whole height of the roof.
        expect(line('roof').a.x).toBeGreaterThan(grip.maxX);
        expect(line('roof').a.x).toBeLessThan(roof.maxX);
        expect([line('roof').a.y, line('roof').b.y]).toEqual([roof.minY, roof.maxY]);
        // The slot's width under the front slot, its height down the slot's middle.
        expect(line('handleWidth').a.y).toBeCloseTo(grip.maxY + 4, 9);
        expect([line('handleWidth').a.x, line('handleWidth').b.x]).toEqual([grip.minX, grip.maxX]);
        expect(line('handleHeight').a.x).toBeCloseTo((grip.minX + grip.maxX) / 2, 9);
        // R1 and SP1 on the tuck's slot: SP1 from the slot's top down to the crease, right of the slot.
        expect(line('handleTop').a.x).toBeCloseTo(slot.maxX + 4, 9);
        expect(line('handleTop').a.y).toBeCloseTo(slot.minY, 6);
        expect(line('handleTop').b.y).toBeCloseTo(tuck.maxY, 9);
        const radius = places.handleRadius!()!.to!;
        expect(radius.x).toBeGreaterThan(slot.minX);
        expect(radius.y).toBeGreaterThan(slot.minY);
        expect(radius.y).toBeLessThan(slot.maxY);
        // The thumb cut: its width above it, its height right of it, its distance from the top edge left of it.
        expect(line('thumbWidth').a.y).toBeCloseTo(thumb.minY - 4, 9);
        expect(line('thumbDepth').a.x).toBeCloseTo(thumb.maxX + 4, 9);
        expect(line('lockOffset').a.x).toBeCloseTo(thumb.minX - 4, 9);
        expect([line('lockOffset').a.y, line('lockOffset').b.y]).toEqual([tuck.minY, thumb.minY]);
    });

    it('changes only the part a customer sets', () => {
        const hole = (flapSizes: Partial<Record<FlapKey, number>>) => {
            const r = generateDieline(box({ flapSizes }));
            return { slot: bounds([r.panels.find((p) => p.id === 'roof-1')!.holes![0]]), sheet: r.overallSize, bleed: r.bleed };
        };
        const own = hole({});
        expect(own.bleed).toBe(3);
        expect(hole({ bleed: 5 })).toEqual({ ...own, bleed: 5 });
        const wide = hole({ handleWidth: 80 });
        expect(wide.slot.width).toBeCloseTo(80, 6);
        expect([wide.slot.height, wide.sheet]).toEqual([own.slot.height, own.sheet]);
        expect(generateDieline(box({ flapSizes: { glue: 20 } })).overallSize.width).toBeCloseTo(own.sheet.width + 4, 6);
    });
});

describe('Pacdora 112043: size rules and arrows', () => {
    it('marks length on the first wall, width on the second and height on the third', () => {
        const result = generateDieline(box());
        const wall = (id: string) => bounds([result.panels.find((p) => p.id === id)!.polygon]);
        for (const side of ['outside', 'inside'] as const) {
            const dims = pickBasicDimensions(result, side, box());
            expect(dims.map((d) => Math.round(d.valueMm * 100) / 100)).toEqual(info.input);
            expect(dims.map((d) => d.orientation)).toEqual(['horizontal', 'horizontal', 'vertical']);
        }
        const [length, width, height] = pickBasicDimensions(result, 'outside', box());
        expect([length.x1, length.x2]).toEqual([wall('wall-1').minX, wall('wall-1').maxX]);
        expect([width.x1, width.x2]).toEqual([wall('wall-2').minX, wall('wall-2').maxX]);
        expect([height.y1, height.y2, height.x1 > wall('wall-3').minX, height.x1 < wall('wall-3').maxX]).toEqual([wall('wall-3').minY, wall('wall-3').maxY, true, true]);
    });

    it('draws a width above the length as the length: 70.6 × 80.6 × 150.6 came out of Pacdora as 70.6 × 70.6 × 150.6', () => {
        const file = files.find((f) => f.includes('112043-70.6x70.6x150.6-'))!;
        const typed = { ...paramsOf(file), width: 80.6 };
        // The drawing itself never goes wider than long; the editor says so before it gets there.
        const result = compareDielineDxf(readFileSync(dir + file, 'utf8'), dielineToDxf(generateTuckEndHandle(typed)), 0.02);
        for (const layer of ['cut', 'crease', 'bleed'] as const) expect((result.layers as Record<string, Layer>)[layer].status, layer).toBe('sampled match');
        expect(validateParams(box({ length: 70.6, width: 80.6, depth: 150.6 }))).toEqual(['For this box the width can be at most the length.']);
        expect(validateParams(box({ length: 70.6, width: 70.6, depth: 150.6 }))).toEqual([]);
        expect(validateParams(box())).toEqual([]);
    });

    it('exports the same lines as SVG and DXF, labelled with the Manufacture size', () => {
        const result = generateDieline(box());
        const svg = dielineToSvg(result, { params: box() });
        for (const path of [result.cutPath, result.bleedPath, ...result.creasePaths]) expect(svg).toContain(path);
        expect(svg).toContain('Manufacture L 120.6 × W 60.6 × H 200.6 mm');
        const dxf = dielineToDxf(result);
        for (const name of ['CUT', 'FOLD', 'BLEED']) expect(dxf).toContain('\n8\n' + name + '\n');
    });

    it('stays whole at other box sizes and boards', () => {
        const result = generateDieline(box());
        const ids = new Set(result.panels.map((p) => p.id));
        expect(ids.size).toBe(result.panels.length);
        for (const p of result.panels) if (p.parentId) expect(ids.has(p.parentId), p.id).toBe(true);
        for (const [length, width, depth] of [[60, 40, 80], [100, 100, 100], [350, 120, 300], [200, 60, 90], [90, 80, 400], [260, 110, 150]]) for (const thickness of [0.2, 0.5, 0.8, 1]) {
            const at = `${length} ${width} ${depth} ${thickness}`;
            const r = generateDieline(box({ length, width, depth, thickness }));
            expect(r.cutPath + r.creasePaths.join('') + r.bleedPath + r.safePath, at).not.toMatch(/NaN|Infinity/);
            expect(r.creasePaths, at).toHaveLength(23);
            // No panel turns over: every one keeps an area.
            for (const p of r.panels) {
                const area = Math.abs(p.polygon.reduce((sum, a, i) => { const b = p.polygon[(i + 1) % p.polygon.length]; return sum + a.x * b.y - b.x * a.y; }, 0) / 2);
                expect(area, `${p.id} at ${at}`).toBeGreaterThan(p.id === 'roof-tab-foot' ? 0.1 : 1);
            }
        }
    });
});

describe('Pacdora 112043: folding in 3D', () => {
    const sizes = [...new Set(files.map((f) => tagOf(f).split('-')[0]))];

    it.each(sizes)('%s closes without one panel passing through another', { timeout: 120_000 }, (size) => {
        const [length, width, depth] = size.split('x').map(Number);
        expect(foldClashes(generateDieline(box({ length, width, depth })).panels, 0.01).map((c) => `${c.a} × ${c.b} (${c.kind})`)).toEqual([]);
    });

    it('uses the stock thickness: N-flute at 1 mm closes too', { timeout: 120_000 }, () => {
        expect(foldClashes(generateDieline(box({ thickness: 1, measuredEditorStock: 'corrugated-n' })).panels, 0.01)).toEqual([]);
    });

    it('keeps the gable top in one piece while it folds: every wing stays on its roof', () => {
        const result = generateDieline(box());
        const roots = buildFoldTree(result.panels);
        const panel = (id: string) => result.panels.find((p) => p.id === id)!;
        // The crease between a wing and its roof is one line of board: the same point, carried by either panel.
        const pairs = [['gusset-2-left', 'roof-1'], ['gusset-2-right', 'roof-3'], ['gusset-4-left', 'roof-3']] as const;
        for (const progress of [0, 0.2, 0.5, 0.56, 0.62, 0.68, 0.74, 0.8, 1]) {
            const world = panelMatrices(roots, progress);
            for (const [wing, roof] of pairs) {
                const edge = panel(wing).joinedEdges![0];
                for (const point of [edge.a, edge.b]) {
                    const [a, b] = [wing, roof].map((id) => toWorld(point).applyMatrix4(world.get(id)!));
                    expect(a.distanceTo(b), `${wing} on ${roof} at ${progress}`).toBeLessThan(0.05);
                }
            }
        }
        // The roof's glue tab is glued on gusset 4's outer wing, and its foot on the gusset: a point of the tab and the
        // point of the gusset under it stay together (the model has no board thickness; wall 4 is 0.5 mm short).
        const { L, W, H, board, rules } = tuckEndHandle112043Details(box());
        const [x1, , , , x5] = tuckEndHandleDrawing(L, W, H, board, rules).x;
        const middle = (id: string): Pt => {
            const b = bounds([panel(id).polygon]);
            return { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
        };
        for (const progress of [0.25, 0.5, 0.56, 0.62, 0.68, 0.74, 0.8, 1]) {
            const world = panelMatrices(roots, progress);
            for (const [tab, under] of [['roof-tab', 'gusset-4-right'], ['roof-tab-foot', 'gusset-4']] as const) {
                const on = middle(tab), twin = { x: x5 + board.last - (x1 - on.x), y: on.y };
                const gap = toWorld(on).applyMatrix4(world.get(tab)!).distanceTo(toWorld(twin).applyMatrix4(world.get(under)!));
                // Up to twice wall 4's 0.5 mm: its gusset is that much narrower than the one the tab mirrors.
                expect(gap, `${tab} on ${under} at ${progress}`).toBeLessThan(1);
            }
        }
        // Shut, the roofs meet over the middle of the box and the tuck lies down on roof 1.
        const shut = panelMatrices(roots, 1);
        const top = (id: string, point: Pt) => toWorld(point).applyMatrix4(shut.get(id)!);
        const [r1, r3] = [bounds([panel('roof-1').polygon]), bounds([panel('roof-3').polygon])];
        const ridge1 = top('roof-1', { x: r1.maxX, y: r1.minY }), ridge3 = top('roof-3', { x: r3.minX, y: r3.minY + (r3.height - r1.height) });
        expect(ridge1.distanceTo(ridge3)).toBeLessThan(0.05);
        // The tuck flap's free edge is on roof 1's plane, a ridge below the roof crease side of it.
        const tuck = bounds([panel('tuck').polygon]);
        const edge = top('tuck', { x: (tuck.minX + tuck.maxX) / 2, y: tuck.minY });
        const [a, b, c] = [{ x: r1.minX, y: r1.maxY }, { x: r1.maxX, y: r1.maxY }, { x: r1.minX, y: r1.minY }].map((q) => top('roof-1', q));
        const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
        expect(Math.abs(edge.clone().sub(a).dot(normal)), 'tuck off roof 1').toBeLessThan(2 * board.ridge + 0.05);
        // The handle: the tuck's slot comes down on roof 1's slot, and roof 3's slot is level with it across the ridge.
        const centre = (id: string) => {
            const hole = bounds([panel(id).holes![0]]);
            return top(id, { x: (hole.minX + hole.maxX) / 2, y: (hole.minY + hole.maxY) / 2 });
        };
        expect(centre('tuck').distanceTo(centre('roof-1')), 'tuck slot on roof 1 slot').toBeLessThan(2 * board.ridge + 0.1);
        expect(Math.abs(centre('roof-3').z - centre('roof-1').z), 'slots level').toBeLessThan(0.05);
    });
});
