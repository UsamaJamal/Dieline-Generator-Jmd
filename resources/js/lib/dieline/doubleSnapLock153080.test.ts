import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { flapGroups, generateDieline, resolveFlaps } from './index';
import { svgPathToPolylines } from './svgPath';
import { buildAssembly } from '../three/assembly';
import { foldedBounds } from '../three/foldShape';
import { styleOrientation } from '../three/foldTree';
import { materialFor } from '../three/materials';
import { boxStock } from '../three/boxStock';
import { dielineToDxf } from '../export/dxf';
import { parseDxfDieline } from './upload';

const params: BoxParams = { style: 'double-snap-lock', unit: 'mm', construction: 'folding', length: 306, width: 201, depth: 61, thickness: 1.5 };

describe('153080 Double Snap Lock Auto Bottom Flip Top Box', () => {
    it('matches the supplied dimension and distinct cutter paths', () => {
        const result = generateDieline(params);
        expect(result.overallSize).toEqual({ width: 624, height: 563 });
        const cut = svgPathToPolylines(result.cutPath);
        expect(cut).toHaveLength(5); // One perimeter and the four lock slots.
        expect(cut.every((p) => p.closed)).toBe(true);
        expect(result.creasePaths).toHaveLength(18);
        expect(svgPathToPolylines(result.bleedPath)).toHaveLength(1);
    });

    it('separates bleed from cut/fold when exported, and does not import bleed as cut', () => {
        const dxf = dielineToDxf(generateDieline(params));
        expect(dxf).toContain('\n8\nBLEED\n');
        expect(dxf.match(/\n8\nFOLD\n/g)).toHaveLength(18);
        const imported = parseDxfDieline(dxf, 'snap-lock.dxf');
        expect(imported.widthMm).toBe(624);
        expect(imported.heightMm).toBe(563);
        expect(imported.lines.filter((l) => l.tag === 'cut')).toHaveLength(dxf.match(/\n8\nCUT\n/g)!.length);
    });

    it('resizes, exposes adjustable flap groups, and can disable bleed', () => {
        const p: BoxParams = { ...params, length: 360, width: 240, depth: 70, flapSizes: { dust: 40, lockTab: 33, lockSpacing: 75, slot: 6, innerWall: 120, bleed: 0 } };
        const result = generateDieline(p);
        expect(result.overallSize.width).toBeGreaterThan(624);
        expect(result.overallSize.height).toBeGreaterThan(563);
        expect(result.bleedPath).toBe('');
        expect(svgPathToPolylines(result.cutPath)).toHaveLength(5);
        expect(resolveFlaps(p).lockTab).toBe(33);
        expect(flapGroups(p).map((g) => g.label)).toEqual(['Corner flaps', 'Locking tabs and slots', 'Lid side flaps', 'Bleed']);
    });

    it('provides a finite staged folded assembly and all four board families', () => {
        const result = generateDieline(params);
        expect(result.panels).toHaveLength(19);
        expect(result.panels.filter((p) => !p.parentId)).toHaveLength(1);
        for (const progress of [0, 0.25, 0.65, 1]) {
            expect(buildAssembly(params.style, result, progress, 1.5)).toHaveLength(1);
            const folded = foldedBounds(result.panels, progress, styleOrientation(params.style));
            expect(folded.min.toArray().every(Number.isFinite)).toBe(true);
            expect(folded.max.toArray().every(Number.isFinite)).toBe(true);
        }
        const closed = foldedBounds(result.panels, 1, styleOrientation(params.style));
        expect(closed.max.x - closed.min.x).toBeCloseTo(201, 3);
        expect(closed.max.z - closed.min.z).toBeCloseTo(306, 3);
        expect(materialFor(params, 'white')).toBe('corrugated-e');
        for (const slug of ['white-350g', 'kraft-250g', 'art-200g', 'corrugated-e']) expect(boxStock(params, slug)).toBe('on');
    });
});
