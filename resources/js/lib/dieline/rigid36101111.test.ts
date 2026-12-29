import { expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { extractPart, flapGroups, generateDieline, validateParams } from './index';
import { svgPathToPolylines } from './svgPath';
import { bounds, mirrorPathX } from './geometry';

it('mirrors curve points for the inside view, not just straight lines', () => {
    // The interior board circles are C commands; the inside view must flip
    // their control points too, or the circles stay on the wrong side.
    expect(mirrorPathX('M10 5C10 2 12 0 15 0L20 5Z', 100)).toBe('M90 5C90 2 88 0 85 0L80 5Z');
});
import { dielineToDxf } from '../export/dxf';
import { dielineToSvg } from '../export/svg';
import { buildAssembly } from '../three/assembly';
import { pickBasicDimensions } from '../../components/editor/dielineAnnotations';

// Pacdora 36101111 defaults, measured from Sarim's .ai export
// (sha256 66972fb6437f43f25b0ec0740d14ec8891d73af77bd0122e876a0f97be97968c).
const params: BoxParams = {
    style: 'rigid-lid-base', rigidCoreProfile: 36101111,
    length: 180, width: 150, depth: 40, thickness: 2, unit: 'mm', construction: 'rigid',
    rigid: { boardThickness: 2, turnIn: 29.6, lidDepth: 42.5 },
};
const cutExtents = (path: string) => bounds(svgPathToPolylines(path, { precise: true }).map((line) => line.pts));

// Exact cut sizes from the .ai file, one row per piece, in Pacdora order.
const pieces = [
    ['base-board', 260, 230],
    ['base', 351.8, 321.8],
    ['liner', 175, 145],
    ['lid-board', 186, 399],
    ['lid', 250.6, 463.6],
    ['lid-liner', 170.6, 220.3],
] as const;

it('builds the six Pacdora pieces at their exact .ai cut sizes (t = 2)', () => {
    const result = generateDieline(params);
    expect(result.parts).toEqual(pieces.map(([part]) => part));
    expect(result.combinedSheet).toBe(true);
    expect(result.sheetLabels?.map((label) => label.text)).toEqual([
        'Hard board paper of interior box',
        'Outside - Wrapping paper of interior box',
        'Inside - Wrapping paper of interior box',
        'Hard board paper of cover box',
        'Outside - Wrapping paper of cover box',
        'Inside - Wrapping paper of cover box',
    ]);
    for (const [part, width, height] of pieces) {
        const sheet = extractPart(result, part);
        const extent = cutExtents(sheet.cutPath);
        expect(extent.width, part).toBeCloseTo(width, 2);
        expect(extent.height, part).toBeCloseTo(height, 2);
        expect(sheet.overallSize.width, part).toBeCloseTo(width, 2);
        expect(sheet.overallSize.height, part).toBeCloseTo(height, 2);
    }
});

it('matches the .ai crease landmarks, holes, ticks and bleed', () => {
    const result = generateDieline(params);
    const board = extractPart(result, 'base-board');
    const boardCreases = board.creasePaths.map((path) => cutExtents(path));
    expect(boardCreases.map((c) => [c.minX, c.minY])).toEqual([[40, 40], [40, 40], [220, 40], [40, 190]]);
    // Three 15 mm circles on the front wall, centres x 67.5 / 130 / 192.5, y 210.
    const boardPoints = svgPathToPolylines(board.cutPath, { precise: true }).flatMap((line) => line.pts);
    for (const cx of [67.5, 130, 192.5]) {
        expect(boardPoints.some((p) => Math.abs(p.x - cx) < 0.01 && Math.abs(p.y - 202.5) < 0.01)).toBe(true);
        expect(boardPoints.some((p) => Math.abs(p.x - cx) < 0.01 && Math.abs(p.y - 217.5) < 0.01)).toBe(true);
    }
    expect(board.bleedPath).toBe('');

    const coverBoard = extractPart(result, 'lid-board');
    expect(coverBoard.creasePaths.map((path) => cutExtents(path).minY)).toEqual([42.5, 198, 243.5]);
    expect(coverBoard.bleedPath).toBe('');

    const wrap = extractPart(result, 'base');
    expect(wrap.creasePaths).toHaveLength(29);
    expect(extractPart(result, 'lid').creasePaths).toHaveLength(39);
    const bleed = cutExtents(wrap.bleedPath);
    expect(bleed.width).toBeCloseTo(357.8, 2);
    expect(bleed.height).toBeCloseTo(327.8, 2);
    // Bleed outline point for point from the .ai bleed path (36 points),
    // not just its extents: the offset follows the ear and step diagonals.
    const bleedPoints = svgPathToPolylines(wrap.bleedPath, { precise: true })
        .flatMap((line) => line.pts).map((p) => [Math.round(p.x * 1000) / 1000, Math.round(p.y * 1000) / 1000]);
    expect(bleedPoints).toContainEqual([267.75, 3.757]);
    expect(bleedPoints).toContainEqual([289.25, 42.565]);
    expect(bleedPoints).toContainEqual([308.891, 83.125]);
    expect(bleedPoints).toContainEqual([354.8, 91.307]);
    expect(bleedPoints).toContainEqual([84.05, 281.624]);
    expect(bleedPoints).toContainEqual([90.807, -3]);

    const coverWrap = extractPart(result, 'lid');
    const coverBleed = cutExtents(coverWrap.bleedPath);
    expect(coverBleed.width).toBeCloseTo(256.6, 2);
    expect(coverBleed.height).toBeCloseTo(469.6, 2);
    const coverBleedPoints = svgPathToPolylines(coverWrap.bleedPath, { precise: true })
        .flatMap((line) => line.pts).map((p) => [Math.round(p.x * 1000) / 1000, Math.round(p.y * 1000) / 1000]);
    expect(coverBleedPoints).toContainEqual([28.148, 29.21]);
    expect(coverBleedPoints).toContainEqual([28.148, 434.39]);
    expect(coverBleedPoints).toContainEqual([222.452, 29.21]);
    expect(coverBleedPoints).toContainEqual([253.6, 34.702]);
    expect(coverBleedPoints).toContainEqual([190.243, -3]);

    const liner = extractPart(result, 'liner');
    expect(liner.creasePaths).toEqual([]);
    const linerBleed = cutExtents(liner.bleedPath);
    expect(linerBleed.width).toBeCloseTo(181, 2);
    expect(linerBleed.height).toBeCloseTo(151, 2);

    const coverLiner = extractPart(result, 'lid-liner');
    const mainCreases = coverLiner.creasePaths.slice(0, 2).map((path) => cutExtents(path).minY);
    expect(mainCreases).toEqual([34.8, 190.3]);
});

it('has no Flap Details and only interior-board L/W/H arrows, as on Pacdora', () => {
    const result = generateDieline(params);
    expect(flapGroups(params)).toEqual([]);
    const dims = pickBasicDimensions(result, 'outside', params);
    expect(dims.map((dim) => dim.valueMm)).toEqual([180, 150, 40]);
});

it('exports each piece with its own size and bleed layer', () => {
    const result = generateDieline(params);
    const wrap = extractPart(result, 'base');
    expect(dielineToDxf(wrap)).toContain('\n8\nBLEED\n');
    expect(dielineToSvg(wrap)).toContain('<path');
    expect(result.chipboard?.map((piece) => [piece.part, piece.width, piece.height])).toEqual([
        ['base-board', 260, 230],
        ['lid-board', 186, 399],
    ]);
});

it('is a real generator: L, W, H and thickness all change the drawing', () => {
    const result = generateDieline(params);
    for (const change of [{ length: 190.25 }, { width: 156 }, { depth: 32 }]) {
        expect(generateDieline({ ...params, ...change }).cutPath).not.toBe(result.cutPath);
    }
    // Interior board follows L + 2H by W + 2H exactly when resized.
    const resized = extractPart(generateDieline({ ...params, length: 200, width: 120, depth: 50 }), 'base-board');
    const extent = cutExtents(resized.cutPath);
    expect(extent.width).toBeCloseTo(300, 2);
    expect(extent.height).toBeCloseTo(220, 2);
    // Thickness sizes measured from temporary Pacdora .ai exports 2026-12-24.
    const thicker = generateDieline({ ...params, thickness: 3, rigid: { boardThickness: 3, turnIn: 29.6, lidDepth: 42.5 } });
    expect(thicker.cutPath).not.toBe(result.cutPath);
    expect(thicker.panels.every((panel) => panel.polygon.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)))).toBe(true);
});

