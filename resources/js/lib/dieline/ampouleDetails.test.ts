import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { generateAmpoule } from './styles/ampoule';
import { bounds } from './geometry';
import { svgPathToPolylines } from './svgPath';
import { flapFields, flapGroups } from './flaps';
import { boxFlapPlaces } from '../../components/editor/boxFlapPlaces';

const params: BoxParams = { style: 'buttonhole-ampoule', construction: 'folding', length: 45, width: 40, depth: 60, thickness: 0.5, unit: 'mm' };

describe('ampoule flap details', () => {
    it('provides a field and a marker for every flap setting', () => {
        const fields = flapFields(params), places = boxFlapPlaces(generateAmpoule(params), params, 4, () => 4);
        for (const group of flapGroups(params)) {
            for (const key of [group.size, ...group.more.map((field) => field.key)]) {
                expect(fields[key], key).toBeDefined();
                const mark = places[key]?.();
                expect(mark, key).toBeDefined();
                expect(mark?.line || mark?.to, key).toBeTruthy();
            }
        }
    });
    it('keeps the optional slot count unitless when dimensions are in inches', () => {
        const inch: BoxParams = { ...params, length: 45 / 25.4, width: 40 / 25.4, depth: 60 / 25.4, thickness: 0.5 / 25.4, unit: 'in', flapSizes: { ampouleSlots: 1 } };
        expect(flapFields(inch).ampouleSlots).toMatchObject({ value: 1, min: 0, max: 2, unit: '' });
        expect(generateAmpoule(inch).panels.find((p) => p.id === 'bottom-left')?.holes).toHaveLength(1);
    });
    it('changes the bleed outline without moving the cutting lines', () => {
        const before = generateAmpoule(params);
        const after = generateAmpoule({ ...params, flapSizes: { bleed: 5 } });
        expect(after.bleedPath).not.toBe(before.bleedPath);
        expect(after.cutPath).toBe(before.cutPath);
        expect(after.bleedPath).not.toMatch(/NaN|Infinity/);
        const a = bounds(svgPathToPolylines(before.bleedPath).map((p) => p.pts));
        const b = bounds(svgPathToPolylines(after.bleedPath).map((p) => p.pts));
        expect(b.minX).toBeCloseTo(a.minX - 2, 0);
        expect(b.maxX).toBeCloseTo(a.maxX + 2, 0);
    });
    it('changes the tuck corner cut when its radius changes', () => {
        const before = generateAmpoule(params);
        const after = generateAmpoule({ ...params, flapSizes: { tuckRadius: 3 } });
        expect(after.cutPath).not.toBe(before.cutPath);
        expect(after.cutPath).not.toMatch(/NaN|Infinity/);
    });
    it('moves the tuck shoulder cuts and crease ends when the shoulder length changes', () => {
        const before = generateAmpoule(params);
        const after = generateAmpoule({ ...params, flapSizes: { lock: 8 } });
        expect(after.cutPath).not.toBe(before.cutPath);
        expect(after.creasePaths).not.toEqual(before.creasePaths);
    });
    it('changes the thumb cut and the matching 3D panel when its width changes', () => {
        const before = generateAmpoule(params);
        const after = generateAmpoule({ ...params, flapSizes: { thumbWidth: 14 } });
        expect(after.cutPath).not.toBe(before.cutPath);
        expect(after.panels.find((p) => p.id === 'back')?.polygon).not.toEqual(before.panels.find((p) => p.id === 'back')?.polygon);
    });
    it('changes the snap-lock cut and the matching 3D flap when its depth changes', () => {
        const before = generateAmpoule(params);
        const after = generateAmpoule({ ...params, flapSizes: { tab: 8 } });
        expect(after.cutPath).not.toBe(before.cutPath);
        expect(after.panels.find((p) => p.id === 'bottom-left')?.polygon).not.toEqual(before.panels.find((p) => p.id === 'bottom-left')?.polygon);
    });
    it('changes the bottom side flap step when its height changes', () => {
        const before = generateAmpoule(params);
        const after = generateAmpoule({ ...params, flapSizes: { autoStep: 4 } });
        expect(after.cutPath).not.toBe(before.cutPath);
        expect(after.cutPath).not.toMatch(/NaN|Infinity/);
    });
    it.each([
        ['dustRadius', 3], ['dustAngle', 20], ['dustGap', 1], ['dustFoot', 2],
        ['dustShoulderWidth', 1], ['dustShoulderHeight', 1], ['dustLidGap', 1],
        ['dustLidTop', 2], ['dustLidFoot', 1], ['dustRelief', 1], ['dustOffset', 1],
    ] as const)('changes the dust cut for %s', (key, value) => {
        const baseline = generateAmpoule({ ...params, flapSizes: { dust: 22 } });
        const changed = generateAmpoule({ ...params, flapSizes: { dust: 22, [key]: value } });
        expect(changed.cutPath).not.toBe(baseline.cutPath);
        expect(changed.cutPath).not.toMatch(/NaN|Infinity/);
    });
    it('updates bleed when a dust flap shape is edited', () => {
        const before = generateAmpoule(params);
        const after = generateAmpoule({ ...params, flapSizes: { dustRadius: 3 } });
        expect(after.bleedPath).not.toBe(before.bleedPath);
        expect(after.bleedPath).not.toMatch(/NaN|Infinity/);
    });
    it.each([
        ['tuckAngle', 8], ['tuckGap', 1], ['lockOffset', 1], ['lockNotch', 1], ['lockRadius', 0.2],
    ] as const)('changes the tuck cut for %s', (key, value) => {
        const baseline = generateAmpoule({ ...params, flapSizes: { tuckAngle: 0 } });
        const changed = generateAmpoule({ ...params, flapSizes: { tuckAngle: 0, [key]: value } });
        expect(changed.cutPath).not.toBe(baseline.cutPath);
        expect(changed.cutPath).not.toMatch(/NaN|Infinity/);
    });
    it.each([
        ['ampouleSlots', 1], ['autoAngle', 8], ['autoRadius', 2], ['autoTabRadius', 1], ['autoRelief', 1],
    ] as const)('changes the snap-lock cut for %s', (key, value) => {
        const baseline = generateAmpoule(params);
        const changed = generateAmpoule({ ...params, flapSizes: { [key]: value } });
        expect(changed.cutPath).not.toBe(baseline.cutPath);
        expect(changed.cutPath).not.toMatch(/NaN|Infinity/);
    });
});
