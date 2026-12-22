import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import catalogue from '@/fixtures/dielines/catalogue-local-20261221.json';
import added from '@/fixtures/dielines/catalogue-added-20261221.json';
import { catalogueMeasurement } from './catalogueMeasurements';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { dielineToDxf } from '../export/dxf';
import { extractPart, generateDieline, withBoard } from './index';
import { doubleDoorSizes } from './styles/rigid-double-door';

const fixtures = 'resources/js/fixtures/dielines/';
const comparator = '../../../../scripts/compare-dieline-dxf.mjs';
const { compareDielineDxf } = await import(comparator);

// Native DXF y ranges with 3 mm bleed. The tray liner in 362081 lies 10 mm
// below the tray wrap, so each piece can be compared using its own origin.
const doorParts = ['base', 'lid', 'connect-left', 'connect-right', 'base-board', 'lid-board', 'bottom-board'];
const references = [
    { id: 362080, slug: 'double-door-open-luxury-box', parts: doorParts, starts: [63, 373.7, 694.3, 891.9, 1089.5, 1365.5, 1690], count: 402 },
    { id: 362081, slug: 'double-door-rigid-gift-box', parts: ['liner', ...doorParts], starts: [63, 172.1, 533.8, 854.4, 1052, 1249.6, 1525.6, 1850.1], count: 420 },
    { id: 36001004, slug: 'square-double-opening-perfume-box', parts: ['base', 'lid', 'base-board', 'lid-board'], starts: [63, 538.5, 1024.7, 1454.7], count: 296 },
] as const;

for (const { id, slug, parts, starts, count } of references) {
    const params = catalogue.products[slug] as BoxParams;
    const file = readdirSync(fixtures).find(f => f.includes('-' + id + '-') && f.endsWith('-reference.dxf'))!;
    const dxf = readFileSync(fixtures + file, 'utf8').replaceAll('\r', '');
    const [header, records] = dxf.split('\nENTITIES\n');
    const entities = records.split('  0\nENDSEC')[0].split(/(?=  0\n(?:LINE|ARC)\n)/);
    it(id + ' preserves the supplied layer geometry when exporting a single piece', { timeout: 60000 }, () => {
        expect(entities).toHaveLength(count);
        const result = generateDieline(params);
        expect(result.dxfBleed).toBe(true);
        let compared = 0;
        parts.forEach((part, i) => {
            const selected = entities.filter(entity => {
                const y = Number(entity.match(/\n 20\n([^\n]+)/)![1]);
                return y >= starts[i] - 3.001 && y < (starts[i + 1] ?? Infinity) - 3.001;
            });
            compared += selected.length;
            // A few 0.000001 mm folds collapse at the exporter's 0.0001 mm
            // precision. Check each source location and multiplicity before
            // excluding those degenerate marks from the distance comparison.
            const tiny: Record<string, number[]> = {
                '362080/lid-board': [1, 93.7, 1600], '362081/lid-board': [1, 93.7, 1760.1],
                '362081/base': [2, 114.1, 256.2], '36001004/base-board': [4, 90, 1304.7],
                '36001004/lid-board': [4, 92, 1743],
            };
            const [expected = 0, x, y] = tiny[id + '/' + part] ?? [];
            const usable = selected.filter(line => {
                if (!line.includes('\nfolds\n')) return true;
                const at = (code: number) => Number(line.split('\n ' + code + '\n')[1].split('\n')[0]);
                const distance = Math.hypot(at(10) - at(11), at(20) - at(21));
                if (distance > .0000011) return true;
                expect(distance).toBeCloseTo(.000001, 8);
                expect(at(10)).toBeCloseTo(x, 5);
                expect(at(20)).toBeCloseTo(y, 5);
                return false;
            });
            expect(selected.length - usable.length).toBe(expected);
            const native = header + '\nENTITIES\n' + usable.join('') + '  0\nENDSEC\n  0\nEOF\n';
            const local = extractPart(result, part);
            const { layers, referenceOverallMm: size } = compareDielineDxf(native, dielineToDxf(local), .02);
            expect(local.overallSize.width, part).toBeCloseTo(size.width, 3);
            expect(local.overallSize.height, part).toBeCloseTo(size.height, 3);
            for (const key of ['cut', 'crease', 'bleed']) {
                const absent = key === 'bleed' ? part.endsWith('-board') : key === 'crease' && ['liner', 'bottom-board'].includes(part);
                expect(layers[key].status, part + ' ' + key + ' ' + JSON.stringify(layers[key])).toBe(absent ? 'absent in both; not checked' : 'sampled match');
            }
        });
        expect(compared).toBe(count);
    });

    if (id !== 36001004) it(id + ' holds manufacture settings across core changes and respects Inside', () => {
        let current = params;
        for (const t of [2, 2.5, 3, 1.5]) {
            current = { ...current, ...withBoard(current, t, 'manufacture') };
            expect(doubleDoorSizes(current).tray).toEqual({ length: 123, width: 103, height: 41.5 });
            expect(current.thickness).toBe(t);
            expect(current.rigid?.boardThickness).toBe(t);
        }
        expect(withBoard(params, 3, 'inside')).not.toHaveProperty('length');
        expect(generateDieline({ ...params, ...withBoard(params, 2) }).partPaths).toBeUndefined();
    });
}

// These are local assembly checks. The source files contain no animation.
const magnetic = catalogueMeasurement(added['magnetic-gift-box'] as BoxParams, 'magnetic-gift-box')!.params;
it('36101102 loads the original drawing dimensions on a fresh selection', () => {
    expect(magnetic).toMatchObject({ length: 302, width: 215, depth: 74, thickness: 2 });
    expect(extractPart(generateDieline(magnetic), 'base-board').overallSize).toEqual({ width: 454, height: 367 });
});

for (const params of [...references.map(({ slug }) => catalogue.products[slug] as BoxParams), magnetic]) {
    it(params.style + ' has finite assembled surfaces at all four selectable core calipers', { timeout: 60000 }, () => {
        for (const t of [1.5, 2, 2.5, 3]) {
            const source = { ...params, ...withBoard(params, t) };
            const sheet = generateDieline(source);
            for (const progress of [0, .5, 1]) {
                const pieces = buildAssembly(source.style, sheet, progress, t);
                expect(pieces.map(p => p.key)).toEqual(expect.arrayContaining(['base', 'lid']));
                for (const piece of pieces) {
                    const b = foldedBounds(piece.result.panels, piece.fold, piece.orientation);
                    expect([...piece.position, ...b.min.toArray(), ...b.max.toArray()].every(Number.isFinite)).toBe(true);
                }
            }
        }
    });
}
