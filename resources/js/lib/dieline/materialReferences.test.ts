import { catalogueCaliper, catalogueMeasurement } from './catalogueMeasurements';
import { describe, expect, it } from 'vitest';
import { generateDieline } from './index';
import { bounds } from './geometry';
import { pickBasicDimensions } from '@/components/editor/dielineAnnotations';
import type { BoxParams } from '@/types/design';

// Pacdora, 2026-12-21, Manufacture in mm. See docs/material-checks-2026-12-21.md.
// Named grade, caliper, 109020 width/height, 102010 width/height.
const grades = [
    ['White 210', .27, 509.46, 330, 377.9, 282.6],
    ['White 250', .35, 509.30, 329.30, 377.9, 282.5],
    ['White 300', .42, 509.16, 329.16, 377.9, 282.35],
    ['White 350', .50, 509, 329, 377.9, 282.25],
    ['White 400', .55, 508.90, 328.90, 377.9, 282.45],
    ['Kraft 190', .26, 509.48, 330, 377.9, 282.6],
    ['Kraft 250', .33, 509.34, 330, 377.9, 282.5],
    ['Kraft 350', .46, 509.08, 329.08, 377.9, 282.3],
    ['Art 200', .20, 509.60, 330, 377.9, 282.7],
    ['Art 350', .32, 509.36, 330, 377.9, 282.5],
    ['N', 1, 508, 328, 377.4, 282],
    ['F', 1.2, 507.6, 328, 377.4, 281.8],
    ['E', 1.5, 507, 327, 377.4, 281.5],
    ['B', 3, 501, 322, 377.4, 280],
] as const;

const folding = { style: 'reverse-tuck', construction: 'folding', unit: 'mm' } as const;

function checkSheet(p: BoxParams, width: number, height: number) {
    const sheet = generateDieline(p);
    const outline = bounds(sheet.panels.map(panel => panel.polygon));
    expect(outline.width).toBeCloseTo(width, 5);
    expect(outline.height).toBeCloseTo(height, 5);
    expect(sheet.overallSize.width).toBeCloseTo(width, 5);
    expect(sheet.overallSize.height).toBeCloseTo(height, 5);
    return sheet;
}

describe('Manufacture sheet measurements', () => {
    it.each(grades)('109020 %s', (_, thickness, w, h) => {
        const params = { ...folding, length: 163.5, width: 62, depth: 208, thickness, options: { arcOverlap: true } };
        const sheet = checkSheet(params, w, h);
        for (const side of ['outside', 'inside'] as const) {
            expect(pickBasicDimensions(sheet, side, params).find(d => d.orientation === 'vertical')?.valueMm).toBeCloseTo(208, 4);
        }
    });
    it.each(grades)('102010 %s', (_, thickness, _w, _h, w, h) => {
        checkSheet({ ...folding, length: 120.6, width: 60.6, depth: 161.1, thickness, options: { bottom: 'snap-lock' } }, w, h);
    });
    it.each([[.14,619.86],[.2,619.8],[.26,619.74],[.27,619.73],[.32,619.68],[.33,619.67],[.35,619.65],[.42,619.58],[.46,619.54],[.5,619.5]])('220012 at %s mm', (thickness,w) => {
        checkSheet({ ...folding, style: 'shopping-bag', length: 220, width: 80, depth: 280, thickness }, w, 380);
    });
});

// 151070 live SVG, 302 x 205.5 x 52 mm. Named grade, t, sheet W/H,
// first lid crease y, rim depth, lock tongue depth, taper.
const flipBoards = [
    ['Art 200', .2, 445.6, 594.3, 230.8, .5, 1.5, .25],
    ['Art 350', .32, 445.36, 594.18, 230.18, 1, 2.25, .25],
    ['Kraft 190', .26, 445.48, 594.24, 230.74, .5, 2.25, .25],
    ['Kraft 250', .33, 445.34, 594.17, 230.17, 1, 2.25, .25],
    ['Kraft 350', .46, 445.08, 594.04, 230.04, 1, 2.25, .5],
    ['White 210', .27, 445.46, 594.23, 230.73, .5, 2.25, .25],
    ['White 250', .35, 445.3, 594.15, 230.15, 1, 2.25, .25],
    ['White 300', .42, 445.16, 594.08, 230.08, 1, 2.25, .5],
    ['White 350', .5, 445, 594, 229.5, 1.5, 2.25, .5],
    ['White 400', .55, 444.9, 593.95, 229.45, 1.5, 2.25, .5],
    ['N', 1, 444, 593.5, 227.5, 3, 3, 1],
    ['F', 1.2, 443.6, 593.3, 226.8, 3.5, 3, 1.25],
    ['E', 1.5, 443, 593, 225, 5, 3.75, 1.5],
    ['B', 3, 440, 592, 219.5, 9, 6.5, 3],
    ['C', 4, 438, 591, 215.5, 12, 8, 4],
    ['BE', 4, 438, 591, 215.5, 12, 8, 4],
    ['A', 5, 436, 590, 211.5, 15, 9.5, 5],
] as const;

