import { describe, expect, it } from 'vitest';
import { formatSheetStatSize } from './sheetStatSize';

describe('approved editor sheet statistics in mm', () => {
    it('shows fractional dimensions and does not hide a 0.25 mm material change', () => {
        const box = { width: 325.5, height: 203.85 };
        expect(formatSheetStatSize('buttonhole-face-cream-box', box)).toBe('325.5 × 203.85');
        expect(formatSheetStatSize('buttonhole-face-cream-box', { ...box, height: 204.1 })).toBe('325.5 × 204.1');
        expect(box).toEqual({ width: 325.5, height: 203.85 });
    });
    it('retains two decimals for each approved multipart sheet independently', () => {
        const parts = [{ width: 206, height: 186 }, { width: 240.7, height: 220.75 }];
        for (const route of ['rigid-lid-base', 'luxury-box-with-lid']) {
            expect(parts.map(box => formatSheetStatSize(route, box))).toEqual(['206 × 186', '240.7 × 220.75']);
        }
    });
    it('shows the measured Window and Hanging Window sizes without rounding to whole millimetres', () => {
        expect(formatSheetStatSize('window-box', { width: 497.9, height: 537.5 })).toBe('497.9 × 537.5');
        expect(formatSheetStatSize('hanging-window-box', { width: 315.5, height: 281.25 })).toBe('315.5 × 281.25');
    });
    it('does not hide what the material changes on the boxes added on 2026-12-23', () => {
        for (const route of ['gift-box-with-window', 'book-sleeve-box', 'auto-lock-box-with-rope-holes', 'box-with-lid-auto-lock-bottom', 'box-with-lid-finger-buckles']) {
            expect(formatSheetStatSize(route, { width: 512.6, height: 865.17 }), route).toBe('512.6 × 865.17');
        }
    });
    it('shows the 150040 Pacdora overall fractions on every stock, not whole mm', () => {
        // Pacdora 150040 design areas: F-flute 589.6 × 563.8, E-flute
        // 588.5 × 564, paper custom t0.2 592.6 × 561, art t0.5 591.5 × 560.
        for (const [box, label] of [
            [{ width: 589.6, height: 563.8 }, '589.6 × 563.8'],
            [{ width: 588.5, height: 564 }, '588.5 × 564'],
            [{ width: 592.6, height: 561 }, '592.6 × 561'],
            [{ width: 591.5, height: 560 }, '591.5 × 560'],
            [{ width: 590.4, height: 563 }, '590.4 × 563'],
        ] as const) {
            expect(formatSheetStatSize('fefco-0421-tray-hinged-lid', box)).toBe(label);
        }
    });
    it('shows the 156200 Pacdora overall fractions on every stock, not whole mm', () => {
        // Pacdora 156200 overall: F-flute 566 × 842.8, E-flute 566 × 842.5,
        // white 210g 566 × 841.73, white 250g 566 × 841.65, BE t4.1 566 × 844.9.
        for (const [box, label] of [
            [{ width: 566, height: 842.8 }, '566 × 842.8'],
            [{ width: 566, height: 842.5 }, '566 × 842.5'],
            [{ width: 566, height: 841.73 }, '566 × 841.73'],
            [{ width: 566, height: 841.65 }, '566 × 841.65'],
            [{ width: 566, height: 844.9 }, '566 × 844.9'],
        ] as const) {
            expect(formatSheetStatSize('flip-top-box-with-handle-156200', box)).toBe(label);
        }
    });
    it('keeps integer labels for other routes and unknown/detached designs', () => {
        const box = { width: 325.5, height: 203.85 };
        for (const route of ['paper-sleeve-box', 'unmapped-product', null, undefined]) {
            expect(formatSheetStatSize(route, box)).toBe('326 × 204');
        }
    });
});
