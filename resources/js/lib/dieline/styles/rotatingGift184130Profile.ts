import type { BoxParams } from '@/types/design';
import { lidFit } from './flipTopFolioDrawing';
import { dims } from './parts';
import { rotatingGiftBoard, rotatingGiftRules } from './rotatingGift184130Drawing';

const EPS = 1e-9;
const round2 = (v: number) => Math.round(v * 100 + EPS) / 100;

/** What Pacdora 184130 draws a box of this size and board with. It has no Details panel: every value follows the size and the board. */
export function rotatingGift184130Details(p: BoxParams) {
    const { L, W, D: H, t } = dims(p);
    const flute = p.measuredEditorStock ? p.measuredEditorStock.startsWith('corrugated-') : t > .8 + EPS;
    const board = rotatingGiftBoard(t, flute ? 5 : 3);
    return { L, W, H, board, rules: rotatingGiftRules(L, W, H, board) };
}

/**
 * Pacdora's Info panel: the inside is the Manufacture size less the board's room (`lidFit`), and the board's step more off the
 * height; the outside is the Manufacture size less that room plus two boards each way. Read on 30 and 31 December 2026 on 0.5, 1,
 * 1.5, 3, 4 and 5 mm, and with the size typed as Inner and as Outer (sizeMode.test.ts).
 */
export function rotatingGift184130Sizes(L: number, W: number, H: number, t: number) {
    const room = lidFit(t);
    const size = (length: number, width: number, depth: number) => ({ length: round2(length), width: round2(width), depth: round2(depth) });
    // The creases stand on the Manufacture size: no fold line is moved for the board.
    return { inner: size(L - room, W - room, H - room - rotatingGiftBoard(t).step), knife: size(L, W, H), outer: size(L - room + 2 * t, W - room + 2 * t, H - room + 2 * t), foldOffset: 0 };
}