it('matches Pacdora piece sizes at t = 0.5 / 1 / 3 and at L120 / W260 / H70', () => {
    // Temporary Pacdora .ai exports measured 2026-12-24, then deleted.
    const cases: [Partial<BoxParams>, [string, number, number][]][] = [
        [{ thickness: 0.5, rigid: { boardThickness: 0.5, turnIn: 29.6, lidDepth: 42.5 } },
            [['base-board', 260, 230], ['base', 351.8, 321.8], ['liner', 178, 148],
             ['lid-board', 186, 388.5], ['lid', 247.6, 450.1], ['lid-liner', 170.6, 215.8]]],
        [{ thickness: 1, rigid: { boardThickness: 1, turnIn: 29.6, lidDepth: 42.5 } },
            [['base-board', 260, 230], ['base', 351.8, 321.8], ['liner', 177, 147],
             ['lid-board', 186, 392], ['lid', 248.6, 454.6], ['lid-liner', 170.6, 217.3]]],
        [{ thickness: 3, rigid: { boardThickness: 3, turnIn: 29.6, lidDepth: 42.5 } },
            [['base-board', 260, 230], ['base', 351.8, 321.8], ['liner', 173, 143],
             ['lid-board', 186, 406], ['lid', 252.6, 472.6], ['lid-liner', 170.6, 223.3]]],
        [{ length: 120 },
            [['base-board', 200, 230], ['base', 291.8, 321.8], ['liner', 115, 145],
             ['lid-board', 126, 399], ['lid', 190.6, 463.6], ['lid-liner', 110.6, 220.3]]],
        [{ width: 260 },
            [['base-board', 260, 340], ['base', 351.8, 431.8], ['liner', 175, 255],
             ['lid-board', 186, 619], ['lid', 250.6, 683.6], ['lid-liner', 170.6, 330.3]]],
        [{ depth: 70 },
            [['base-board', 320, 290], ['base', 471.8, 441.8], ['liner', 175, 145],
             ['lid-board', 186, 459], ['lid', 250.6, 523.6], ['lid-liner', 170.6, 250.3]]],
    ];
    for (const [change, expected] of cases) {
        const result = generateDieline({ ...params, ...change });
        for (const [part, width, height] of expected) {
            const extent = cutExtents(extractPart(result, part as never).cutPath);
            expect(extent.width, part).toBeCloseTo(width, 2);
            expect(extent.height, part).toBeCloseTo(height, 2);
        }
    }
    // Two circles at L120, centres x 67.5 / 132.5 on the board.
    const board120 = extractPart(generateDieline({ ...params, length: 120 }), 'base-board');
    const pts = svgPathToPolylines(board120.cutPath, { precise: true }).flatMap((line) => line.pts);
    for (const cx of [67.5, 132.5]) {
        expect(pts.some((p) => Math.abs(p.x - cx) < 0.01 && Math.abs(p.y - 202.5) < 0.01)).toBe(true);
    }
    expect(pts.some((p) => Math.abs(p.x - 100) < 0.01 && Math.abs(p.y - 202.5) < 0.01)).toBe(false);
});

