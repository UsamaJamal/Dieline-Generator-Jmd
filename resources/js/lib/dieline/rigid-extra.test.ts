import { describe, expect, it } from 'vitest';
import type { BoxParams } from '../../types/design';
import { area, extractPart, generateDieline, union } from './index';
import { bounds } from './geometry';

const sample = (style: BoxParams['style']): BoxParams => ({
    style,
    length: 200,
    width: 150,
    depth: 60,
    thickness: 2,
    unit: 'mm',
    construction: 'rigid',
    rigid: { boardThickness: 2, turnIn: 18, lidDepth: 30, lidClearance: 1.5, shoulderHeight: 18 },
});

function expectValidStructure(result: ReturnType<typeof generateDieline>) {
    const ids = new Set(result.panels.map((panel) => panel.id));
    expect(ids.size).toBe(result.panels.length);
    for (const panel of result.panels) {
        if (panel.parentId) {
            expect(ids.has(panel.parentId), panel.id).toBe(true);
            expect(panel.hinge, panel.id).toBeDefined();
            expect(Math.hypot(panel.hinge!.b.x - panel.hinge!.a.x, panel.hinge!.b.y - panel.hinge!.a.y)).toBeGreaterThan(0);
        }
    }
    for (const piece of result.chipboard ?? []) {
        expect(piece.width).toBeGreaterThan(0);
        expect(piece.height).toBeGreaterThan(0);
        expect(piece.quantity).toBeGreaterThan(0);
    }
}

