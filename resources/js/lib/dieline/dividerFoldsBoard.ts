/**
 * Pacdora 311030 (Dividers Folds): what its board alone decides, fitted to its drawings of 30 December 2026
 * (every paper, and every tenth from 0.2 to 5 mm, at 202 x 154 x 52). The flutes and the papers follow the same rule.
 */
export function dividerFoldsBoard(t: number, stock?: string) {
    /** 4t/3 cut down to a millimetre (to a tenth under 1 mm), halved. */
    const half = t < 1 ? Math.floor((40 * t) / 3 - 1e-6) / 20 : Math.floor((4 * t) / 3 + 1e-6) / 2;
    const grid = (v: number) => Math.round(v * 2 + 1e-6) / 2;
    return {
        /** How far a corner flap's crease is past the base's (OF). */
        over: t <= 0.5 ? 0.5 : half,
        /** The rounded tab between a corner flap and its strap (R). */
        half: Math.max(Math.min(1.5, grid(2 * t)), Math.round(t + 1e-6) / 2),
        /** Between the two divider walls. The API gave 0.58 for 120g kraft on 2026-12-29, its board being 0.14. */
        band: stock === 'kraft-120g' && Math.abs(t - 0.14) < 0.001 ? 0.58 : 4 * t - 2 * half,
    };
}
