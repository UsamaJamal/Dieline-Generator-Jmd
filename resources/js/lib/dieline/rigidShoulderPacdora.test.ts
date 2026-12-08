import { describe, expect, it } from 'vitest';
import type { BoxParams, Panel } from '../../types/design';
import { extractPart, generateDieline } from './index';

/**
 * Rigid shoulder & neck box against Pacdora's "box with lid (book box)" export
 * (box_with_lid_book_box_7.2441×4.0945×1.9685_in.ai): base board 184 × 104 × 50 mm, 2.5 mm
 * board, 20 mm turn-ins, a 30 mm lid and an 86 mm neck. That is an inside of 179 × 99 × 47.5 mm
 * with an 11 mm band of neck showing. Every size and crease below was read off that file.
 */
const PACDORA: BoxParams = {
    style: 'rigid-shoulder',
    length: 179,
    width: 99,
    depth: 47.5,
    thickness: 2.5,
    unit: 'mm',
    construction: 'rigid',
    rigid: { boardThickness: 2.5, turnIn: 20, lidDepth: 30, shoulderHeight: 11 },
};

const result = generateDieline(PACDORA);

/** A sheet's size and its creases' x / y positions, measured from its top-left corner. */
function measure(panels: Panel[]) {
    const pts = panels.flatMap((p) => p.polygon);
    const minX = Math.min(...pts.map((q) => q.x));
    const minY = Math.min(...pts.map((q) => q.y));
    const size = [Math.max(...pts.map((q) => q.x)) - minX, Math.max(...pts.map((q) => q.y)) - minY];
    const creases = panels.flatMap((p) => [...(p.hinge ? [p.hinge] : []), ...(p.creases ?? [])]);
    const at = (vs: number[]) => [...new Set(vs.map((v) => Math.round(v * 100) / 100))].sort((a, b) => a - b);
    return {
        size: size.map((v) => Math.round(v * 100) / 100),
        x: at(creases.flatMap((s) => [s.a.x - minX, s.b.x - minX])),
        y: at(creases.flatMap((s) => [s.a.y - minY, s.b.y - minY])),
    };
}

const part = (name: string) => extractPart(result, name).panels;

