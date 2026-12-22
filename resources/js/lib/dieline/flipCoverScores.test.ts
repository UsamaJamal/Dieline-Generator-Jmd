import { expect, it } from 'vitest';
import type { BoxParams } from '@/types/design';
import snapshot from '@/fixtures/dielines/catalogue-local-20261221.json';
import { catalogueCaliper, catalogueMeasurement, drawingForMaterial } from './catalogueMeasurements';
import { generateDieline } from './index';
import { svgPathToPolylines } from './svgPath';

const slug = 'custom-dimensions-flip-top-flip-covers';
const preset = catalogueMeasurement(snapshot.products[slug] as BoxParams, slug)!.params;

function draw(stock: string, caliper: number) {
    const material = snapshot.materials.find(entry => entry.slug === stock)!;
    const thickness = catalogueCaliper(preset, stock, material.thicknessMm)!;
    expect(thickness).toBe(caliper);
    expect(preset).toMatchObject({ length: 302, width: 205.5, depth: 52, unit: 'mm', construction: 'corrugated' });
    return generateDieline(drawingForMaterial({ ...preset, thickness }, stock));
}

type Score = readonly [number, number, number, number];

// Compare undirected segments, preserving coincident end points and the three
// separate runs at the base slots. Four decimal places match the SVG writer.
function normalized([x, y, x2, y2]: Score) {
    const coords = x < x2 || (x === x2 && y <= y2) ? [x, y, x2, y2] : [x2, y2, x, y];
    return coords.map(value => value.toFixed(4)).join(',');
}

function checkScores(paths: string[], expected: Score[]) {
    const actual = paths.flatMap(path => svgPathToPolylines(path)).flatMap(({ pts }) =>
        pts.slice(1).map((b, i) => normalized([pts[i].x, pts[i].y, b.x, b.y])));
    expect(actual).toHaveLength(16);
    expect(actual.sort()).toEqual(expected.map(normalized).sort());
}

// Each quarter of the observed circular joins must return to a cut endpoint.
// The writer rounds each coordinate to four decimal places. Allow for both
// axes and check distances only at vertices, avoiding chord interpolation.
function checkQuarter(points: { x: number; y: number }[], x: number, y: number, radius: number, sx: number, sy: number) {
    const tol = .0001;
    const vertices = points.filter(p => sx * (p.x - x) >= -tol && sy * (p.y - y) >= -tol
        && Math.abs(Math.hypot(p.x - x, p.y - y) - radius) <= tol);
    expect(vertices.some(p => Math.abs(p.x - x) <= tol)).toBe(true);
    expect(vertices.some(p => Math.abs(p.y - y) <= tol)).toBe(true);
    expect(vertices.some(p => Math.abs(p.x - x) > radius / 2 && Math.abs(p.y - y) > radius / 2)).toBe(true);
}

// Native E-flute DXF from 20 December. Its cuts span [30,473] × [65,658].
// Convert native DXF coordinates to top-left sheet space by (x - 30, 658 - y).
it('151070 E preserves the four 10 mm rounds and both pairs of 1.5 mm corner reliefs', () => {
    const sheet = draw('corrugated-e', 1.5);
    const points = svgPathToPolylines(sheet.cutPath).flatMap(line => line.pts);
    checkQuarter(points, 82, 10, 10, -1, -1);
    checkQuarter(points, 361, 10, 10, 1, -1);
    checkQuarter(points, 10, 466, 10, -1, 1);
    checkQuarter(points, 433, 466, 10, 1, 1);
    for (const sign of [-1, 1]) {
        checkQuarter(points, 70.5, 275.5, 1.5, 1, sign);
        checkQuarter(points, 372.5, 275.5, 1.5, -1, sign);
        checkQuarter(points, 69, 482.5, 1.5, sign, -1);
        checkQuarter(points, 374, 482.5, 1.5, sign, -1);
    }
});

