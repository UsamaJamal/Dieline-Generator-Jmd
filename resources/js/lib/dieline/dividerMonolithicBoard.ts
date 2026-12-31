/**
 * The thickest board Pacdora draws 310330 at (ccalMap in its project/knife answers of 30 December 2026): a thicker one is
 * greyed in its material list. Fitted to the 74 sizes read, 40 to 606 mm. The edges are only known to lie between two of
 * them: 80.8 and 101, 151.5 and 161.6, 282.8 and 303 mm long, 57.5 and 58.5 mm high.
 */
export function dividerMonolithicLimit(L: number, W: number, D: number): number {
    if (L < 100) return 0.5;
    if (L < 160) return 1;
    if (L > 300) return L > 2 * W ? 1 : 2;
    return D < 58 ? 2 : 3;
}
