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
    it('shows fractional per-piece sizes for the Square drawer gift box 36201103 slug', () => {
        expect(formatSheetStatSize('square-drawer-gift-box-36201103', { width: 217.3, height: 576.9 })).toBe('217.3 × 576.9');
        expect(formatSheetStatSize('square-drawer-gift-box-36201103', { width: 68.15, height: 220.3 })).toBe('68.15 × 220.3');
    });
    it('keeps integer labels for other routes and unknown/detached designs', () => {
        const box = { width: 325.5, height: 203.85 };
        for (const route of ['paper-sleeve-box', 'unmapped-product', null, undefined]) {
            expect(formatSheetStatSize(route, box)).toBe('326 × 204');
        }
    });
});