it.each(flipBoards)('151070 %s', (_, thickness, w, h, y, rim, tongue, taper) => {
    const sheet = checkSheet({ style: 'flip-cover-151070', construction: 'corrugated', unit: 'mm', length: 302, width: 205.5, depth: 52, thickness }, w, h);
    const panel = (id:string) => sheet.panels.find(p=>p.id===id)!;
    expect(panel('lid').hinge!.a.y).toBeCloseTo(y, 5);
    expect(bounds([panel('front-tuck').polygon]).height).toBeCloseTo(rim, 5);
    const slot = bounds([panel('base').holes![0]]);
    expect(slot.height).toBeCloseTo(rim, 5);
    const cut = sheet.cutPath.match(/-?[\d.]+/g)!.map(Number);
    const pair = (x:number, y:number) => cut.some((v,i)=>i%2===0 && Math.abs(v-x)<.0001 && Math.abs(cut[i+1]-y)<.0001);
    expect(pair(slot.minX, h - tongue)).toBe(true);
    expect(pair(slot.minX + taper, h)).toBe(true);
});

it('15001103 uses the reported 350 gsm White sheet at the measured size only', () => {
    const p: BoxParams = { ...folding, style: 'flip-top-gift', length: 304, width: 304, depth: 101, thickness: .5 };
    checkSheet({ ...p, flipTopGiftWhite350Profile: true }, 911, 710.5);
    expect(generateDieline(p).overallSize.height).toBeCloseTo(715.5);
});

describe('New product and material selection', () => {
    it('replaces the old Flip Covers factory size without mutating the product or overriding manual flaps', () => {
        const old = { ...folding, style: 'flip-cover-151070', length: 300, width: 205, depth: 50, thickness: 1.5 } as const;
        const route = 'custom-dimensions-flip-top-flip-covers';
        const preset = catalogueMeasurement(old, route)!;
        expect(preset.params).toMatchObject({ length: 302, width: 205.5, depth: 52 });
        expect(old.length).toBe(300);
        expect(catalogueMeasurement(old,'flip-top-gift-box')).toBeUndefined();
        expect(catalogueMeasurement({ ...old, flapSizes: { tuck: 18 } },route)).toBeUndefined();
    });
    it.each([['corrugated-n', .8, 1], ['corrugated-f', .9, 1.2], ['corrugated-be', 4.5, 4], ['corrugated-custom', 1.12, 1.12]] as const)('corrects stale library calipers on selection of %s', (slug, old, t) => {
        const p: BoxParams = { ...folding, style: 'flip-cover-151070', length: 302, width: 205.5, depth: 52, thickness: 1.5 };
        expect(catalogueCaliper(p, slug, old)).toBe(t);
        expect(catalogueCaliper({ ...p,style: 'reverse-tuck',options:{ partyFavor:true } },slug,old)).toBe(old);
    });
});

describe('Pacdora model details and demo measurements', () => {
    it('keeps 128030 default White separate from the measured alternate Kraft', () => {
        const preset = catalogueMeasurement({ ...folding, style: 'drawer', length: 150, width: 100, depth: 50, thickness: .5 }, 'drawer-box')!;
        expect(preset).toMatchObject({ material: 'white-350g', params: { length: 201.6, width: 101.6, depth: 50.6, thickness: .5 } });
    });
    it('uses the measured profile on fresh 245031 designs', () => {
        const preset = catalogueMeasurement({ ...folding, style: 'envelope', length: 220, width: 110, depth: 20, thickness: .15 }, 'envelope')!;
        expect(preset).toMatchObject({ material: 'art-custom', params: { length: 180.2, width: 110.2, thickness: .2, flapSizes: { standard: true } } });
        expect(generateDieline(preset.params).overallSize.height).toBeCloseTo(265.19, 2);
    });
    it('105014 on 0.5 mm uses the raised back crease for height', () => {
        const p = catalogueMeasurement({ ...folding, length: 100, width: 60, depth: 140, thickness: .4, options: { bottom: 'auto-lock' } }, 'auto-lock-bottom-box')!.params;
        const result = checkSheet(p, 377.9, 284.75);
        for (const [id, minY] of [['back',74.85],['front',75.35]] as const) {
            const wall = bounds([result.panels.find(panel => panel.id === id)!.polygon]);
            expect(wall.minY).toBeCloseTo(minY, 5);
            expect(wall.maxY).toBeCloseTo(236.45, 5);
        }
        checkSheet({ ...p, thickness: .4 }, 377.9, 285.25);
    });
});

describe('Current Pacdora Manufacture defaults from the rendered editor', () => {
    it.each([
        ['folder', 228.6, 304.8, 102, .42, undefined, 517.2, 406.8],
        ['cord-gable', 70, 50, 60, .5, undefined, 252.5, 152.5],
        ['hinged-lid-tray', 200, 150, 51, .5, {window: true}, 409.6, 748.1],
    ] as const)('%s has the measured sheet extent', (style, length, width, depth, thickness, options, w, h) => {
        const result = generateDieline({ ...folding, style, length, width, depth, thickness, options });
        expect(result.overallSize.width).toBeCloseTo(w, 2);
        expect(result.overallSize.height).toBeCloseTo(h, 2);
    });
});
