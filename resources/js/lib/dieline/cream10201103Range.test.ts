import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import { boxMaxThickness, boxStock } from '../three/boxStock';
import { generateDieline, resolveFlaps } from './index';
import fixture from './reference/buttonhole-cream-10201103-range.json';
import { pacdoraFormSize } from './size';

// Pacdora 10201103: expected numbers are Pacdora's only (fixture rows,
// sweep + custom mids read 2026-12-31).
const seedFlaps = {
    glue: 16, glueAngle: 15, tuck: 13, lock: 8, tuckRadius: 7, tuckAngle: 0,
    tuckGap: .5, lockOffset: .75, lockNotch: .5, lockRadius: .5,
    dust: 37, dustRadius: 11, dustAngle: 13, dustGap: .3, dustFoot: 6,
    dustShoulderWidth: 3, dustShoulderHeight: 3, dustLidTop: 3.5, dustLidFoot: 4.5,
    dustLidGap: 3.5, dustRelief: .65, dustOffset: .5, bleed: 3,
};
const params = (over: Partial<BoxParams>): BoxParams => ({
    style: 'reverse-tuck', construction: 'folding', unit: 'mm',
    length: 75, width: 75, depth: 60, thickness: .5,
    options: { bottom: 'snap-lock', buttonholeFaceCream: true },
    flapSizes: { ...seedFlaps }, measuredPaperPreset: true,
    ...over,
} as BoxParams);

it('10201103 matches Pacdora overall at the archived rows', () => {
    for (const row of fixture.rows) {
        const sheet = generateDieline(params({
            length: row.length, width: row.width, depth: row.depth,
            thickness: row.thickness, measuredEditorStock: row.stock,
        }));
        expect(Math.abs(sheet.overallSize.width - row.pacdora.overallWidth), row.label).toBeLessThanOrEqual(.02);
        // Known difference (fixture knownDifferences): 101x63x47 height is
        // +0.6 over Pacdora; pinned as a difference, not absorbed as expected.
        if (row.label === '101x63x47') expect(sheet.overallSize.height - row.pacdora.overallHeight).toBeCloseTo(.6, 5);
        else expect(Math.abs(sheet.overallSize.height - row.pacdora.overallHeight), row.label).toBeLessThanOrEqual(.02);
        expect(sheet.bleed, row.label).toBe(row.pacdora.bleed);
    }
});

it('10201103 custom thickness 0.2-0.8 every 0.1 step overall (t0.4 inferred)', () => {
    for (const row of fixture.customThickness.rows) {
        if ('inferred' in row && row.inferred) continue; // t0.4 not Pacdora-read; see fixture knownDifferences
        const corrugated = row.thickness >= .8;
        const sheet = generateDieline(params({
            thickness: row.thickness,
            measuredEditorStock: corrugated ? 'corrugated-custom' : 'white-custom',
        }));
        expect(sheet.overallSize.width, 't' + row.thickness).toBeCloseTo(row.overallWidth, 2);
        expect(sheet.overallSize.height, 't' + row.thickness).toBeCloseTo(row.overallHeight, 2);
        expect(sheet.bleed, 't' + row.thickness).toBe(corrugated ? 5 : 3);
    }
});

it('10201103 custom axis: width steps once at 0.6, height alone moves after', () => {
    // Pacdora 2026-12-31: custom white/kraft mids identical, width
    // 315.5 to t0.5 then 315 from t0.6; height 204.5 - t from t0.6
    // (E1.5 203, B3 201.5 read). Kraft custom follows white custom;
    // custom corrugated every 0.1 keeps width 315.
    for (let i = 2; i <= 8; i++) {
        const t = i / 10;
        if (t === 0.4) continue; // not Pacdora-read, see fixture
        const sheet = generateDieline(params({ thickness: t, measuredEditorStock: 'kraft-custom' }));
        expect(sheet.overallSize.width, 'kraft t' + t).toBeCloseTo(t < 0.6 ? 315.5 : 315, 2);
    }
    for (let i = 8; i <= 30; i++) {
        const t = i / 10;
        const sheet = generateDieline(params({ thickness: t, measuredEditorStock: 'corrugated-custom' }));
        expect(sheet.overallSize.width, 'corr t' + t).toBeCloseTo(315, 2);
        expect(sheet.overallSize.height, 'corr t' + t).toBeCloseTo(204.5 - t, 2);
    }
});