describe('rigid Sprint 3 structures', () => {
    it.each([25, 30, 50, 70, 120])('keeps sleeve overlaps proportionate at %s mm height', (depth) => {
        const result = generateDieline({ ...sample('rigid-drawer'), length: 220, width: 100, depth });
        const panel = (id: string) => bounds([result.panels.find((p) => p.id === id)!.polygon]);
        expect(panel('sleeve-left-1').width).toBeCloseTo(Math.min(20, depth * 0.4));
        expect(panel('sleeve-left-4').width).toBeCloseTo(Math.min(20, depth * 0.4));
        for (let index = 1; index <= 4; index++) {
            expect(panel(`sleeve-tab-${index}`).width).toBeCloseTo(15 * Math.min(Math.SQRT2, Math.sqrt(depth / 25)));
        }
    });
    it('keeps the corner overlap at 12 mm across drawer heights', () => {
        const reach = (depth: number) => {
            const result = generateDieline({ ...sample('rigid-drawer'), length: 110, width: 70, depth });
            return bounds([result.panels.find((panel) => panel.id === 'drawer-flap-top-left')!.polygon]).width;
        };
        for (const height of [20, 25, 60]) {
            expect(reach(height)).toBeCloseTo(12);
        }
    });

    it('keeps the four corner flap widths unchanged when drawer width changes', () => {
        const result = (width: number) => generateDieline({ ...sample('rigid-drawer'), length: 110, width, depth: 60 });
        const narrow = result(70);
        const wide = result(150);
        for (const side of ['top-left', 'top-right', 'bottom-left', 'bottom-right']) {
            const flap = (dieline: typeof narrow) => bounds([dieline.panels.find((panel) => panel.id === `drawer-flap-${side}`)!.polygon]).width;
            expect(flap(wide)).toBeCloseTo(flap(narrow));
        }
    });

    it.each([
        [110, 70, 20],
        [110, 70, 60],
        [184.3, 104.3, 42.15],
        [110, 100, 120],
        [110, 100, 30],
        [150, 150, 30],
        [220, 150, 70],
        [220, 100, 70],
    ])('applies %s × %s × %s mm to the rigid drawer walls and returns', (length, width, depth) => {
        const params = { ...sample('rigid-drawer'), length, width, depth };
        const result = generateDieline({ ...params, rigid: { ...params.rigid!, turnIn: 16 } });
        const panelBounds = (id: string) => bounds([result.panels.find((panel) => panel.id === id)!.polygon]);

        const board = panelBounds('board-backdrop');
        expect(board.width).toBeCloseTo(length + 2 * depth);
        expect(board.height).toBeCloseTo(width + 2 * depth);
        expect(panelBounds('drawer-base').width).toBeCloseTo(length + 0.7);
        expect(panelBounds('drawer-base').height).toBeCloseTo(width + 0.7);
        for (const side of ['top', 'bottom', 'left', 'right']) {
            const axis = side === 'top' || side === 'bottom' ? 'height' : 'width';
            expect(panelBounds(`drawer-${side}-wall`)[axis]).toBeCloseTo(depth + 0.3);
            expect(panelBounds(`drawer-${side}-gap`)[axis]).toBeCloseTo(2);
            expect(panelBounds(`drawer-${side}-tab`)[axis]).toBeCloseTo(depth - 2);
            expect(panelBounds(`drawer-${side}-tip`)[axis]).toBeCloseTo(5);
        }
        expect(panelBounds('liner-base').height).toBeCloseTo(width - 5);
        expect(panelBounds('sboard-side-1').height).toBeCloseTo(depth + 5);
        expect(panelBounds('sleeve-face-2').height).toBeCloseTo(depth + 5.3);
    });

    it('builds the five rigid drawer parts with a connected four-wall sleeve wrap', () => {
        const result = generateDieline(sample('rigid-drawer'));
        expectValidStructure(result);
        expect(result.parts).toEqual(['drawer', 'liner', 'sleeve', 'drawer-board', 'sleeve-board']);
        expect(result.panels.filter((panel) => panel.part === 'drawer').length).toBeGreaterThanOrEqual(13);
        const wrap = result.panels.filter((panel) => panel.part === 'sleeve');
        for (let i = 1; i <= 4; i++) {
            const face = wrap.find((panel) => panel.id === `sleeve-face-${i}`);
            expect(face).toBeDefined();
            expect(face?.parentId).toBe(i === 1 ? undefined : `sleeve-face-${i - 1}`);
        }
        expect(result.chipboard?.some((piece) => piece.part === 'drawer')).toBe(true);
        expect(result.chipboard?.some((piece) => piece.part === 'sleeve')).toBe(true);
    });

    it('builds a two-piece L-shaped neck between a wrapped base and lid (Pacdora layout)', () => {
        const result = generateDieline(sample('rigid-shoulder'));
        expectValidStructure(result);
        // Pacdora's eight sheets: each board, then the paper that wraps it.
        expect(result.parts).toEqual(['base-board', 'base', 'lid-board', 'lid', 'sleeve-a-board', 'sleeve-a', 'sleeve-b-board', 'sleeve-b']);
        const neck = result.panels.filter((panel) => panel.part === 'sleeve-a' || panel.part === 'sleeve-b').map((panel) => panel.id);
        // The left piece has end flaps round the board ends; the right one does not.
        expect(neck).toEqual([
            'sleeve-a-long',
            'sleeve-a-short',
            'sleeve-a-turnin-long',
            'sleeve-a-turnin-short',
            'sleeve-a-end-long',
            'sleeve-a-end-short',
            'sleeve-b-long',
            'sleeve-b-short',
            'sleeve-b-turnin-long',
            'sleeve-b-turnin-short',
        ]);
        expect(result.panels.find((panel) => panel.id === 'sleeve-a-short')?.parentId).toBe('sleeve-a-long');
        expect(result.chipboard?.map((piece) => piece.part)).toEqual(['base-board', 'lid-board', 'sleeve-a-board', 'sleeve-b-board']);
    });

    it('builds a tray plus one connected back-spine-front book cover', () => {
        const result = generateDieline(sample('rigid-book'));
        expectValidStructure(result);
        // Tray and cover: each greyboard, wrapping paper and liner, shown together.
        expect(result.parts).toEqual(['base-board', 'base', 'liner', 'lid-board', 'lid', 'lid-liner']);
        expect(result.combinedSheet).toBe(true);
        expect(result.panels.find((panel) => panel.id === 'lid-spine')?.parentId).toBe('lid-back');
        expect(result.panels.find((panel) => panel.id === 'lid-front')?.parentId).toBe('lid-spine');
        expect(result.panels.find((panel) => panel.id === 'lid-front')?.hinge).toBeDefined();
        // Back, spine and front boards.
        expect(result.chipboard?.filter((piece) => piece.part === 'lid-board').map((piece) => piece.name)).toEqual([
            'Book back board',
            'Book spine board',
            'Book front board',
        ]);
        // The spine wrap turns in at both ends like the covers.
        expect(
            result.panels.filter((panel) => panel.parentId === 'lid-spine' && panel.id.startsWith('lid-turnin-')).map((panel) => panel.id),
        ).toEqual(['lid-turnin-spine-left', 'lid-turnin-spine-right']);
    });
});

describe('rigid Sprint 3 sheets', () => {
    it.each(['rigid-drawer', 'rigid-shoulder', 'rigid-book'] as const)('%s: no panels overlap on any printed sheet', (style) => {
        const result = generateDieline(sample(style));
        for (const part of result.parts ?? []) {
            const panels = extractPart(result, part).panels;
            const total = panels.reduce((s, p) => s + area(p.polygon), 0);
            const merged = union(panels.map((p) => p.polygon)).reduce((s, poly) => s + area(poly), 0);
            expect(merged, `${style} / ${part}`).toBeCloseTo(total, 0);
        }
    });
});