describe('rigid shoulder & neck matches the Pacdora book box', () => {
    it('base wrap: 330.3 × 250.3, walls 50.3, rim 2.5, turn-ins 20, ears 20', () => {
        const m = measure(part('base'));
        expect(m.size).toEqual([330.3, 250.3]);
        expect(m.x).toEqual([20, 22.5, 52.8, 72.8, 74.3, 256, 257.5, 277.5, 307.8, 310.3]);
        expect(m.y).toEqual([20, 22.5, 72.8, 73.3, 74.8, 175.5, 177, 177.5, 227.8, 230.3]);
    });

    it('lid wrap: 290.3 × 210.3, walls 30.3', () => {
        const m = measure(part('lid'));
        expect(m.size).toEqual([290.3, 210.3]);
        expect(m.x).toEqual([20, 22.5, 32.8, 52.8, 54.3, 236, 237.5, 257.5, 267.8, 270.3]);
        expect(m.y).toEqual([20, 22.5, 52.8, 53.3, 54.8, 155.5, 157, 157.5, 187.8, 190.3]);
    });

    it('eight sheets in Pacdora order: each board, then its wrap', () => {
        expect(result.parts).toEqual(['base-board', 'base', 'lid-board', 'lid', 'sleeve-a-board', 'sleeve-a', 'sleeve-b-board', 'sleeve-b']);
        // Chipboard sheets are cut, not printed.
        expect(extractPart(result, 'base-board').bleedPath).toBe('');
        expect(extractPart(result, 'base').bleedPath).not.toBe('');
    });

    it('shows all eight together, a row per piece: board on the left, its wrap on the right, each named', () => {
        expect(result.combinedSheet).toBe(true);
        const box = (name: string) => {
            const pts = part(name).length ? result.panels.filter((p) => p.part === name).flatMap((p) => p.polygon) : [];
            return { x: Math.min(...pts.map((q) => q.x)), y: Math.min(...pts.map((q) => q.y)) };
        };
        const rows = [
            ['base-board', 'base'],
            ['lid-board', 'lid'],
            ['sleeve-a-board', 'sleeve-a'],
            ['sleeve-b-board', 'sleeve-b'],
        ];
        for (const [i, [board, wrap]] of rows.entries()) {
            expect(box(board).x).toBe(0);
            expect(box(wrap).x).toBeGreaterThan(284);
            expect(box(wrap).y).toBe(box(board).y);
            if (i > 0) expect(box(board).y).toBeGreaterThan(box(rows[i - 1][0]).y);
        }
        expect(result.sheetLabels?.map((l) => l.text)).toEqual([
            'Hard board of bottom box',
            'Wrapping paper of bottom box',
            'Hard board of top box',
            'Wrapping paper of top box',
            'Left - Hard board of inner frame',
            'Left - Wrapping paper of inner frame',
            'Right - Hard board of inner frame',
            'Right - Wrapping paper of inner frame',
        ]);
        // Each name sits just above its sheet, starting at its left edge.
        expect(result.sheetLabels?.[1]).toMatchObject({ x: box('base').x, width: 330.3 });
        expect(result.sheetLabels![1].y).toBeLessThan(box('base').y);
        // Bleed only round the printed wraps, not the boards.
        expect(result.bleedPath).not.toContain('M-3 -3');
    });

    it('base board: 284 × 204, V-grooves round the 184 × 104 floor, corners chamfered 25 and nicked', () => {
        const board = part('base-board');
        expect(measure(board)).toEqual({ size: [284, 204], x: [50, 234], y: [50, 154] });
        const corner = board.find((p) => p.id === 'base-board-corner-back-left')!;
        expect(corner.polygon).toEqual(expect.arrayContaining([{ x: 25, y: 0 }, { x: 0, y: 25 }]));
        // Held to the walls by 4 mm nicks, 4 mm in from the board's edge.
        expect(corner.bends).toEqual([
            { a: { x: 50, y: 4 }, b: { x: 50, y: 8 } },
            { a: { x: 4, y: 50 }, b: { x: 8, y: 50 } },
        ]);
    });

    it('lid board: 244 × 164, walls 30, corners chamfered 15', () => {
        const board = part('lid-board');
        expect(measure(board)).toEqual({ size: [244, 164], x: [30, 214], y: [30, 134] });
        expect(board.find((p) => p.id === 'lid-board-corner-back-left')!.polygon).toEqual(expect.arrayContaining([{ x: 15, y: 0 }]));
    });

    it('neck boards: 277.8 × 86 grooved at 178.9; the left notched, the right tabbed, 2 mm over 21.5..64.5', () => {
        const left = part('sleeve-a-board');
        const right = part('sleeve-b-board');
        expect(measure(left)).toEqual({ size: [277.8, 86], x: [178.9], y: [0, 86] });
        expect(measure(right)).toEqual({ size: [277.8, 86], x: [178.9], y: [0, 86] });
        const ends = (panels: Panel[], x: number) =>
            panels
                .flatMap((p) => p.polygon)
                .filter((q) => Math.abs(q.x - x) < 0.01)
                .map((q) => q.y)
                .sort((a, b) => a - b);
        // Left board: its ends are at x = 0 / 277.8 except a notch 2 mm deep in the middle.
        expect(ends(left, 0)).toEqual([0, 21.5, 64.5, 86]);
        expect(ends(left, 2)).toEqual([21.5, 64.5]);
        // Right board: its ends are 2 mm in, with a tab reaching x = 0 / 277.8 in the middle.
        expect(ends(right, 0)).toEqual([21.5, 64.5]);
        expect(ends(right, 2)).toEqual([0, 21.5, 64.5, 86]);
    });

    it('neck wraps: left 317.6 × 118.5 with end flaps, right 277.3 × 118.5, 86 high, 30 turn-in', () => {
        const left = measure(part('sleeve-a'));
        const right = measure(part('sleeve-b'));
        // Rim and turn-in along the top of the sheet (30 mm turn-in, 2.5 mm rim), the 86 mm wall below.
        expect(left).toEqual({ size: [317.6, 118.5], x: [20, 199.2, 297.6], y: [30, 32.5, 118.5] });
        expect(right).toEqual({ size: [277.3, 118.5], x: [0, 178.9, 277.3], y: [30, 32.5, 118.5] });
        // The left wrap's end flaps taper 10° (3.53 mm over 20 mm).
        const end = part('sleeve-a').find((p) => p.id === 'sleeve-a-end-long')!;
        const ys = end.polygon.map((q) => q.y).sort((a, b) => a - b);
        expect(ys[1] - ys[0]).toBeCloseTo(3.53, 2);
    });

    it('chipboard list: one-piece base and lid trays, two L-shaped neck boards', () => {
        expect(result.chipboard).toEqual([
            { part: 'base-board', name: 'Base board (one piece, V-grooved)', width: 284, height: 204, quantity: 1 },
            { part: 'lid-board', name: 'Lid board (one piece, V-grooved)', width: 244, height: 164, quantity: 1 },
            { part: 'sleeve-a-board', name: 'Neck board left (L-shaped, notched ends)', width: 277.8, height: 86, quantity: 1 },
            { part: 'sleeve-b-board', name: 'Neck board right (L-shaped, tabbed ends)', width: 277.8, height: 86, quantity: 1 },
        ]);
    });
});

describe('bleed', () => {
    it('stays a clean outline round each wrap, also for sizes typed in inches', () => {
        // Pacdora's outside size in inches: the conversion leaves hair-thin steps in the outline,
        // which once broke the bleed into long slanted lines across the wrap.
        const inches = generateDieline({
            style: 'rigid-shoulder',
            length: 7.2441,
            width: 4.0945,
            depth: 1.9685,
            thickness: 0.079,
            unit: 'in',
            construction: 'rigid',
            rigid: { boardThickness: 0.079, turnIn: 0.709, lidDepth: 1.378, shoulderHeight: 0.787 },
        });
        const loops = inches.bleedPath.split('M').filter(Boolean);
        expect(loops).toHaveLength(4);
        for (const loop of loops) {
            const n = loop.replace(/[LZ]/g, ' ').trim().split(/\s+/).map(Number);
            for (let i = 0; i + 3 < n.length; i += 2) {
                const dx = Math.abs(n[i + 2] - n[i]);
                const dy = Math.abs(n[i + 3] - n[i + 1]);
                // No edge longer than the 10° end-flap taper runs on a slant.
                if (dx > 5 && dy > 5) expect(Math.hypot(dx, dy)).toBeLessThan(30);
            }
        }
    });
});