it('10201103 flap tiers, dust cap, menu growth and W<=L agree', () => {
    // Resized: seed flapSizes are untouched defaults, tiers are drawn and shown.
    // Pacdora sweep 2026-12-31 flap tiers (G/C/A).
    expect(resolveFlaps(params({ length: 55, width: 55 })))
        .toMatchObject({ glue: 13, tuck: 11, dust: 27, bleed: 3 });
    expect(resolveFlaps(params({ length: 150, width: 75 })))
        .toMatchObject({ glue: 16, tuck: 20, dust: 48, bleed: 3 });
    expect(resolveFlaps(params({ length: 225, width: 75 })))
        .toMatchObject({ glue: 19, tuck: 25, dust: 50, bleed: 3 });
    expect(resolveFlaps(params({ length: 101, width: 63, depth: 47 })))
        .toMatchObject({ glue: 16, tuck: 15, dust: 39, bleed: 3 });
    expect(resolveFlaps(params({ length: 76, measuredEditorStock: 'corrugated-e', thickness: 1.5 })))
        .toMatchObject({ glue: 16, tuck: 13, dust: 38, bleed: 5 });
    const dust = generateDieline(params({ length: 75 })).panels.find(p => p.id === 'top-dust-1')!;
    expect(Math.max(...dust.polygon.map(p => -p.y))).toBeCloseTo(37, 1);
    // Menu: N-B at default, C/BE greyed; C/BE on large, custom corrugated to 4.
    expect(boxStock(params({}), 'corrugated-b')).toBe('on');
    expect(boxStock(params({}), 'corrugated-c')).toBe('greyed');
    expect(boxStock(params({ length: 200, width: 160 }), 'corrugated-be')).toBe('on');
    expect(boxStock(params({}), 'kraft-200g')).toBe('none');
    expect(boxStock(params({}), 'kraft-120g')).toBe('greyed');
    expect(boxMaxThickness(params({}))).toBe(3);
    expect(boxMaxThickness(params({ length: 200, width: 160 }))).toBe(4);
    expect(pacdoraFormSize(params({ length: 60, width: 80 }))).toEqual({ width: 60 });
    // Bleed follows the board even without a stock slug above 0.8 mm.
    expect(resolveFlaps(params({ thickness: 1.5 })).bleed).toBe(5);
    expect(resolveFlaps(params({ thickness: .8 })).bleed).toBe(3);
    expect(pacdoraFormSize(params({ length: 10, width: 5, depth: 10 })))
        .toEqual({ length: 15.6, width: 10.6, depth: 20.6 });
});

it('10201103 large L glue cap, repeated bottom notches, Y cap, custom axis', () => {
    // Pacdora W75 H60 t0.7 table: excess over 2L+2W 15/15/18/34/44/44/44,
    // glue drawn 16/16/19/35/45/45/45 with trim 1; Y cap 215.8 from L225.
    // Glue growth thresholds between reads are fitted, not probed.
    const table: [number, number, number][] = [[75, 16, 315], [150, 16, 465], [225, 19, 618], [300, 35, 784], [400, 45, 994], [500, 45, 1194], [600, 45, 1394]];
    for (const [length, glue, width] of table) {
        const sheet = generateDieline(params({ length, thickness: .7, measuredEditorStock: 'white-custom' }));
        expect(resolveFlaps(params({ length })).glue, 'glue L' + length).toBe(glue);
        expect(sheet.overallSize.width, 'width L' + length).toBeCloseTo(width, 2);
        expect(sheet.overallSize.height, 'height L' + length).toBeLessThanOrEqual(215.8 + .02);
    }
    const large = generateDieline(params({ length: 500, thickness: .7, measuredEditorStock: 'white-custom' }));
    expect(large.overallSize.height).toBeCloseTo(215.8, 2);
    // n=ceil(500/150)=4 pairs, s=62.5: back deep-first, front shallow-first.
    const back = large.panels.find(p => p.id === 'bottom-back')!;
    const front = large.panels.find(p => p.id === 'bottom-front')!;
    const ys = (p: typeof back) => [...new Set(p.polygon.map(q => Math.round(q.y * 100) / 100))].sort((a, b) => a - b);
    expect(ys(back)).toContain(60 + 56.5); // deep 0.7W+4
    expect(ys(back)).toContain(60 + 56.5 - 18); // notch depth 0.24W
    expect(ys(front)).toContain(60 + 56.5 - 18);
    const tongue = large.panels.find(p => p.id === 'bottom-front-tab')!;
    expect(Math.max(...tongue.polygon.map(p => p.x)) - Math.min(...tongue.polygon.map(p => p.x))).toBeLessThanOrEqual(25);
    // Custom axis at L500: width 1194.5 to t0.5, 1194 from t0.6 (trim step
    // only); height 215.75 t0.5, 215.8 t0.7 Pacdora.
    for (const [t, width] of [[.2, 1194.5], [.5, 1194.5], [.6, 1194], [.7, 1194], [.8, 1194]] as const) {
        const sheet = generateDieline(params({ length: 500, thickness: t, measuredEditorStock: 'white-custom' }));
        expect(sheet.overallSize.width, 'cap t' + t).toBeCloseTo(width, 2);
    };
});

