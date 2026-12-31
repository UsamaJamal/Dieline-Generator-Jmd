/**
 * Pacdora 311030 (Dividers Folds): what its board alone decides, fitted to its drawings of 30 December 2026
 * (every paper, and every tenth from 0.2 to 5 mm, at 202 x 154 x 52). The flutes and the papers follow the same rule.
 * `board` is the chosen material's, where the size has the box drawn on a thinner one: the corner and the band keep its gaps.
 */
export function dividerFoldsBoard(t: number, stock?: string, board = t) {
    /** 4t/3 cut down to a millimetre (to a tenth under 1 mm), halved. */
    const half = board < 1 ? Math.floor((40 * board) / 3 - 1e-6) / 20 : Math.floor((4 * board) / 3 + 1e-6) / 2;
    const grid = (v: number) => Math.round(v * 2 + 1e-6) / 2;
    return {
        /** How far a corner flap's crease is past the base's (OF). */
        over: board <= 0.5 ? 0.5 : Math.min(half, board > t ? t : half),
        /** The rounded tab between a corner flap and its strap (R). */
        half: Math.max(Math.min(1.5, grid(2 * t)), Math.round(t + 1e-6) / 2),
        /** Between the two divider walls. The API gave 0.58 for 120g kraft on 2026-12-29, its board being 0.14. */
        band: stock === 'kraft-120g' && Math.abs(t - 0.14) < 0.001 ? 0.58 : 2 * t + 2 * board - 2 * half,
    };
}

/**
 * The board the box is drawn for. Pacdora greys no flute here, but draws a small box on at most this board, whatever is chosen.
 * Fitted to the 71 sizes read with 1.5 or 3 mm; the edges lie somewhere between two of them: 20 and 40.4, 40.4 and 60.6,
 * 101 and 121.2, 175.2 and 181.8 mm long. From there on nothing was lowered (3 mm; up to 5 mm at 202 x 154 x 52).
 */
export function dividerFoldsDrawn(t: number, L: number, W: number, D: number): number {
    if (L <= 30) return Math.min(t, 0.5);
    if (L <= 50) return Math.min(t, 1);
    if (L > 180) return t;
    // One more on a box neither far wider than high nor higher than wide.
    const most = (L <= 110 ? 1 : 2) + (W >= D && W <= 3 * D ? 1 : 0);
    return Math.min(t, most);
}
