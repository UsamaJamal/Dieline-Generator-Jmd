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
    it('does not hide what the material changes on the boxes added on 2026-12-23', () => {
        for (const route of ['gift-box-with-window', 'book-sleeve-box', 'auto-lock-box-with-rope-holes', 'box-with-lid-auto-lock-bottom', 'box-with-lid-finger-buckles', 'tuck-end-box-with-handle', 'hanging-flip-top-window-box', 'cake-box-with-handle', 'flip-top-boxes-folio', 'slide-square-gift-box', 'rigid-box-with-lid', 'luxury-rigid-box-360090', 'luxury-rigid-box-360151']) {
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
    it('shows the Pacdora 128020 drawer part sizes truncated to two decimals', () => {
        // Default White 210g (t0.27, live 2026-12-28): sleeve 342.11 x 639.97,
        // tray 649.06 x 549.06. Pacdora truncates to 2dp, so a raw sleeve
        // width that would round to 342.12 still displays 342.11.
        expect(formatSheetStatSize('drawer-gift-box', { width: 342.119, height: 639.97 })).toBe('342.11 × 639.97');
        expect(formatSheetStatSize('drawer-gift-box', { width: 649.06, height: 549.06 })).toBe('649.06 × 549.06');
        // White 350g selected state: sleeve 342.5 x 640.2, tray 648.6 x 548.6.
        expect(formatSheetStatSize('drawer-gift-box', { width: 342.5, height: 640.2 })).toBe('342.5 × 640.2');
        expect(formatSheetStatSize('drawer-gift-box', { width: 648.6, height: 548.6 })).toBe('648.6 × 548.6');
    });
    it('shows the Pacdora FEFCO 0217 and 0300 design sizes without rounding to whole millimetres', () => {
        expect(formatSheetStatSize('fefco-0217-carrying-handle', { width: 952.5, height: 440 })).toBe('952.5 × 440');
        expect(formatSheetStatSize('fefco-0217-carrying-handle', { width: 952, height: 439 })).toBe('952 × 439');
        expect(formatSheetStatSize('fefco-0300-full-telescope', { width: 872, height: 336.5 })).toBe('872 × 336.5');
        expect(formatSheetStatSize('fefco-0300-full-telescope', { width: 865.9, height: 329.4 })).toBe('865.9 × 329.4');
    });
    it('shows the Pacdora 361011 magnetic sheet size without rounding on either card', () => {
        // Flip Top Magnetic Box and Rigid Magnetic Closure are the same 361011
        // template; the combined six-piece sheet at the 184 x 104 x 42.15 mm
        // default, 2 mm board, is 983.6 x 716.2 mm.
        for (const route of ['flip-top-magnetic-gift-box', 'rigid-magnetic']) {
            expect(formatSheetStatSize(route, { width: 983.6, height: 716.2 })).toBe('983.6 × 716.2');
        }
    });
    it('shows the Pacdora 18022001 cake paper bag overall to the last decimal', () => {
        expect(formatSheetStatSize('cake-paper-bag', { width: 980, height: 1015.6648 })).toBe('980 × 1015.66');
    });
    it('keeps integer labels for other routes and unknown/detached designs', () => {
        const box = { width: 325.5, height: 203.85 };
        for (const route of ['paper-sleeve-box', 'unmapped-product', null, undefined]) {
            expect(formatSheetStatSize(route, box)).toBe('326 × 204');
        }
    });
});