// Signed-in Pacdora 151070, 21 Dec 2026, Manufacture 302 × 205.5 × 52 mm.
// Values are independent readings of the 16 rendered score segments, in
// sheet mm from top left. The last four columns are left cut join coordinates.
// Stock, t, sheet width, lid x/y, tuck x, back x, rim x/y, side and dust
// stop y, back wing y1/y2, front wing y/x, rear join x/y, front join x/y.
const measurements = [
    ['corrugated-b', 3, 440.0, 72, 219.5, 69, 70, 71, 538, 476, 465, 225.5, 269.5, 474, 67, 70, 267.5, 65, 476],
    ['corrugated-c', 4, 438.0, 72, 215.5, 68, 69.5, 70.5, 537, 471.5, 457, 223.5, 265, 469, 65.5, 69.5, 262.5, 63, 471.5],
    ['corrugated-a', 5, 436.0, 72, 211.5, 67, 69, 70, 536, 467, 449, 221.5, 260.5, 464, 64, 69, 257.5, 61, 467],
    ['corrugated-be', 4, 438.0, 72, 215.5, 68, 69.5, 70.5, 537, 471.5, 457, 223.5, 265, 469, 65.5, 69.5, 262.5, 63, 471.5],
    ['corrugated-n', 1, 444.0, 72, 227.5, 71, 71, 72, 540, 485, 481, 229.5, 278.5, 484, 70, 71.411438, 277.588562, 69.088562, 484.588562],
    ['corrugated-f', 1.2, 443.6, 72, 226.8, 70.8, 70.8, 72, 539.8, 484.3, 479.6, 229.2, 277.6, 483.1, 69.6, 71.148331, 276.451669, 68.451669, 483.951669],
    ['corrugated-e', 1.5, 443.0, 72, 225, 70.5, 70.5, 72, 539.5, 482.5, 476, 228, 275.5, 481, 69, 70.5, 274, 67.5, 482.5],
    ['art-200g', 0.2, 445.6, 72, 230.8, 71.8, 71.8, 72, 540.8, 488.3, 487.6, 231.2, 282.6, 488.1, 71.6, 71.929873, 282.447905, 71.447905, 488.170127],
    ['art-350g', 0.32, 445.36, 71.98, 230.18, 71.68, 71.68, 71.98, 540.68, 487.68, 486.38, 230.83, 281.88, 487.38, 71.38, 71.864003, 281.643055, 71.143055, 487.495997],
    ['kraft-190g', 0.26, 445.48, 71.99, 230.74, 71.74, 71.74, 72.04, 540.74, 488.24, 487.49, 231.24, 282.49, 487.99, 71.49, 71.898015, 282.29627, 71.29627, 488.081985],
    ['kraft-250g', 0.33, 445.34, 72.02, 230.17, 71.67, 71.67, 71.97, 540.67, 487.67, 486.32, 230.82, 281.82, 487.32, 71.32, 71.877566, 281.538191, 71.038191, 487.462434],
    ['kraft-350g', 0.46, 445.08, 71.99, 230.04, 71.54, 71.54, 72.04, 540.54, 487.54, 486.09, 230.94, 281.59, 487.09, 71.09, 71.786098, 281.213257, 70.713257, 487.293902],
    ['white-210g', 0.27, 445.46, 71.98, 230.73, 71.73, 71.73, 72.03, 540.73, 488.23, 487.48, 231.28, 282.48, 487.98, 71.48, 71.888015, 282.28627, 71.28627, 488.071985],
    ['white-250g', 0.35, 445.3, 72, 230.15, 71.65, 71.65, 72.05, 540.65, 487.65, 486.3, 230.85, 281.8, 487.3, 71.3, 71.857566, 281.518191, 71.018191, 487.442434],
    ['white-300g', 0.42, 445.16, 71.98, 230.08, 71.58, 71.58, 71.98, 540.58, 487.58, 486.18, 230.93, 281.68, 487.18, 71.18, 71.808388, 281.351612, 70.851612, 487.351612],
    ['white-350g', 0.5, 445.0, 72, 229.5, 71.5, 71.5, 72, 540.5, 487, 485, 230.5, 281, 486.5, 71, 71.760259, 280.573075, 70.573075, 486.739741],
    ['white-400g', 0.55, 444.9, 72, 229.45, 71.45, 71.45, 72.05, 540.45, 486.95, 484.9, 230.55, 280.9, 486.4, 70.9, 71.772243, 280.454288, 70.454288, 486.627757],
] as const;

it.for(measurements)('151070 %s compares every crease and the two rounded cut joins', (reading) => {
    const [stock, t, width, lidX, lidY, tuckX, backX, rimX, rimY, sideStop, dustStop,
        rearStart, rearEnd, wingY, wingX, rearJoinX, rearJoinY, frontJoinX, frontJoinY] = reading;
    const sheet = draw(stock, t);
    expect(sheet.overallSize.width).toBeCloseTo(width, 5);
    expect(sheet.overallSize.height).toBeCloseTo((t > 1.5 ? 595 : 594.5) - t, 5);

    // Restore the symmetric pairs, the 52 mm wall, the 205.5 mm floor
    // and the two 60 mm locking slots from the measured layout.
    const backY = lidY + 52;
    const frontY = backY + 205.5;
    const mid = width / 2;
    const xRight = (left: number) => width - left;
    checkScores(sheet.creasePaths, [
        [lidX, lidY, xRight(lidX), lidY],
        [tuckX, 26, xRight(tuckX), 26],
        [backX, backY, xRight(backX), backY],
        [mid + 90, frontY, xRight(tuckX), frontY],
        [mid - 30, frontY, mid + 30, frontY],
        [tuckX, frontY, mid - 90, frontY],
        [tuckX, frontY + 52, xRight(tuckX), frontY + 52],
        [rimX, rimY, xRight(rimX), rimY],
        [tuckX, backY, tuckX, sideStop],
        [xRight(tuckX), backY, xRight(tuckX), sideStop],
        [20, backY, 20, dustStop],
        [width - 20, backY, width - 20, dustStop],
        [lidX, rearStart, lidX, rearEnd],
        [xRight(lidX), rearStart, xRight(lidX), rearEnd],
        [20, wingY, wingX, wingY],
        [xRight(wingX), wingY, width - 20, wingY],
    ]);

    // The reference join coordinates are rounded to six decimals. Allow
    // one 0.001 mm local grid interval when locating the end of each arc.
    const points = svgPathToPolylines(sheet.cutPath).flatMap(line => line.pts);
    for (const [x, y] of [[rearJoinX, rearJoinY], [frontJoinX, frontJoinY]]) {
        const distance = Math.min(...points.map(p => Math.hypot(p.x - x, p.y - y)));
        expect(distance, stock + ' join at ' + x + ',' + y).toBeLessThan(.001);
    }
});
