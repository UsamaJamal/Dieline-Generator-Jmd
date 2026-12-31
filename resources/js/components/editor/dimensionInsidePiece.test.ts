import { generateDieline } from '@/lib/dieline';
import { svgPathToPolylines } from '@/lib/dieline/svgPath';
import type { BoxParams } from '@/types/design';
import { describe, expect, it } from 'vitest';
import { dimensionFontInside, formatDimension, pickBasicDimensions, pieceOf, readableDimensionFont, type DimensionPiece } from './dielineAnnotations';

const piecesOf = (cutPath: string): DimensionPiece[] =>
    svgPathToPolylines(cutPath)
        .filter(({ closed, pts }) => closed && pts.length > 2)
        .map(({ pts }) => ({ minX: Math.min(...pts.map((q) => q.x)), minY: Math.min(...pts.map((q) => q.y)), maxX: Math.max(...pts.map((q) => q.x)), maxY: Math.max(...pts.map((q) => q.y)) }));

describe('a size number is written wholly inside the piece it measures', () => {
    it('is no wider than its piece and no taller than a good part of it', () => {
        const board = { minX: 0, minY: 0, maxX: 100, maxY: 200 };
        // "200 mm" (6 characters at about 0.6 em each) on a 100 mm board.
        const font = dimensionFontInside(board, 6);
        expect(font * 6 * 0.6).toBeLessThan(100);
        expect(font).toBeGreaterThan(24);
        expect(dimensionFontInside({ minX: 0, minY: 0, maxX: 400, maxY: 30 }, 6)).toBeCloseTo(30 / 2.6, 9);
    });

    it('takes the smallest piece that holds both ends of the arrow', () => {
        const sheet = { minX: 0, minY: 0, maxX: 500, maxY: 500 };
        const board = { minX: 100, minY: 100, maxX: 200, maxY: 300 };
        const hole = { minX: 140, minY: 190, maxX: 160, maxY: 210 };
        const arrow = { x1: 150, y1: 100, x2: 150, y2: 300, valueMm: 200, orientation: 'vertical' as const, color: '#000', placement: 'inside' as const };
        expect(pieceOf(arrow, [sheet, board, hole])).toBe(board);
        expect(pieceOf({ ...arrow, x1: 600, x2: 600 }, [sheet, board, hole])).toBeUndefined();
    });

    it('holds for the three sizes of the flip top luxury rigid box (360130): each fits inside its own board', () => {
        const params = { style: 'rigid-flip-top-luxury', length: 254, width: 200, depth: 100, thickness: 2, unit: 'mm', construction: 'rigid', rigid: { boardThickness: 2, turnIn: 20, magnet: true } } as unknown as BoxParams;
        const result = generateDieline(params);
        const pieces = piecesOf(result.cutPath);
        const specs = pickBasicDimensions(result, 'outside', params);
        expect(specs.map((s) => s.valueMm)).toEqual([200, 100, 254]);
        for (const s of specs) {
            const piece = pieceOf(s, pieces)!;
            expect(piece, `${s.valueMm}`).toBeDefined();
            const letters = `${s.valueMm} mm`.length;
            // The size it is given already fits its board, so nothing has to be made smaller on the canvas.
            expect(s.fontSizeMm!).toBeLessThanOrEqual(dimensionFontInside(piece, letters) + 1e-9);
            expect(s.fontSizeMm! * letters * 0.6).toBeLessThan(piece.maxX - piece.minX);
            // One size for all three.
            expect(s.fontSizeMm).toBe(specs[0].fontSizeMm);
        }
    });

    it.each([[60, 200, 5], [60, 200, 9], [60, 200, 3], [15, 25, 5], [300, 100, 5], [300, 100, 9]])('gusseted polygon tube %d x %d with %d sides: the height stays on the first wall, the length on the floor', (length, depth, sides) => {
        const params = { style: 'gusseted-polygon-tube', length, width: length, depth, thickness: 0.5, unit: 'mm', construction: 'folding', flapSizes: { polygonSides: sides } } as BoxParams;
        const result = generateDieline(params);
        const width = result.panels.find((panel) => panel.id === 'wall-1')!.polygon.map((q) => q.x), [from, to] = [Math.min(...width), Math.max(...width)];
        const readable = (`${depth} mm`.length * 0.66 + 1) * readableDimensionFont(result.overallSize);
        for (const side of ['outside', 'inside'] as const) {
            const [floor, wall] = pickBasicDimensions(result, side, params), x = side === 'inside' ? result.overallSize.width - wall.x1 : wall.x1;
            expect([floor.valueMm, wall.valueMm]).toEqual([length, depth]);
            // The panels are to the hundredth. The number stands on its arrow and takes no more than `roomRight`.
            expect(wall.withinRoom).toBeLessThanOrEqual(wall.roomRight! / (`${depth} mm`.length * 0.66 + 1) + 1e-6);
            expect(x - wall.roomRight! / 2).toBeGreaterThanOrEqual(from - 0.01);
            expect(x + wall.roomRight! / 2).toBeLessThanOrEqual(to + 0.01);
            // It is readable unless the whole wall is too narrow for that.
            expect(wall.roomRight!).toBeGreaterThanOrEqual(Math.min(readable, to - from) - 0.01);
            // At three quarters of the wall, as on Pacdora, wherever that leaves the room.
            if (readable <= (to - from) / 2) expect(x).toBeCloseTo(from + (to - from) * 0.75, 2);
        }
    });

    it.each([[100.6, 60.6, 21.1], [40.6, 30.6, 15.1], [60, 45, 22], [400.6, 300.6, 100.1], [100.6, 200.6, 40.1], [20, 160.6, 30], [1000.6, 800.6, 15.1], [1000.6, 200.6, 60.1]])('rotating gift box %d x %d x %d: each number inside its own piece of the tray, off the lines and the other numbers', (length, width, depth) => {
        for (const unit of ['mm', 'in'] as const) for (const side of ['outside', 'inside'] as const) {
            const to = (mm: number) => (unit === 'in' ? mm / 25.4 : mm), name = `${unit} ${side}`;
            const params = { style: 'rotating-gift', length: to(length), width: to(width), depth: to(depth), thickness: to(0.5), unit, construction: 'folding', measuredEditorStock: 'white-350g' } as BoxParams;
            const result = generateDieline(params), specs = pickBasicDimensions(result, side, params);
            const tray = result.panels.filter((panel) => panel.id === 'tray' || panel.id === 'tray-end-back');
            const homes = tray.map(({ polygon }) => {
                const pts = polygon.map((q) => ({ x: side === 'inside' ? result.overallSize.width - q.x : q.x, y: q.y }));
                return { minX: Math.min(...pts.map((q) => q.x)), maxX: Math.max(...pts.map((q) => q.x)), minY: Math.min(...pts.map((q) => q.y)), maxY: Math.max(...pts.map((q) => q.y)) };
            });
            expect(specs, name).toHaveLength(3);
            // A character of a size number is 0.6 em wide, 0.72 em high.
            const drawn = specs.map((s) => {
                const [w, h] = [formatDimension(s.valueMm, unit).length * 0.6 * s.fontSizeMm!, 0.72 * s.fontSizeMm!], { x, y } = s.labelAt!;
                return { left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2 };
            });
            drawn.forEach((r, i) => {
                expect(homes.some((q) => r.left > q.minX && r.right < q.maxX && r.top > q.minY && r.bottom < q.maxY), `${name} ${specs[i].valueMm}`).toBe(true);
                drawn.slice(i + 1).forEach((q) => expect(r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom, `${name} ${specs[i].valueMm} on another`).toBe(false));
            });
        }
    });

    it('rotating gift box: the numbers are those of the size mode', () => {
        const printed = (sizeMode: BoxParams['sizeMode']) => {
            const params = { style: 'rotating-gift', length: 101.2, width: 61.2, depth: 22.2, thickness: 0.5, unit: 'mm', construction: 'folding', measuredEditorStock: 'white-350g', sizeMode } as BoxParams;
            return pickBasicDimensions(generateDieline(params), 'outside', params).map((s) => s.valueMm);
        };
        // Read on Pacdora's Info panel, 31 December 2026: width, length, height.
        expect([printed(undefined), printed('inner'), printed('outer')]).toEqual([[61.2, 101.2, 22.2], [60.6, 100.6, 21.1], [61.6, 101.6, 22.6]]);
    });

    it.each([[15, 2000, 3], [15, 2000, 9], [40, 2000, 3], [40, 2000, 5]])('gusseted polygon tube %d x %d with %d sides: too thin for its numbers, which stand off the sheet beside their arrows', (length, depth, sides) => {
        const params = { style: 'gusseted-polygon-tube', length, width: length, depth, thickness: 0.5, unit: 'mm', construction: 'folding', flapSizes: { polygonSides: sides } } as BoxParams;
        const result = generateDieline(params), tall = result.overallSize.height;
        for (const side of ['outside', 'inside'] as const) {
            const specs = pickBasicDimensions(result, side, params);
            expect(specs.map((s) => s.valueMm)).toEqual([length, depth]);
            for (const s of specs) {
                const half = (`${s.valueMm} mm`.length * 0.66 * s.fontSizeMm!) / 2;
                expect(s.labelExact).toBe(true);
                expect(s.fontSizeMm!).toBeGreaterThanOrEqual(tall * 0.0259);
                // Left of what it measures: the sheet for the height, the floor for the length.
                expect(s.labelAt!.x + half).toBeLessThan(s.valueMm === depth ? 0 : s.x1);
                // At its height, or just under the dust flaps: clear of the overall width under the sheet.
                expect(s.labelAt!.y + s.fontSizeMm! / 2).toBeLessThan(tall + Math.max(12, tall * 0.032));
            }
        }
    });

    it.each([
        ['cake-handle', 50, 150, 20.6], ['cake-handle', 150, 150, 151], ['cake-handle', 300, 250, 40],
        ['tuck-end-handle', 150, 80, 240], ['tuck-end-handle', 100, 100, 25],
    ] as const)('%s %d x %d x %d: length, width and height each stand on their own wall, as on Pacdora', (style, length, width, depth) => {
        const params = { style, length, width, depth, thickness: 0.5, unit: 'mm', construction: 'folding' } as BoxParams;
        const result = generateDieline(params);
        const specs = pickBasicDimensions(result, 'outside', params);
        const wall = (id: string) => {
            const { polygon } = result.panels.find((panel) => panel.id === id)!;
            const [xs, ys] = [polygon.map((q) => q.x), polygon.map((q) => q.y)];
            return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
        };
        // A low box's height has its number beside the arrow, with the rest of its wall for it.
        expect(!!specs[2].roomRight).toBe(depth < 50);
        specs.forEach((s, i) => {
            const w = wall(`wall-${i + 1}`);
            expect(Math.min(s.x1, s.x2)).toBeGreaterThanOrEqual(w.minX - 1e-6);
            expect(Math.max(s.x1, s.x2)).toBeLessThanOrEqual(w.maxX + 1e-6);
            expect(Math.min(s.y1, s.y2)).toBeGreaterThanOrEqual(w.minY - 1e-6);
            expect(Math.max(s.y1, s.y2)).toBeLessThanOrEqual(w.maxY + 1e-6);
        });
    });

    // Our own rule, not a reading: the arrows are where Pacdora has them. Drawn, a character is up to 0.66 em wide.
    const panelBox = (result: ReturnType<typeof generateDieline>, id: string, side: 'outside' | 'inside') => {
        const xs = result.panels.find((panel) => panel.id === id)!.polygon.map((q) => (side === 'inside' ? result.overallSize.width - q.x : q.x));
        return { minX: Math.min(...xs), maxX: Math.max(...xs) };
    };

    it.each([[120, 20, 160], [300, 20.6, 60], [45, 30, 140], [120, 40, 160], [300, 60, 250], [100, 100, 100]])('hanging flip-top window box %d x %d x %d: the width is written on its side wall, upwards where the wall is too narrow', (length, width, depth) => {
        const params = { style: 'hanging-flip-top-window', length, width, depth, thickness: 0.5, unit: 'mm', construction: 'folding' } as BoxParams;
        const result = generateDieline(params);
        for (const side of ['outside', 'inside'] as const) {
            const [, s] = pickBasicDimensions(result, side, params), long = `${width} mm`.length * 0.66, wall = panelBox(result, 'side-1', side);
            if (!s.labelTurned) {
                expect(long * s.fontSizeMm!).toBeLessThanOrEqual(width);
                continue;
            }
            const font = s.withinRoom as number, ys = result.panels.find((panel) => panel.id === 'side-1')!.polygon.map((q) => q.y);
            expect(s.labelAt!.x - font * 0.6).toBeGreaterThan(wall.minX - 0.6);
            expect(s.labelAt!.x + font * 0.6).toBeLessThan(wall.maxX + 0.6);
            // Between the wall's top and its arrow.
            expect(s.labelAt!.y - (long / 2) * font).toBeGreaterThan(Math.min(...ys));
            expect(s.labelAt!.y + (long / 2) * font).toBeLessThan(s.y1);
        }
        if (width === 20) expect(pickBasicDimensions(result, 'outside', params)[1].labelTurned).toBe(true);
        if (width === 100) expect(pickBasicDimensions(result, 'outside', params)[1].labelTurned).toBeUndefined();
    });

    it.each([[100, 100], [100, 200], [40, 60], [300, 300]])('slide square gift box %d x %d high: the three numbers are clear of each other, and the width stays on the floor', (length, depth) => {
        const params = { style: 'slide-square-gift', length, width: length, depth, thickness: 0.5, unit: 'mm', construction: 'folding' } as BoxParams;
        const result = generateDieline(params);
        for (const side of ['outside', 'inside'] as const) {
            const specs = pickBasicDimensions(result, side, params), floor = panelBox(result, 'floor', side);
            const heights = specs.map((s) => s.labelAt?.y ?? (s.y1 + s.y2) / 2).sort((a, b) => a - b), font = specs[2].withinRoom as number;
            expect(specs.map((s) => s.withinRoom)).toEqual([font, font, font]);
            expect(Math.min(heights[1] - heights[0], heights[2] - heights[1])).toBeGreaterThan(font * 1.13 + Math.min(4, length * 0.05));
            const half = (`${length} mm`.length * 0.66 * font) / 2;
            expect(specs[2].labelAt!.x - half).toBeGreaterThan(floor.minX);
            expect(specs[2].labelAt!.x + half).toBeLessThan(floor.maxX);
        }
    });
});
