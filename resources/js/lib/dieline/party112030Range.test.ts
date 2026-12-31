import { expect, it } from 'vitest';
import earlier from '@/fixtures/dielines/catalogue-earlier-20261221.json';
import type { BoxParams } from '@/types/design';
import { partyDetails } from '@/components/editor/partyMeasurements';
import { pickerMaterialGroups } from '@/components/editor/pickerMaterialGroups';
import { boxStock } from '../three/boxStock';
import { thicknessRange } from '../three/materials';
import { catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline, newBoxParams, resolveFlaps } from './index';
import fixture from './reference/party-112030-range.json';

const seed = earlier['party-favor-box'] as BoxParams;
const fresh = newBoxParams(catalogueMeasurement(seed, 'party-favor-box')!.params);
const at = (patch: Partial<BoxParams>) => ({ ...fresh, ...patch });

it('112030 Pacdora fixture rows: default and custom white endpoints', () => {
    for (const row of fixture.rows) {
        const sheet = generateDieline(at({
            length: row.length, width: row.width, depth: row.depth,
            thickness: row.thickness, measuredEditorStock: row.stock,
        }));
        expect(sheet.overallSize.width, row.stock + ' ' + row.thickness).toBeCloseTo(row.overall[0], 5);
        // The measured 160 mm profile's knife span is 0.125 mm past the
        // editor label (heart apex); parametric rows label = span.
        const height = sheet.editorHeight?.labelMm ?? sheet.overallSize.height;
        // Pacdora labels round to 2 dp (319.375 shown 319.38).
        expect(Math.abs(height - row.overall[1]), row.stock + ' ' + row.thickness).toBeLessThanOrEqual(0.01);
        expect(sheet.safePath).toBe(''); // no safe line on Pacdora 112030
        expect(sheet.bleed).toBe(row.bleed);
    }
    // Known differences pinned separately (fixture known): width exact,
    // height off by the recorded delta - not absorbed as expected values.
    type DifferenceRow = (typeof fixture.rows)[number] & { generatorHeightDelta: number };
    const differences: DifferenceRow[] = fixture.knownDifferenceRows;
    for (const row of differences) {
        const sheet = generateDieline(at({
            length: row.length, width: row.width, depth: row.depth,
            thickness: row.thickness, measuredEditorStock: row.stock,
        }));
        expect(sheet.overallSize.width, 'known-diff L' + row.length).toBeCloseTo(row.overall[0], 5);
        expect(sheet.overallSize.height - row.overall[1], 'known-diff L' + row.length)
            .toBeCloseTo(row.generatorHeightDelta, 2);
        expect(sheet.bleed).toBe(row.bleed);
    }
    expect(fixture.limits).toEqual({ lengthEqualsWidth: true, lengthMinMm: 15, heightMinMm: 20.6 });
});

it('112030 custom thickness mids: overall and bleed follow the stock', () => {
    // Height = 472 - 1.25t at the 160 mm cube; width 664.5 below 0.6 mm,
    // 664 from 0.6 mm (Pacdora 2026-12-31 mids, see fixture known).
    for (const [stock, t, width, bleed] of [
        ['white-custom', 0.35, 664.5, 3],
        ['white-custom', 0.65, 664, 3],
        ['art-custom', 0.2, 664.5, 3],
        ['art-custom', 0.5, 664.5, 3],
        ['kraft-custom', 0.8, 664, 3],
        ['corrugated-custom', 0.8, 664, 5],
        ['corrugated-custom', 1.1, 664, 5],
        ['corrugated-custom', 2.2, 664, 5],
        ['corrugated-custom', 3, 664, 5],
    ] as const) {
        const params = at({ thickness: t, measuredEditorStock: stock });
        const sheet = generateDieline(params);
        expect(sheet.overallSize.width, stock + ' ' + t).toBeCloseTo(width, 5);
        expect(sheet.overallSize.height, stock + ' ' + t).toBeCloseTo(472 - 1.25 * t, 5);
        expect(sheet.bleed, stock + ' ' + t).toBe(bleed);
        expect(resolveFlaps(params).bleed, stock + ' ' + t).toBe(bleed);
        expect(partyDetails(params).find(d => d.key === 'bleed')?.value).toBe(bleed);
    }
    expect(thicknessRange(fresh, 'white-custom')).toEqual({ min: 0.2, max: 0.8, fixed: false });
    expect(thicknessRange(fresh, 'corrugated-custom')).toEqual({ min: 0.8, max: 3, fixed: false });
});

it('112030 custom axis every 0.1: width steps once at 0.6, height alone moves', () => {
    // Pacdora 2026-12-31 at 160: width 664.5 below 0.6, 664 from 0.6,
    // height 472 - 1.25t (white mids + corr 0.8/0.9 read). Same axis
    // rule at a changed size (80 cube, glue 16): width 336 - trim,
    // height 240 - 1.25t, for every custom category in its range.
    const ranges = [['white-custom', 2, 8, 3], ['kraft-custom', 2, 8, 3],
        ['art-custom', 2, 5, 3], ['corrugated-custom', 8, 30, 5]] as const;
    for (const [stock, lo, hi, bleed] of ranges) {
        for (let i = lo; i <= hi; i++) {
            const t = i / 10;
            const sheet = generateDieline(at({
                length: 80, width: 80, depth: 80, thickness: t, measuredEditorStock: stock,
            }));
            expect(sheet.overallSize.width, stock + ' t' + t).toBeCloseTo(t < 0.6 ? 335.5 : 335, 5);
            expect(sheet.overallSize.height, stock + ' t' + t).toBeCloseTo(240 - 1.25 * t, 5);
            expect(sheet.bleed, stock + ' t' + t).toBe(bleed);
        }
    }
});