it('only allows Pacdora custom thickness 0.5-3 mm for this profile', () => {
    expect(validateParams(params)).toEqual([]);
    expect(validateParams({ ...params, thickness: 0.5, rigid: { boardThickness: 0.5, turnIn: 29.6, lidDepth: 42.5 } })).toEqual([]);
    expect(validateParams({ ...params, thickness: 3, rigid: { boardThickness: 3, turnIn: 29.6, lidDepth: 42.5 } })).toEqual([]);
    expect(validateParams({ ...params, thickness: 3.5, rigid: { boardThickness: 3.5, turnIn: 29.6, lidDepth: 42.5 } }).join(' ')).toContain('0.5');
});

it('opens in 3D like Pacdora: tray fixed, cover strip hinged at the back', () => {
    // Watched on Pacdora 2026-12-24: only the cover moves, rotating about the
    // tray's top back edge to just past vertical; the front flap stays folded
    // at 90 degrees to the top, and the strip runs under the tray.
    const result = generateDieline(params);
    const at = (progress: number) => buildAssembly(params.style, result, progress, 2);
    for (const progress of [0, 0.5, 1]) {
        const assembly = at(progress);
        expect(assembly.length).toBeGreaterThan(1);
        expect(assembly.every((piece) => piece.position.every(Number.isFinite))).toBe(true);
    }
    const lidAt = (progress: number) => at(progress).find((piece) => piece.key === 'lid')!;
    const foldOf = (progress: number, id: string) =>
        lidAt(progress).result.panels.find((panel) => panel.id === id)!.foldAngle;
    expect(foldOf(1, 'lid-top')).toBe(90);
    expect(foldOf(0, 'lid-top')).toBe(-5);
    expect(foldOf(0, 'lid-flap')).toBe(90);
    expect(foldOf(0.5, 'lid-flap')).toBe(90);
    expect(foldOf(1, 'lid-flap')).toBe(90);
    const baseAt = (progress: number) => at(progress).find((piece) => piece.key === 'base')!.position;
    expect(baseAt(0)).toEqual(baseAt(1));
});
