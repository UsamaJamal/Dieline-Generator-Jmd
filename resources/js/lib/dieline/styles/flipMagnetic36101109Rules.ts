/**
 * How Pacdora draws the flip-top magnetic perfume box 36101109 at a size and greyboard: read through its editor's knife
 * data on 2026-12-30 at 128 sizes and boards (0.5 to 5 mm), see fixtures/dielines/knife-36101109.json. All lengths are
 * millimetres; H is the tray board's height outside, a board more than the box's own depth.
 */
const hair = 1e-4;

/** The size Pacdora draws: it takes a smaller or wider box in its form, but its boards stop here. */
export function flipMagneticDrawnSize(length: number, width: number, height: number) {
    const L = Math.max(50, length);
    return { L, W: Math.min(1.5 * L, Math.max(50, width)), H: Math.max(25, height) };
}

/** The rounds where a turn-in passes the rim, by steps read at every 0.1 mm of board. */
const ROUNDS: [from: number, radius: number][] = [[4.7, 4], [4.1, 3.5], [3.5, 3], [2.9, 2.5], [2.2, 2], [1.6, 1.5], [1, 1]];
export const flipMagneticRound = (board: number): number => ROUNDS.find(([from]) => board >= from - hair)?.[1] ?? 0.5;

/** The tray wrap's corners. */
export function flipMagneticCorner(H: number, board: number) {
    return {
        ear: Math.min(20, Math.floor(H / 2 + hair)),
        relief: Math.max(2.5, board),
        /** Half a board in whole tenths, 0.5 at most; then 1 from 3 mm and 1.5 from 5 mm. */
        start: board >= 5 - hair ? 1.5 : board >= 3 - hair ? 1 : Math.min(0.5, Math.floor(5 * board + hair) / 10),
    };
}

/** The side walls' wrap and lining start this far in from the corners. */
export const flipMagneticSideInset = (board: number): number => (board >= 3 - hair ? 1 : board >= 1 - hair ? 0.5 : 0);

/** The tray wrap's walls: 0.3 mm over the board's, cut down to a tenth in binary numbers as Pacdora does (46.4 + 0.3 is 46.6). */
export const flipMagneticWrapWall = (H: number): number => {
    const [exact, near] = [H + 0.3, Math.round((H + 0.3) * 10) / 10];
    return near > exact ? Math.round((near - 0.1) * 10) / 10 : near;
};

/** The tray's magnets, 27.5 mm from the front's ends: one on a box up to 100 mm, two under 160, then three. */
export const flipMagneticMagnets = (length: number): number[] =>
    (length <= 100 + hair ? [length / 2] : length < 160 ? [27.5, length - 27.5] : [27.5, length / 2, length - 27.5]);

/** Where the cover board is marked for them. Pacdora only centres the marks on the wider cover when there are three. */
export const flipMagneticMarks = (length: number, cover: number): number[] =>
    (length <= 100 + hair ? [length / 2] : length < 160 ? [27.5, (length + cover) / 2 - 27.5] : [27.5, cover / 2, cover - 27.5]);