it('112030 parametric overall sweep: glue tiers and heart rise by size', () => {
    // Regression for the 9-size Pacdora sweep the glue tiers matched
    // exactly (2026-12-30): width = glue + 4S - 0.5 at t = 0.5,
    // height = heart rise + H + 0.7S bottom reach.
    const glue = (s: number) => s <= 60 ? 13 : s <= 120 ? 16 : s <= 160 ? 25 : s <= 200 ? 35 : 45;
    const rise = (s: number) => 1.25 * s - 0.625 + (s < 20 ? 1 : s < 35 ? 1.5 : s < 90 ? 4 : s < 110 ? 2 : 0); // discriminator cubes 25/30/35/40, 2026-12-31
    for (const s of [40, 60, 69.5, 80, 100, 120, 189, 200, 240, 320]) {
        const sheet = generateDieline(at({ length: s, width: s, depth: 160, measuredEditorStock: 'white-350g' }));
        expect(sheet.overallSize.width, 'S=' + s).toBeCloseTo(glue(s) + 4 * s - 0.5, 5);
        expect(sheet.overallSize.height, 'S=' + s).toBeCloseTo(rise(s) + 160 + 0.7 * s, 5);
        expect(sheet.bleed).toBe(3);
    }
    for (const h of [20.6, 80, 240, 480]) {
        const sheet = generateDieline(at({ depth: h, measuredEditorStock: 'white-custom', thickness: 0.5 }));
        expect(sheet.overallSize.width).toBeCloseTo(664.5, 5);
        expect(sheet.overallSize.height, 'H=' + h).toBeCloseTo(199.375 + h + 112, 5);
    }
    // Flute at a changed size keeps the 5 mm bleed and the 1 mm trim.
    const flute = generateDieline(at({ length: 80, width: 80, depth: 80, thickness: 3, measuredEditorStock: 'corrugated-b' }));
    expect(flute.overallSize.width).toBeCloseTo(16 + 320 - 1, 5);
    expect(flute.bleed).toBe(5);
});

it('112030 stock menu states and Flap Details at changed size/caliper', () => {
    for (const slug of fixture.stocks.greyedAt160) expect(boxStock(fresh, slug), slug).toBe('greyed');
    for (const slug of fixture.stocks.flutesOnAt160) expect(boxStock(fresh, slug), slug).toBe('on');
    expect(boxStock(fresh, 'art-custom')).toBe('on'); // Pacdora 2026-12-31, was wrongly greyed
    const small = at({ length: 30, width: 30, depth: 160 });
    for (const slug of ['corrugated-n', 'corrugated-f', 'corrugated-e', 'corrugated-b', 'corrugated-custom'])
        expect(boxStock(small, slug), 'small ' + slug).toBe('greyed');
    const large = at({ length: 300, width: 300, depth: 160 });
    for (const slug of fixture.stocks.flutesOnAt300) expect(boxStock(large, slug), 'large ' + slug).toBe('on');
    expect(thicknessRange(large, 'corrugated-custom')).toEqual({ min: 0.8, max: 5, fixed: false });
    for (const slug of ['corrugated-bb', 'corrugated-bc', 'corrugated-ab', 'corrugated-ac', 'corrugated-aa'])
        expect(boxStock(fresh, slug), slug).toBe('greyed');
    // Picker follows Pacdora per size: only listed grades (no art 157g),
    // art-custom on, greyed flutes below Custom, C/BE/A on at 300 and
    // every corrugated grade greyed at 30 (2026-12-31 inspection).
    const picker = (p: BoxParams) => pickerMaterialGroups(p).flatMap(g => g.items);
    const state = (p: BoxParams, slug: string) => picker(p).find(i => i.value === slug)?.disabled;
    expect(picker(fresh).some(i => i.value === 'art-157g')).toBe(false);
    expect(state(fresh, 'art-custom')).toBe(false);
    expect(state(fresh, 'kraft-120g')).toBe(true);
    expect(state(fresh, 'corrugated-c')).toBe(true);
    expect(state(large, 'corrugated-c')).toBe(false);
    expect(state(large, 'corrugated-be')).toBe(false);
    expect(state(large, 'corrugated-a')).toBe(false);
    expect(state(small, 'corrugated-n')).toBe(true);
    expect(state(small, 'corrugated-custom')).toBe(true);
    const flutes = picker(fresh).filter(i => i.value.startsWith('corrugated-')).map(i => i.value);
    expect(flutes.indexOf('corrugated-custom')).toBeLessThan(flutes.indexOf('corrugated-c'));
    expect(flutes.indexOf('corrugated-b')).toBeLessThan(flutes.indexOf('corrugated-custom'));
    const params = at({ length: 80, width: 80, depth: 80, thickness: 1.5, measuredEditorStock: 'corrugated-e' });
    const details = partyDetails(params);
    expect(details.find(d => d.key === 'glue')?.value).toBe(16);
    expect(details.find(d => d.key === 'rscSide')?.value).toBe(3.5);
    expect(details.find(d => d.key === 'bleed')?.value).toBe(5);
    expect(details.find(d => d.key === 'rscMain')?.children?.find(d => d.key === 'gableBR')?.value).toBe(1);
    // Stock identity survives a flap edit, so bleed stays the flute's.
    const edited = drawingForMaterial(at({ flapSizes: { glue: 30 } }), 'corrugated-b');
    expect(edited.measuredEditorStock).toBe('corrugated-b');
    expect(generateDieline({ ...edited, thickness: 3 }).bleed).toBe(5);
});
