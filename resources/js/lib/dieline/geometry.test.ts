import { describe, expect, it } from 'vitest';
import {
    fromMm,
    roundThickness,
    area,
    bounds,
    centroid,
    mergeSegments,
    offset,
    pointInPolygon,
    polygonToPath,
    pt,
    rect,
    segmentsToPath,
    signedArea,
    toMm,
    union,
} from './geometry';

describe('geometry helpers', () => {
    it('computes area, centroid and bounds of a rectangle', () => {
        const r = rect(10, 20, 100, 50);
        expect(area(r)).toBe(5000);
        expect(signedArea(r)).toBeGreaterThan(0);
        expect(centroid(r)).toEqual({ x: 60, y: 45 });
        expect(bounds([r])).toMatchObject({ minX: 10, minY: 20, width: 100, height: 50 });
    });

    it('converts inches to mm', () => {
        expect(toMm(1, 'in')).toBeCloseTo(25.4);
        // 210 g paperboard keeps its thickness through a change of unit and back.
        expect(roundThickness(fromMm(0.27, 'in'), 'in')).toBe(0.0106);
        expect(roundThickness(toMm(0.0106, 'in'), 'mm')).toBe(0.27);
        expect(toMm(5, 'mm')).toBe(5);
    });

    it('tests points inside a polygon', () => {
        const r = rect(0, 0, 10, 10);
        expect(pointInPolygon(pt(5, 5), r)).toBe(true);
        expect(pointInPolygon(pt(15, 5), r)).toBe(false);
    });

    it('grows and shrinks polygons with clipper2', () => {
        const r = rect(0, 0, 100, 50);
        const [grown] = offset([r], 3);
        expect(bounds([grown])).toMatchObject({ minX: -3, minY: -3, width: 106, height: 56 });

        const [shrunk] = offset([r], -3);
        expect(bounds([shrunk])).toMatchObject({ minX: 3, minY: 3, width: 94, height: 44 });

        expect(offset([rect(0, 0, 4, 4)], -3)).toHaveLength(0);
    });

    it('erodes concave polygons safely without collapsing notched panels', () => {
        const notched = [pt(0, 0), pt(40, 0), pt(45, 8), pt(55, 8), pt(60, 0), pt(100, 0), pt(100, 80), pt(0, 80)];
        const shrunk = offset([notched], -3);
        expect(shrunk).toHaveLength(1);
        expect(area(shrunk[0])).toBeGreaterThan(5000);
    });

    it('grows touching panels into a single clean bleed contour without zero-area loops', () => {
        const grown = offset([rect(0, 0, 50, 40), rect(50, 0, 50, 40)], 3);
        expect(grown).toHaveLength(1);
        expect(bounds([grown[0]])).toMatchObject({ minX: -3, minY: -3, width: 106, height: 46 });
    });

    it('unions touching rectangles into one outline', () => {
        const result = union([rect(0, 0, 10, 10), rect(10, 0, 10, 10)]);
        expect(result).toHaveLength(1);
        expect(area(result[0])).toBe(200);
    });

    it('merges overlapping collinear segments and removes excluded parts', () => {
        const segs = [
            { a: pt(0, 0), b: pt(10, 0) },
            { a: pt(10, 0), b: pt(5, 0) },
            { a: pt(8, 0), b: pt(20, 0) },
        ];
        expect(mergeSegments(segs)).toEqual([{ a: pt(0, 0), b: pt(20, 0) }]);
        expect(mergeSegments(segs, [{ a: pt(5, 0), b: pt(15, 0) }])).toEqual([
            { a: pt(0, 0), b: pt(5, 0) },
            { a: pt(15, 0), b: pt(20, 0) },
        ]);
    });

    it('writes SVG path strings', () => {
        expect(polygonToPath(rect(0, 0, 1, 2))).toBe('M0 0 L1 0 L1 2 L0 2 Z');
        const square = [
            { a: pt(0, 0), b: pt(1, 0) },
            { a: pt(1, 1), b: pt(1, 0) },
            { a: pt(1, 1), b: pt(0, 1) },
            { a: pt(0, 1), b: pt(0, 0) },
        ];
        expect(segmentsToPath(square)).toBe('M0 0 L1 0 L1 1 L0 1 Z');
    });
});

describe('mirroring', () => {
    it('mirrors engine paths and polygons around the sheet centre', async () => {
        const { mirrorPathX, mirrorPolygonX } = await import('./geometry');
        expect(mirrorPathX('M0 0 L10 0 L10 5.5 Z', 100)).toBe('M100 0 L90 0 L90 5.5 Z');
        expect(mirrorPolygonX(rect(0, 0, 10, 5), 100)).toEqual([pt(100, 5), pt(90, 5), pt(90, 0), pt(100, 0)]);
    });

    it('mirrors arc commands: radii kept, sweep flipped, end point mirrored', async () => {
        const { mirrorPathX } = await import('./geometry');
        // The DXF generators (112031, 158230, 36018008, 362110, 360091) emit
        // real A commands; the old M/L/C-only mirror read the arc radii and
        // flags as coordinates and broke the inside view of those boxes.
        expect(mirrorPathX('M16 100A0.5 0.5 0 0 0 16.449 99.721L36 60', 335.5))
            .toBe('M319.5 100 A0.5 0.5 0 0 1 319.051 99.721 L299.5 60');
        expect(mirrorPathX('M10 10A5 3 30 1 1 20 20', 100)).toBe('M90 10 A5 3 -30 1 0 80 20');
        expect(mirrorPathX('M10 10a5 3 30 1 1 10 10', 100)).toBe('M90 10 a5 3 -30 1 0 -10 10');
    });

    it('mirrors curves, H/V and relative commands', async () => {
        const { mirrorPathX } = await import('./geometry');
        expect(mirrorPathX('M10 10C20 10 30 20 40 20Q50 30 60 20H70V40h-5v5l-5 5Z', 100))
            .toBe('M90 10 C80 10 70 20 60 20 Q50 30 40 20 H30 V40 h5 v5 l5 5 Z');
        const d = 'M16 100A0.5 0.5 0 0 0 16.449 99.721L36 60A20 20 0 0 1 37 0Z';
        expect(mirrorPathX(mirrorPathX(d, 335.5), 335.5)).toBe(d.replace('L36', ' L36').replace('A20', ' A20').replace('Z', ' Z'));
    });
});
