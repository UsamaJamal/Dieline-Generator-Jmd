import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { dielineToDxf } from '../export/dxf';
import { resolveFlaps } from './flaps';
import { generateDieline } from './index';
import { measured0409Stock } from './styles/fefco0409-profile';

const defaults: BoxParams = {
    style: 'fefco-0409', construction: 'corrugated', unit: 'mm',
    length: 305, width: 202, depth: 62, thickness: 5,
};
const a = { fefco0409StockProof: '151010-a5' } as const;
const ab = { fefco0409StockProof: '151010-ab7' } as const;

describe('FEFCO 0409 native Manufacture stock references', () => {
    it.each([
        { options: a, thickness: 5, flatHeight: 444, walls: [59, 261, 323, 530] },
        { options: ab, thickness: 7, flatHeight: 450, walls: [57, 259, 321, 530] },
    ])('matches measured flat bounds and creases at $thickness mm', ({ options, thickness, flatHeight, walls }) => {
        const params = { ...defaults, thickness, options };
        const result = generateDieline(params);
        expect(result.overallSize).toEqual({ width: 592, height: flatHeight });
        expect(resolveFlaps(params).cornerFlap).toBe(64);
        const hinges = ['left', 'right', 'cover', 'end'].map(id => result.panels.find(panel => panel.id === id)!.hinge!);
        expect(hinges.map(hinge => hinge.a.x)).toEqual(walls);
        expect(hinges[1].b.y - hinges[1].a.y).toBe(305 - 2 * thickness);
        expect(hinges[2].a.x - hinges[1].a.x).toBe(62);
        expect(dielineToDxf(result)).toContain('\n8\nBLEED\n');
    });

    it('matches the smaller measured 5 mm reference without changing unproven customs', () => {
        const smaller = { ...defaults, length: 273, width: 193, depth: 58 };
        const params = { ...smaller, options: a };
        expect(generateDieline(params).overallSize).toEqual({ width: 562, height: 404 });
        expect(resolveFlaps(params)).toMatchObject({ cornerFlap: 60, fefcoThumbRadius: 7, fefcoThumbDepth: 7 });
        expect(measured0409Stock(smaller)).toBeUndefined();
        expect(measured0409Stock({ ...params, flapSizes: { cornerFlap: 60 } })).toBe('151010-a5');
    });

    it('retains the AB-only paired bleed reliefs', () => {
        const aResult = generateDieline({ ...defaults, options: a });
        const abResult = generateDieline({ ...defaults, thickness: 7, options: ab });
        const lineCommands = (path: string) => path.match(/L/g)?.length;
        expect((lineCommands(abResult.bleedPath) ?? 0) - (lineCommands(aResult.bleedPath) ?? 0)).toBe(16);
    });

    it('keeps the named-stock allowance when resized or bleed is edited', () => {
        for (const [change, width, height] of [
            [{ length: 306 }, 592, 445], [{ width: 203 }, 594, 444], [{ depth: 63 }, 595, 446],
        ] as const) {
            const params = { ...defaults, ...change, options: a };
            expect(measured0409Stock(params)).toBe('151010-a5');
            expect(generateDieline(params).overallSize).toEqual({ width, height });
            expect(resolveFlaps(params).cornerFlap).toBe((change.depth ?? 62) + 2);
        }
        const noBleed = generateDieline({ ...defaults, options: a, flapSizes: { bleed: 0 } });
        expect(noBleed.cutPath).toBe(generateDieline({ ...defaults, options: a }).cutPath);
        expect(noBleed.overallSize).toEqual({ width: 592, height: 444 });
    });

    it.each<Partial<BoxParams>>([
        { thickness: 0.46 }, { thickness: 0.5 }, { thickness: 1.5 },
        { thickness: 3 }, { thickness: 4 }, { thickness: 5.1 },
        { construction: 'folding' },
    ])('does not change old/local geometry for %o', (change) => {
        const base = { ...defaults, ...change };
        expect(measured0409Stock({ ...base, options: a })).toBeUndefined();
        expect(generateDieline({ ...base, options: a })).toEqual(generateDieline(base));
        expect(dielineToDxf(generateDieline({ ...base, options: a }))).toBe(dielineToDxf(generateDieline(base)));
    });

    it('requires named evidence and does not infer it from a custom 5 or 7 mm thickness', () => {
        expect(measured0409Stock(defaults)).toBeUndefined();
        expect(measured0409Stock({ ...defaults, thickness: 7 })).toBeUndefined();
        expect(measured0409Stock({ ...defaults, options: ab })).toBeUndefined();
        expect(measured0409Stock({ ...defaults, thickness: 7, options: a })).toBeUndefined();
        expect(measured0409Stock({ ...defaults, thickness: 7, options: ab })).toBe(ab.fefco0409StockProof);
    });
});
