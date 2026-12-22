import { expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { bounds, generateDieline } from './index';
import { carryDetails } from '../../components/editor/carryMeasurements';
import { convertFlaps } from './flaps';

const p: BoxParams = { style: 'carry-handle', length: 203, width: 150, depth: 52, thickness: 1.5, unit: 'mm', construction: 'folding' };

// 121082, Measure at fixed Manufacture size. Source and limits in trays-20261221.md.
it.each([
    ['N', 1, 553], ['F', 1.2, 552.6], ['E', 1.5, 553], ['B', 3, 552], ['C', 4, 551],
] as const)('121082 matches the %s-flute sheet dimensions and preserves the base', (_, thickness, height) => {
    const sheet = generateDieline({ ...p, thickness });
    const cut = bounds(sheet.panels.map(panel => panel.polygon));
    expect(cut.width).toBeCloseTo(453, 5);
    expect(cut.height).toBeCloseTo(height, 5);
    const base = bounds([sheet.panels.find(panel => panel.id === 'base')!.polygon]);
    expect(base.width).toBeCloseTo(203, 5);
    expect(base.height).toBeCloseTo(150, 5);
    if (height !== 553) {
        const initial = generateDieline(p);
        expect(sheet.cutPath).not.toBe(initial.cutPath);
        expect(sheet.creasePaths).not.toEqual(initial.creasePaths);
    }
});

it('resizes both handle openings and the grip together, including inch inputs', () => {
    const flapSizes = { gableSD: 95, gableHT: 28 };
    for (const config of [
        { ...p, flapSizes },
        { ...p, length: 203 / 25.4, width: 150 / 25.4, depth: 52 / 25.4, thickness: 1.5 / 25.4, unit: 'in' as const, flapSizes: convertFlaps(flapSizes, 'mm', 'in') },
    ]) {
        const sheet = generateDieline(config);
        for (const id of ['handle-front', 'handle-back']) {
            const hole = bounds(sheet.panels.find(panel => panel.id === id)!.holes!);
            expect(hole.width).toBeCloseTo(95, 2);
            expect(hole.height).toBeCloseTo(28, 2);
        }
        const grip = sheet.panels.find(panel => panel.id === 'back-grip-upper')!.hinge!;
        expect(grip.b.x - grip.a.x).toBeCloseTo(67, 2);
    }
});

it('applies KD1 to both flaps and updates the Details measurement', () => {
    const config = { ...p, flapSizes: { gableHR1: 68 } };
    const sheet = generateDieline(config);
    for (const id of ['left-flap', 'right-flap']) expect(bounds([sheet.panels.find(panel => panel.id === id)!.polygon]).width).toBeCloseTo(68, 5);
    expect(sheet.overallSize.width).toBeCloseTo(443, 5);
    expect(carryDetails(config).find(d => d.key === 'gableMating')?.children?.[0].value).toBe(68);
});

it('updates bleed independently of the cutting and scoring paths', () => {
    const initial = generateDieline(p);
    const changed = generateDieline({ ...p, flapSizes: { gableBleed: 3 } });
    expect(changed.bleed).toBe(3);
    expect(changed.bleedPath).not.toEqual(initial.bleedPath);
    expect(changed.cutPath).toEqual(initial.cutPath);
    expect(changed.creasePaths).toEqual(initial.creasePaths);
});

// Live Manufacture sheet, 2026-12-21. The stock marker is applied to the
// geometry input only. The unmarked .50 mm drawing has a separate fixture.
it.each([
    ['art-200g', .20, 202.60, 28.1],
    ['art-350g', .32, 202.36, 28.12],
    ['white-210g', .27, 202.46, 28.12],
    ['white-250g', .35, 202.30, 28.15],
    ['white-300g', .42, 202.16, 28.17],
    ['white-350g', .50, 202, 28.2],
    ['white-400g', .55, 201.90, 28.2],
    ['kraft-190g', .26, 202.48, 28.11],
    ['kraft-250g', .33, 202.34, 28.13],
    ['kraft-350g', .46, 202.08, 28.16],
] as const)('121082 %s matches the live sheet, roof, floor and ear positions', (carryStock, thickness, width, earX) => {
    const config = { ...p, thickness, carryStock, flapSizes: { standard: true } as const };
    const sheet = generateDieline(config);
    const poly = (id: string) => sheet.panels.find(f => f.id === id)!.polygon;
    expect(sheet.overallSize).toEqual({ width: 453, height: 554 });
    expect(bounds([poly('base')])).toMatchObject({ minX: 125, minY: 202, width: 203, height: 150 });
    const roof = bounds([poly('top-back')]);
    expect(roof).toMatchObject({ minX: 125 + thickness, minY: 75, height: 75 });
    expect(roof.width).toBeCloseTo(width, 5);
    expect(poly('back-ear-left')).toContainEqual({ x: earX, y: carryStock === 'white-400g' ? 199 : 200 });
    expect(poly('front-ear-left')).toContainEqual({ x: earX, y: 404 - thickness });
    expect(carryDetails(config).find(d => d.key === 'gableAngle')?.value).toBe(thickness);
    expect(sheet.cutPath + sheet.creasePaths.join(' ')).not.toMatch(/NaN|Infinity/);
});

it('keeps BE wall radii, lock shoulders and crown distinct from White 350', () => {
    const sheet = generateDieline({ ...p, carryStock: 'corrugated-be', thickness: 4 });
    const poly = (id: string) => sheet.panels.find(f => f.id === id)!.polygon;
    expect(sheet.overallSize).toEqual({ width: 453, height: 551 });
    expect(bounds([poly('base')])).toMatchObject({ minX: 125, minY: 200.5, width: 203, height: 150 });
    expect(bounds([poly('top-back')])).toMatchObject({ minX: 129, minY: 75, width: 195, height: 73.5 });
    expect(poly('back')).toContainEqual({ x: 126.5, y: 200.5 });
    expect(poly('back-ear-left')).toEqual(expect.arrayContaining([
        { x: 129, y: 198 }, { x: 32.5, y: 152.5 }, { x: 40.5, y: 152.5 }, { x: 59.009, y: 174.42 },
    ]));
    expect(poly('front-ear-left')).toContainEqual({ x: 59.105, y: 380.234 });
    expect(poly('handle-back')).toContainEqual({ x: 153.895, y: 0 });
});

it('keeps saved, custom-caliper, resized and windowed boxes outside the new White 350 route', () => {
    const fresh = { ...p, carryStock: 'white-350g', thickness: .5 };
    const sheet = generateDieline(fresh);
    const poly = (id: string) => sheet.panels.find(f => f.id === id)!.polygon;
    expect(poly('back-ear-left')).toContainEqual({ x: 125.26, y: 201.073 });
    expect(poly('front-ear-left')).toContainEqual({ x: 51.099, y: 378.302 });
    expect(poly('handle-back')).toContainEqual({ x: 148.479, y: 0 });
    for (const change of [{ carryStock: undefined }, { thickness: .49 }, { length: 204 }, { options: { window: true } }]) {
        expect(generateDieline({ ...fresh, ...change }).overallSize.height).toBe(553);
    }
});
